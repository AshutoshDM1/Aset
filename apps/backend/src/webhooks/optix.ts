import type { Request, Response } from 'express';
import { db } from '../utils/db';
import {
  buildObjectKey,
  storageUrlForKey,
  resolvePublicFileUrl,
  deleteObject,
  extractObjectKey,
  uploadObject,
  resolveUserR2Config,
  getDefaultR2Config,
} from '../utils/r2';
import { getThumbnailFileType } from '../utils/thumbnail';

function verifyOptixSecret(req: Request, res: Response): boolean {
  const secret = req.headers['x-optix-secret'];
  const expectedSecret = process.env.OPTIX_SECRET || 'optix-super-secret-key';

  if (secret !== expectedSecret) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }
  return true;
}

export async function optixUpdateFileHandler(req: Request, res: Response) {
  if (!verifyOptixSecret(req, res)) return;

  const { fileId, webpBase64, fileName } = req.body;
  if (!fileId || !webpBase64 || !fileName) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  try {
    const file = await db.file.findUnique({
      where: { id: fileId },
    });

    if (!file) {
      res.status(404).json({ error: 'File not found' });
      return;
    }

    // 1. Decode compressed WebP bytes from base64
    const buffer = Buffer.from(webpBase64, 'base64');
    const newSizeMb = buffer.length / (1024 * 1024);

    // 2. Generate a clean object key for the new WebP file
    const newObjectKey = buildObjectKey(
      file.ownerId,
      file.folderId || 'root',
      fileName,
    );

    const r2Config = file.isCustomR2
      ? (await resolveUserR2Config(file.ownerId)).config
      : getDefaultR2Config();

    // 3. Upload to Cloudflare R2
    await uploadObject(newObjectKey, buffer, 'image/webp', r2Config);

    // 4. Delete old object from Cloudflare R2
    try {
      const oldObjectKey = extractObjectKey(file.s3Url, r2Config);
      await deleteObject(oldObjectKey, r2Config);
    } catch (err) {
      console.error('Failed to delete old object from R2:', err);
    }

    // 5. Update database atomically inside a transaction
    const newS3Url = storageUrlForKey(newObjectKey, r2Config);
    const sizeDiff = newSizeMb - file.sizeMb;

    const [updatedFile] = await db.$transaction([
      db.file.update({
        where: { id: fileId },
        data: {
          name: fileName,
          s3Url: newS3Url,
          sizeMb: newSizeMb,
        },
        select: { id: true, name: true, s3Url: true, sizeMb: true },
      }),
      db.userStorage.update({
        where: { userId: file.ownerId },
        data: { usedStorage: { increment: sizeDiff } },
      }),
    ]);

    res.status(200).json({
      id: updatedFile.id,
      name: updatedFile.name,
      url: resolvePublicFileUrl(updatedFile.s3Url, r2Config),
      sizeMb: updatedFile.sizeMb,
    });
  } catch (error: any) {
    console.error('[Optix Update File Callback Error]:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

export async function optixRegisterTracksHandler(req: Request, res: Response) {
  if (!verifyOptixSecret(req, res)) return;

  const { fileId, subtitles, audioTracks, status, durationMs } = req.body;
  if (!fileId || !status) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  try {
    const file = await db.file.findUnique({
      where: { id: fileId },
    });

    if (!file) {
      res.status(404).json({ error: 'File not found' });
      return;
    }

    // Update the processing status of the file
    await db.file.update({
      where: { id: fileId },
      data: {
        processingStatus: status, // 'completed' or 'failed'
      },
    });

    // Create the decoding job history record
    const duration = typeof durationMs === 'number' ? durationMs : 0;
    const audiosCount = Array.isArray(audioTracks) ? audioTracks.length : 0;
    const subsCount = Array.isArray(subtitles) ? subtitles.length : 0;

    await db.decodingJob.create({
      data: {
        fileId,
        fileName: file.name,
        fileSizeMb: file.sizeMb,
        status,
        durationMs: duration,
        audioTracksCount: audiosCount,
        subtitleTracksCount: subsCount,
        ownerId: file.ownerId,
        startedAt: new Date(Date.now() - duration),
        completedAt: new Date(),
      },
    });

    if (status === 'completed') {
      // Clean up any old tracks for this file to avoid duplicates
      await db.subtitleTrack.deleteMany({ where: { fileId } });
      await db.audioTrack.deleteMany({ where: { fileId } });

      // Create new tracks in batch
      if (Array.isArray(subtitles) && subtitles.length > 0) {
        await db.subtitleTrack.createMany({
          data: subtitles.map((sub: any) => ({
            fileId,
            label: sub.label,
            language: sub.language,
            s3Url: sub.s3Url,
          })),
        });
      }

      if (Array.isArray(audioTracks) && audioTracks.length > 0) {
        await db.audioTrack.createMany({
          data: audioTracks.map((audio: any) => ({
            fileId,
            label: audio.label,
            language: audio.language,
            s3Url: audio.s3Url,
          })),
        });
      }
    }

    console.log(
      `[Optix Webhook] Successfully registered tracks for file ${fileId} with status ${status}`,
    );
    res.status(200).json({ success: true });
  } catch (error: any) {
    console.error('[Optix Register Tracks Callback Error]:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

export async function optixThumbnailStatusHandler(req: Request, res: Response) {
  if (!verifyOptixSecret(req, res)) return;

  const { fileId, status } = req.body;
  if (!fileId || status !== 'processing') {
    res.status(400).json({ error: 'Missing or invalid fileId/status' });
    return;
  }

  try {
    // Guard with thumbnailStatus: 'queued' so a delayed callback never overwrites 'completed'/'failed'
    await db.file.updateMany({
      where: { id: fileId, thumbnailStatus: 'queued' },
      data: { thumbnailStatus: 'processing' },
    });
    res.status(200).json({ success: true });
  } catch (error: unknown) {
    console.error('[Optix Thumbnail Status Callback Error]:', error);
    const message =
      error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: message });
  }
}

export async function optixRegisterThumbnailHandler(
  req: Request,
  res: Response,
) {
  if (!verifyOptixSecret(req, res)) return;

  const { fileId, thumbnailUrl, status, errorMessage, durationMs, fileType } =
    req.body;

  // Backwards-compatible: older Optix builds omit `status` and always send `thumbnailUrl`
  const resolvedStatus: 'completed' | 'failed' | null =
    status === 'failed'
      ? 'failed'
      : status === 'completed' || thumbnailUrl
        ? 'completed'
        : null;

  if (!fileId || !resolvedStatus) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  if (resolvedStatus === 'completed' && !thumbnailUrl) {
    res
      .status(400)
      .json({ error: 'thumbnailUrl is required when status is completed' });
    return;
  }

  try {
    const file = await db.file.findUnique({
      where: { id: fileId },
    });

    if (!file) {
      res.status(404).json({ error: 'File not found' });
      return;
    }

    const duration =
      typeof durationMs === 'number' && durationMs >= 0
        ? Math.round(durationMs)
        : 0;
    const completedAt = new Date();
    const startedAt = new Date(Date.now() - duration);
    const resolvedFileType =
      typeof fileType === 'string' && fileType
        ? fileType
        : getThumbnailFileType(file.name) || 'image';

    if (resolvedStatus === 'completed') {
      const r2Config = file.isCustomR2
        ? (await resolveUserR2Config(file.ownerId)).config
        : getDefaultR2Config();

      // Remove previous R2 thumbnail object when regenerating so storage does not leak
      if (file.thumbnailUrl) {
        const oldKey = extractObjectKey(file.thumbnailUrl, r2Config);
        const newKey = extractObjectKey(thumbnailUrl, r2Config);
        if (oldKey && oldKey !== newKey) {
          try {
            await deleteObject(oldKey, r2Config);
          } catch (err) {
            console.error(
              `[Optix Webhook] Failed to delete old thumbnail object ${oldKey}:`,
              err,
            );
          }
        }
      }

      const [updatedFile] = await db.$transaction([
        db.file.update({
          where: { id: fileId },
          data: {
            thumbnailUrl,
            hasThumbnail: true,
            thumbnailStatus: 'completed',
            thumbnailQueuedAt: null,
          },
        }),
        db.thumbnailJob.create({
          data: {
            fileId,
            fileName: file.name,
            fileSizeMb: file.sizeMb,
            fileType: resolvedFileType,
            status: 'completed',
            durationMs: duration,
            startedAt,
            completedAt,
            ownerId: file.ownerId,
          },
        }),
      ]);

      console.log(
        `[Optix Webhook] Successfully registered thumbnail for file ${fileId}: ${thumbnailUrl}`,
      );
      res.status(200).json({
        success: true,
        fileId: updatedFile.id,
        thumbnailUrl: updatedFile.thumbnailUrl,
        hasThumbnail: updatedFile.hasThumbnail,
      });
      return;
    }

    // Handle failed thumbnail job
    const cleanError =
      typeof errorMessage === 'string' && errorMessage.trim()
        ? errorMessage.trim().slice(0, 1000)
        : 'Thumbnail generation failed';

    await db.$transaction([
      db.file.update({
        where: { id: fileId },
        data: {
          hasThumbnail: false,
          thumbnailStatus: 'failed',
          thumbnailQueuedAt: null,
        },
      }),
      db.thumbnailJob.create({
        data: {
          fileId,
          fileName: file.name,
          fileSizeMb: file.sizeMb,
          fileType: resolvedFileType,
          status: 'failed',
          errorMessage: cleanError,
          durationMs: duration,
          startedAt,
          completedAt,
          ownerId: file.ownerId,
        },
      }),
    ]);

    console.warn(
      `[Optix Webhook] Thumbnail generation failed for file ${fileId}: ${cleanError}`,
    );
    res.status(200).json({
      success: true,
      fileId,
      hasThumbnail: false,
      status: 'failed',
    });
  } catch (error: unknown) {
    console.error('[Optix Register Thumbnail Callback Error]:', error);
    const message =
      error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: message });
  }
}
