package utils

import (
	"bytes"
	"context"
	"crypto/tls"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"
)

type MediaJob struct {
	FileID       string `json:"fileId"`
	S3URL        string `json:"s3Url"`
	FileName     string `json:"fileName"`
	OwnerID      string `json:"ownerId"`
	FolderID     string `json:"folderId"`
	DownloadURL  string `json:"downloadUrl"`
	UploadURL    string `json:"uploadUrl"`
	ThumbnailURL string `json:"thumbnailUrl"`
}

type SubtitleTrack struct {
	ID       string `json:"id"`
	Label    string `json:"label"`
	Language string `json:"language"`
	S3URL    string `json:"s3Url"`
}

type AudioTrack struct {
	ID       string `json:"id"`
	Label    string `json:"label"`
	Language string `json:"language"`
	S3URL    string `json:"s3Url"`
}

type RegisterTracksPayload struct {
	FileID      string          `json:"fileId"`
	Status      string          `json:"status"` // "completed" or "failed"
	Subtitles   []SubtitleTrack `json:"subtitles"`
	AudioTracks []AudioTrack    `json:"audioTracks"`
	DurationMs  int64           `json:"durationMs"`
}

type FFProbeOutput struct {
	Streams []FFStream `json:"streams"`
}

type FFStream struct {
	Index     int               `json:"index"`
	CodecType string            `json:"codec_type"`
	CodecName string            `json:"codec_name"`
	Tags      map[string]string `json:"tags"`
}

// StartWorkerPool connects to Redis and spawns workers that pull jobs directly
// from Redis on demand (avoiding an in-memory buffered channel so unstarted jobs
// remain safely in Redis across restarts). The returned wait function blocks until
// all active workers finish after ctx is cancelled.
func StartWorkerPool(ctx context.Context, redisURL string, concurrency int) func() {
	opts, err := redis.ParseURL(redisURL)
	if err != nil {
		log.Fatalf("[MediaWorker] Invalid Redis URL: %v", err)
	}

	// Redis Cloud free tier uses self-signed TLS certs on *.redis.io.
	// redis.ParseURL sets opts.TLSConfig when scheme is rediss://, but
	// strict cert verification will fail against their self-signed cert.
	// InsecureSkipVerify disables hostname/cert chain checks only — the
	// connection is still encrypted end-to-end.
	if strings.HasPrefix(redisURL, "rediss://") {
		if opts.TLSConfig == nil {
			opts.TLSConfig = &tls.Config{}
		}
		opts.TLSConfig.InsecureSkipVerify = true
	}

	rdb := redis.NewClient(opts)
	// Test connection
	if err := rdb.Ping(ctx).Err(); err != nil {
		log.Printf("[MediaWorker] Warning: Redis connection failed: %v", err)
	} else {
		log.Println("[MediaWorker] Connected to Redis successfully")
	}

	r2Client, err := NewR2Client()
	if err != nil {
		log.Printf("[MediaWorker] Warning: R2 client initialization failed: %v", err)
	} else {
		log.Println("[MediaWorker] R2 client initialized successfully")
	}

	var wg sync.WaitGroup

	// Spawn media extraction workers pulling directly from aset:media_tasks
	for i := 1; i <= concurrency; i++ {
		wg.Add(1)
		go runQueueWorker(ctx, &wg, rdb, "aset:media_tasks", fmt.Sprintf("MediaWorker-%d", i), func(jobCtx context.Context, job MediaJob) {
			processJob(jobCtx, r2Client, job)
		})
	}

	// Spawn thumbnail workers (lightweight task queue, double concurrency)
	for i := 1; i <= concurrency*2; i++ {
		wg.Add(1)
		go runQueueWorker(ctx, &wg, rdb, "aset:thumbnail_tasks", fmt.Sprintf("ThumbnailWorker-%d", i), func(jobCtx context.Context, job MediaJob) {
			ProcessThumbnailJob(jobCtx, r2Client, job)
		})
	}

	return func() {
		wg.Wait()
		if err := rdb.Close(); err != nil {
			log.Printf("[WorkerPool] Failed to close Redis client: %v", err)
		}
	}
}

