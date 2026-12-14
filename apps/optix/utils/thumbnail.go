package utils

import (
	"bytes"
	"context"
	"fmt"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"github.com/deepteams/webp"
	"github.com/google/uuid"
	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp"
)

// ProcessThumbnailJob processes PDF, Video, or Image files downloaded from R2,
// generates a WebP thumbnail, uploads it to R2, and always notifies the backend
// with either completion details or a failure reason.
func ProcessThumbnailJob(ctx context.Context, r2 *R2Client, job MediaJob) {
	startTime := time.Now()
	notifyThumbnailStatus(job.FileID, "processing")

	publicURL, fileType, err := executeThumbnailJob(ctx, r2, job)
	durationMs := time.Since(startTime).Milliseconds()

	if err != nil {
		log.Printf("[ThumbnailWorker] Job failed for file %s (%s): %v", job.FileID, fileType, err)
		registerThumbnailCallback(job.FileID, "failed", "", err.Error(), fileType, durationMs)
		return
	}

	log.Printf("[ThumbnailWorker] Successfully created thumbnail for file %s. Registering: %s", job.FileID, publicURL)
	registerThumbnailCallback(job.FileID, "completed", publicURL, "", fileType, durationMs)
}

func detectThumbnailFileType(fileName string) string {
	ext := strings.ToLower(filepath.Ext(fileName))
	switch ext {
	case ".pdf":
		return "pdf"
	case ".mp4", ".mkv", ".mov", ".webm":
		return "video"
	default:
		return "image"
	}
}

func downloadFromURL(ctx context.Context, urlStr, destPath string) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, urlStr, nil)
	if err != nil {
		return err
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("HTTP GET failed with status %d", resp.StatusCode)
	}

	out, err := os.Create(destPath)
	if err != nil {
		return err
	}
	defer out.Close()

	_, err = io.Copy(out, resp.Body)
	return err
}

func uploadToPresignedURL(ctx context.Context, urlStr, filePath, contentType string) error {
	data, err := os.ReadFile(filePath)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPut, urlStr, bytes.NewReader(data))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", contentType)

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("HTTP PUT failed with status %d", resp.StatusCode)
	}
	return nil
}

func executeThumbnailJob(ctx context.Context, r2 *R2Client, job MediaJob) (string, string, error) {
	fileType := detectThumbnailFileType(job.FileName)

	tempDir, err := os.MkdirTemp("", "optix-thumbnail-")
	if err != nil {
		return "", fileType, fmt.Errorf("create temp directory: %w", err)
	}
	defer os.RemoveAll(tempDir)

	localInputPath := filepath.Join(tempDir, job.FileName)
	if job.DownloadURL != "" {
		log.Printf("[ThumbnailWorker] Downloading via presigned URL to %s", localInputPath)
		if err := downloadFromURL(ctx, job.DownloadURL, localInputPath); err != nil {
			return "", fileType, fmt.Errorf("download file via presigned URL: %w", err)
		}
	} else {
		if r2 == nil {
			return "", fileType, fmt.Errorf("R2 client is not initialized and no downloadUrl provided")
		}
		objectKey := extractObjectKey(job.S3URL, r2.PublicBase)
		log.Printf("[ThumbnailWorker] Downloading R2 key %s to %s", objectKey, localInputPath)
		if err := r2.DownloadFile(ctx, objectKey, localInputPath); err != nil {
			return "", fileType, fmt.Errorf("download file from R2: %w", err)
		}
	}

	// 2. Determine file type by extension and extract frame/thumbnail
	ext := strings.ToLower(filepath.Ext(job.FileName))
	var tempImagePath string
	var isWebP bool

	switch {
	case ext == ".pdf":
		tempImagePath, err = extractPdfThumbnail(ctx, localInputPath, tempDir)
	case ext == ".mp4" || ext == ".mkv" || ext == ".mov" || ext == ".webm":
		tempImagePath, err = extractVideoThumbnail(ctx, localInputPath, tempDir)
	case ext == ".jpg" || ext == ".jpeg" || ext == ".png" || ext == ".webp" || ext == ".gif":
		tempImagePath, isWebP, err = extractImageThumbnail(ctx, localInputPath, tempDir)
	default:
		return "", fileType, fmt.Errorf("unsupported file extension: %s", ext)
	}

	if err != nil {
		return "", fileType, fmt.Errorf("extract thumbnail: %w", err)
	}

	// 3. Compress output to WebP if not already WebP
	webpTempPath := tempImagePath
	if !isWebP {
		webpTempPath = filepath.Join(tempDir, "thumbnail.webp")
		if err := convertToWebp(tempImagePath, webpTempPath); err != nil {
			return "", fileType, fmt.Errorf("convert thumbnail to WebP: %w", err)
		}
	}

	// 4. Upload to Cloudflare R2 (via presigned PUT URL if provided, else direct R2)
	if job.UploadURL != "" {
		log.Printf("[ThumbnailWorker] Uploading WebP thumbnail via presigned PUT URL")
		if err := uploadToPresignedURL(ctx, job.UploadURL, webpTempPath, "image/webp"); err != nil {
			return "", fileType, fmt.Errorf("upload WebP thumbnail via presigned URL: %w", err)
		}
		return job.ThumbnailURL, fileType, nil
	}

	if r2 == nil {
		return "", fileType, fmt.Errorf("R2 client is not initialized and no uploadUrl provided")
	}

	folderIDStr := job.FolderID
	if folderIDStr == "" {
		folderIDStr = "root"
	}
	thumbUUID := uuid.New().String()
	thumbObjectKey := fmt.Sprintf("%s/%s/extracted/thumbnails/%s.webp", job.OwnerID, folderIDStr, thumbUUID)

	log.Printf("[ThumbnailWorker] Uploading WebP thumbnail to R2: %s", thumbObjectKey)
	publicURL, err := r2.UploadFile(ctx, thumbObjectKey, webpTempPath, "image/webp")
	if err != nil {
		return "", fileType, fmt.Errorf("upload WebP thumbnail to R2: %w", err)
	}

	return publicURL, fileType, nil
}