// runQueueWorker polls a Redis list with a short BLPop timeout so each worker only
// claims one job at a time and exits cleanly when ctx is cancelled.
func runQueueWorker(
	ctx context.Context,
	wg *sync.WaitGroup,
	rdb *redis.Client,
	queueKey string,
	workerName string,
	handle func(context.Context, MediaJob),
) {
	defer wg.Done()
	log.Printf("[%s] Listening on queue: %s", workerName, queueKey)

	for {
		if ctx.Err() != nil {
			return
		}

		results, err := rdb.BLPop(ctx, 2*time.Second, queueKey).Result()
		if err != nil {
			if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) {
				return
			}
			// BLPop returns redis.Nil when the 2s timeout elapses with no jobs
			if errors.Is(err, redis.Nil) {
				continue
			}
			log.Printf("[%s] Redis BLPop error: %v, sleeping for 2s...", workerName, err)
			select {
			case <-ctx.Done():
				return
			case <-time.After(2 * time.Second):
			}
			continue
		}

		if len(results) < 2 {
			continue
		}

		var job MediaJob
		if err := json.Unmarshal([]byte(results[1]), &job); err != nil {
			log.Printf("[%s] Failed to parse job payload: %v", workerName, err)
			continue
		}

		// Use an independent bounded job context so an active job finishes cleanly on shutdown
		jobCtx, jobCancel := context.WithTimeout(context.Background(), 15*time.Minute)
		log.Printf("[%s] Started processing file %s", workerName, job.FileID)
		handle(jobCtx, job)
		jobCancel()
		log.Printf("[%s] Finished processing file %s", workerName, job.FileID)
	}
}

// findExecutable resolves the command path, prioritizing system commands
func findExecutable(name string) string {
	envKey := strings.ToUpper(name) + "_PATH"
	if val := os.Getenv(envKey); val != "" {
		return val
	}
	if path, err := exec.LookPath(name); err == nil {
		return path
	}
	return name
}

// extractObjectKey cleanses the s3Url to retrieve the raw object key
func extractObjectKey(s3URL, publicBase string) string {
	if publicBase != "" && strings.HasPrefix(s3URL, publicBase) {
		key := strings.TrimPrefix(s3URL, publicBase)
		return strings.TrimPrefix(key, "/")
	}

	if strings.HasPrefix(s3URL, "http://") || strings.HasPrefix(s3URL, "https://") {
		if idx := strings.Index(s3URL, ".r2.cloudflarestorage.com/"); idx != -1 {
			parts := strings.SplitN(s3URL[idx+26:], "?", 2)
			return parts[0]
		}
		if idx := strings.Index(s3URL, "://"); idx != -1 {
			rest := s3URL[idx+3:]
			if pathIdx := strings.Index(rest, "/"); pathIdx != -1 {
				parts := strings.SplitN(rest[pathIdx+1:], "?", 2)
				return parts[0]
			}
		}
	}
	return s3URL
}

func processJob(ctx context.Context, r2 *R2Client, job MediaJob) {
	startTime := time.Now()
	if r2 == nil {
		log.Printf("[MediaWorker] Skipping processing for file %s: R2 client is nil", job.FileID)
		sendCallback(job.FileID, "failed", nil, nil, 0)
		return
	}

	// 1. Resolve R2 key and download file
	objectKey := extractObjectKey(job.S3URL, r2.PublicBase)
	tempDir, err := os.MkdirTemp("", "optix-extractor-")
	if err != nil {
		log.Printf("[MediaWorker] Failed to create temp directory: %v", err)
		durationMs := time.Since(startTime).Milliseconds()
		sendCallback(job.FileID, "failed", nil, nil, durationMs)
		return
	}
	defer os.RemoveAll(tempDir)

	localInputPath := filepath.Join(tempDir, job.FileName)
	log.Printf("[MediaWorker] Downloading R2 key %s to %s", objectKey, localInputPath)
	
	err = r2.DownloadFile(ctx, objectKey, localInputPath)
	if err != nil {
		log.Printf("[MediaWorker] Failed to download file from R2: %v", err)
		durationMs := time.Since(startTime).Milliseconds()
		sendCallback(job.FileID, "failed", nil, nil, durationMs)
		return
	}

	// 2. Resolve ffmpeg & ffprobe paths
	ffmpegPath := findExecutable("ffmpeg")
	ffprobePath := findExecutable("ffprobe")

	// 3. Probe file tracks using ffprobe
	cmdArgs := []string{
		"-v", "error",
		"-show_entries", "stream=index,codec_type,codec_name:stream_tags=language,title",
		"-of", "json",
		localInputPath,
	}
	
	log.Printf("[MediaWorker] Running ffprobe: %s %v", ffprobePath, cmdArgs)
	probeCmd := exec.CommandContext(ctx, ffprobePath, cmdArgs...)
	var stdoutBuf, stderrBuf bytes.Buffer
	probeCmd.Stdout = &stdoutBuf
	probeCmd.Stderr = &stderrBuf

	if err := probeCmd.Run(); err != nil {
		log.Printf("[MediaWorker] ffprobe failed: %v, stderr: %s", err, stderrBuf.String())
		durationMs := time.Since(startTime).Milliseconds()
		sendCallback(job.FileID, "failed", nil, nil, durationMs)
		return
	}

	var probeOut FFProbeOutput
	if err := json.Unmarshal(stdoutBuf.Bytes(), &probeOut); err != nil {
		log.Printf("[MediaWorker] Failed to parse ffprobe output: %v", err)
		durationMs := time.Since(startTime).Milliseconds()
		sendCallback(job.FileID, "failed", nil, nil, durationMs)
		return
	}

	subtitleTracks := []SubtitleTrack{}
	audioTracks := []AudioTrack{}

	subExtractorIdx := 0
	audioExtractorIdx := 0

	folderIDStr := job.FolderID
	if folderIDStr == "" {
		folderIDStr = "root"
	}

	// 4. Extract tracks
	for _, stream := range probeOut.Streams {
		tags := stream.Tags
		if tags == nil {
			tags = make(map[string]string)
		}
		lang := tags["language"]
		if lang == "" {
			lang = "und"
		}
		title := tags["title"]

		if stream.CodecType == "subtitle" {
			subIdx := subExtractorIdx
			subExtractorIdx++

			trackLabel := title
			if trackLabel == "" {
				trackLabel = fmt.Sprintf("Subtitle Track #%d (%s)", subIdx+1, strings.ToUpper(lang))
			}

			log.Printf("[MediaWorker] Extracting subtitle index %d (%s)", stream.Index, trackLabel)
			subTempPath := filepath.Join(tempDir, fmt.Sprintf("sub_%d.vtt", stream.Index))
			
			// ffmpeg -i input -map 0:s:subIdx -y output.vtt
			extractCmd := exec.CommandContext(ctx, ffmpegPath,
				"-i", localInputPath,
				"-map", fmt.Sprintf("0:s:%d", subIdx),
				"-y", subTempPath,
			)
			if err := extractCmd.Run(); err != nil {
				log.Printf("[MediaWorker] Failed to extract subtitle track %d: %v", stream.Index, err)
				continue
			}

			// Upload subtitle track to R2
			subUUID := uuid.New().String()
			subObjectKey := fmt.Sprintf("%s/%s/extracted/subtitles/%s.vtt", job.OwnerID, folderIDStr, subUUID)
			publicURL, err := r2.UploadFile(ctx, subObjectKey, subTempPath, "text/vtt")
			if err != nil {
				log.Printf("[MediaWorker] Failed to upload subtitle track %d to R2: %v", stream.Index, err)
				continue
			}

			subtitleTracks = append(subtitleTracks, SubtitleTrack{
				ID:       subUUID,
				Label:    trackLabel,
				Language: lang,
				S3URL:    publicURL,
			})
		} else if stream.CodecType == "audio" {
			aIdx := audioExtractorIdx
			audioExtractorIdx++

			// Skip primary audio track (index 0)
			if aIdx == 0 {
				continue
			}

			trackLabel := title
			if trackLabel == "" {
				trackLabel = fmt.Sprintf("Audio Track #%d (%s)", aIdx+1, strings.ToUpper(lang))
			}

			log.Printf("[MediaWorker] Extracting audio index %d (%s)", stream.Index, trackLabel)
			audioTempPath := filepath.Join(tempDir, fmt.Sprintf("audio_%d.m4a", stream.Index))
			
			// ffmpeg -i input -map 0:a:aIdx -c:a aac -y output.m4a
			extractCmd := exec.CommandContext(ctx, ffmpegPath,
				"-i", localInputPath,
				"-map", fmt.Sprintf("0:a:%d", aIdx),
				"-c:a", "aac",
				"-y", audioTempPath,
			)
			if err := extractCmd.Run(); err != nil {
				log.Printf("[MediaWorker] Failed to extract audio track %d: %v", stream.Index, err)
				continue
			}

			// Upload audio track to R2
			audioUUID := uuid.New().String()
			audioObjectKey := fmt.Sprintf("%s/%s/extracted/audio/%s.m4a", job.OwnerID, folderIDStr, audioUUID)
			publicURL, err := r2.UploadFile(ctx, audioObjectKey, audioTempPath, "audio/mp4")
			if err != nil {
				log.Printf("[MediaWorker] Failed to upload audio track %d to R2: %v", stream.Index, err)
				continue
			}

			audioTracks = append(audioTracks, AudioTrack{
				ID:       audioUUID,
				Label:    trackLabel,
				Language: lang,
				S3URL:    publicURL,
			})
		}
	}

	// 5. Callback to backend
	log.Printf("[MediaWorker] Finished extraction for file %s. Registering tracks... (Subs: %d, Audio: %d)", job.FileID, len(subtitleTracks), len(audioTracks))
	durationMs := time.Since(startTime).Milliseconds()
	sendCallback(job.FileID, "completed", subtitleTracks, audioTracks, durationMs)
}