// extractPdfThumbnail renders the first page of a PDF to a PNG file using pdftoppm.
func extractPdfThumbnail(ctx context.Context, inputPath, tempDir string) (string, error) {
	pdftoppmPath := findExecutable("pdftoppm")
	outPrefix := filepath.Join(tempDir, "pdf_page")

	// pdftoppm -png -f 1 -l 1 -scale-to-x 150 -scale-to-y -1 -singlefile input output_prefix
	cmdArgs := []string{
		"-png",
		"-f", "1",
		"-l", "1",
		"-scale-to-x", "150",
		"-scale-to-y", "-1",
		"-singlefile",
		inputPath,
		outPrefix,
	}

	log.Printf("[ThumbnailWorker] Running pdftoppm: %s %v", pdftoppmPath, cmdArgs)
	cmd := exec.CommandContext(ctx, pdftoppmPath, cmdArgs...)
	var stderr bytes.Buffer
	cmd.Stderr = &stderr

	if err := cmd.Run(); err != nil {
		return "", fmt.Errorf("pdftoppm failed: %v, stderr: %s", err, stderr.String())
	}

	// With -singlefile and -png, output filename is exactly outPrefix.png
	outputPath := outPrefix + ".png"
	if _, err := os.Stat(outputPath); err != nil {
		return "", fmt.Errorf("rendered PDF thumbnail output file not found: %s", outputPath)
	}

	return outputPath, nil
}

// extractVideoThumbnail extracts a representative frame using ffmpeg.
// It tries 00:00:02 first and falls back to 00:00:00 so clips shorter than 2s still succeed.
func extractVideoThumbnail(ctx context.Context, inputPath, tempDir string) (string, error) {
	ffmpegPath := findExecutable("ffmpeg")
	outputPath := filepath.Join(tempDir, "video_frame.png")

	seekOffsets := []string{"00:00:02", "00:00:00"}
	var lastErr error

	for _, offset := range seekOffsets {
		_ = os.Remove(outputPath)
		cmdArgs := []string{
			"-ss", offset,
			"-i", inputPath,
			"-vframes", "1",
			"-vf", "scale=150:-1",
			"-y",
			outputPath,
		}

		log.Printf("[ThumbnailWorker] Running ffmpeg frame extract (%s): %s %v", offset, ffmpegPath, cmdArgs)
		cmd := exec.CommandContext(ctx, ffmpegPath, cmdArgs...)
		var stderr bytes.Buffer
		cmd.Stderr = &stderr

		if err := cmd.Run(); err != nil {
			lastErr = fmt.Errorf("ffmpeg failed at %s: %v, stderr: %s", offset, err, stderr.String())
			continue
		}

		if info, statErr := os.Stat(outputPath); statErr == nil && info.Size() > 0 {
			return outputPath, nil
		}
		lastErr = fmt.Errorf("ffmpeg produced empty output at %s", offset)
	}

	return "", lastErr
}