func sendCallback(fileID string, status string, subtitles []SubtitleTrack, audio []AudioTrack, durationMs int64) {
	payload := RegisterTracksPayload{
		FileID:      fileID,
		Status:      status,
		Subtitles:   subtitles,
		AudioTracks: audio,
		DurationMs:  durationMs,
	}
	if err := postOptixWebhook("/api/optix/register-tracks", payload); err != nil {
		log.Printf("[MediaWorker] Callback failed for file %s: %v", fileID, err)
	} else {
		log.Printf("[MediaWorker] Callback successful for file %s", fileID)
	}
}

// postOptixWebhook sends an authenticated JSON POST request to the main backend API.
func postOptixWebhook(path string, payload any) error {
	backendURL := strings.TrimSuffix(os.Getenv("BACKEND_URL"), "/")
	if backendURL == "" {
		backendURL = "http://localhost:5000"
	}
	secret := os.Getenv("OPTIX_SECRET")
	if secret == "" {
		secret = "optix-super-secret-key"
	}

	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("marshal callback payload: %w", err)
	}

	callbackURL := fmt.Sprintf("%s%s", backendURL, path)
	req, err := http.NewRequest("POST", callbackURL, bytes.NewBuffer(bodyBytes))
	if err != nil {
		return fmt.Errorf("build callback request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Optix-Secret", secret)

	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("send callback request: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		respBody, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("callback returned status %d: %s", resp.StatusCode, string(respBody))
	}
	return nil
}