// extractImageThumbnail decodes and resizes the input image to 150px width WebP,
// falling back to ffmpeg for variants Go's stdlib image decoders cannot parse (e.g., animated WebP).
func extractImageThumbnail(ctx context.Context, inputPath, tempDir string) (string, bool, error) {
	file, err := os.Open(inputPath)
	if err != nil {
		return "", false, err
	}
	defer file.Close()

	img, _, decodeErr := image.Decode(file)
	if decodeErr != nil {
		log.Printf("[ThumbnailWorker] image.Decode failed (%v), falling back to ffmpeg frame extraction", decodeErr)
		fallbackPath := filepath.Join(tempDir, "image_fallback.png")
		ffmpegPath := findExecutable("ffmpeg")
		cmdArgs := []string{
			"-i", inputPath,
			"-vframes", "1",
			"-vf", "scale=150:-1",
			"-y",
			fallbackPath,
		}
		cmd := exec.CommandContext(ctx, ffmpegPath, cmdArgs...)
		var stderr bytes.Buffer
		cmd.Stderr = &stderr
		if err := cmd.Run(); err != nil {
			return "", false, fmt.Errorf("image decode failed (%v) and ffmpeg fallback failed (%v: %s)", decodeErr, err, stderr.String())
		}
		return fallbackPath, false, nil
	}

	resized := resizeImage(img, 150)

	outputPath := filepath.Join(tempDir, "image_thumb.webp")
	outFile, err := os.Create(outputPath)
	if err != nil {
		return "", false, err
	}
	defer outFile.Close()

	err = webp.Encode(outFile, resized, &webp.EncoderOptions{
		Quality:  80,
		Lossless: false,
		Method:   4,
	})
	if err != nil {
		return "", false, fmt.Errorf("failed to encode resized WebP: %w", err)
	}

	return outputPath, true, nil
}

// resizeImage downscales an image to maxWidth using bilinear interpolation.
func resizeImage(img image.Image, maxWidth int) image.Image {
	bounds := img.Bounds()
	width := bounds.Dx()
	height := bounds.Dy()

	if width <= maxWidth {
		return img
	}

	newWidth := maxWidth
	newHeight := max(1, (height*maxWidth)/width)

	dst := image.NewRGBA(image.Rect(0, 0, newWidth, newHeight))
	draw.BiLinear.Scale(dst, dst.Bounds(), img, bounds, draw.Over, nil)
	return dst
}

// convertToWebp reads a source image and encodes it to WebP lossy compression at 80% quality.
func convertToWebp(srcPath, dstPath string) error {
	srcFile, err := os.Open(srcPath)
	if err != nil {
		return err
	}
	defer srcFile.Close()

	img, _, err := image.Decode(srcFile)
	if err != nil {
		return fmt.Errorf("decode error during WebP conversion: %v", err)
	}

	dstFile, err := os.Create(dstPath)
	if err != nil {
		return err
	}
	defer dstFile.Close()

	err = webp.Encode(dstFile, img, &webp.EncoderOptions{
		Quality:  80,
		Lossless: false,
		Method:   4,
	})
	if err != nil {
		return fmt.Errorf("encode error during WebP conversion: %v", err)
	}

	return nil
}

type ThumbnailStatusPayload struct {
	FileID string `json:"fileId"`
	Status string `json:"status"`
}

func notifyThumbnailStatus(fileID, status string) {
	if err := postOptixWebhook("/api/optix/thumbnail-status", ThumbnailStatusPayload{
		FileID: fileID,
		Status: status,
	}); err != nil {
		log.Printf("[ThumbnailWorker] Status update (%s) failed for file %s: %v", status, fileID, err)
	}
}

type RegisterThumbnailPayload struct {
	FileID       string `json:"fileId"`
	Status       string `json:"status"`
	ThumbnailURL string `json:"thumbnailUrl,omitempty"`
	ErrorMessage string `json:"errorMessage,omitempty"`
	FileType     string `json:"fileType,omitempty"`
	DurationMs   int64  `json:"durationMs"`
}

// registerThumbnailCallback notifies the backend API when thumbnail generation completes or fails.
func registerThumbnailCallback(fileID, status, thumbnailURL, errorMessage, fileType string, durationMs int64) {
	payload := RegisterThumbnailPayload{
		FileID:       fileID,
		Status:       status,
		ThumbnailURL: thumbnailURL,
		ErrorMessage: errorMessage,
		FileType:     fileType,
		DurationMs:   durationMs,
	}

	if err := postOptixWebhook("/api/optix/register-thumbnail", payload); err != nil {
		log.Printf("[ThumbnailWorker] Callback failed for file %s: %v", fileID, err)
	} else {
		log.Printf("[ThumbnailWorker] Callback successful for file %s (%s)", fileID, status)
	}
}
