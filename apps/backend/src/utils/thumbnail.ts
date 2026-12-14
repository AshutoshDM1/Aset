import { randomUUID } from 'node:crypto';
import { db } from './db';
import { enqueueThumbnailProcess } from './mediaQueue';
import {
  extractObjectKey,
  presignGet,
  presignPut,
  resolveUserR2Config,
  storageUrlForKey,
} from './r2';

export const VIDEO_THUMBNAIL_EXTENSIONS = [
  '.mp4',
  '.mkv',
  '.mov',
  '.webm',
] as const;

export const IMAGE_THUMBNAIL_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
] as const;

export const PDF_THUMBNAIL_EXTENSIONS = ['.pdf'] as const;

export const THUMBNAIL_SUPPORTED_EXTENSIONS = [
  ...IMAGE_THUMBNAIL_EXTENSIONS,
  ...VIDEO_THUMBNAIL_EXTENSIONS,
  ...PDF_THUMBNAIL_EXTENSIONS,
] as const;

export type ThumbnailFileType = 'image' | 'video' | 'pdf';

// Jobs stuck in queued/processing past this threshold are marked failed by cleaner.ts
export const STALE_THUMBNAIL_MS = 30 * 60 * 1000;
// Re-queue cooldown prevents accidental duplicate Redis pushes while active
export const ACTIVE_THUMBNAIL_GUARD_MS = 5 * 60 * 1000;
export const THUMBNAIL_HISTORY_RETENTION_DAYS = 5;

export function getThumbnailFileType(
  fileName: string,
): ThumbnailFileType | null {
  const lower = fileName.toLowerCase();
  if (IMAGE_THUMBNAIL_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return 'image';
  }
  if (VIDEO_THUMBNAIL_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return 'video';
  }
  if (PDF_THUMBNAIL_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return 'pdf';
  }
  return null;
}

export function isThumbnailSupported(fileName: string): boolean {
  return getThumbnailFileType(fileName) !== null;
}

export function supportedThumbnailNameFilter() {
  return THUMBNAIL_SUPPORTED_EXTENSIONS.map((ext) => ({
    name: { endsWith: ext, mode: 'insensitive' as const },
  }));
}

export async function recordThumbnailEnqueueFailure(file: {
  id: string;
  name: string;
  sizeMb: number;
  ownerId: string;
}) {
  const fileType = getThumbnailFileType(file.name) ?? 'image';
  const now = new Date();

  await db.$transaction([
    db.file.update({
      where: { id: file.id },
      data: {
        hasThumbnail: false,
        thumbnailStatus: 'failed',
        thumbnailQueuedAt: null,
      },
    }),
    db.thumbnailJob.create({
      data: {
        fileId: file.id,
        fileName: file.name,
        fileSizeMb: file.sizeMb,
        fileType,
        status: 'failed',
        errorMessage: 'Failed to enqueue thumbnail job to Redis',
        durationMs: 0,
        startedAt: now,
        completedAt: now,
        ownerId: file.ownerId,
      },
    }),
  ]);
}

export interface ThumbnailEnqueueTarget {
  id: string;
  name: string;
  s3Url: string;
  sizeMb: number;
  ownerId: string;
  folderId: string | null;
}

/**
 * Pushes a thumbnail job for an already-marked-queued file and records failure if Redis push fails.
 */
export async function dispatchThumbnailProcess(
  file: ThumbnailEnqueueTarget,
): Promise<boolean> {
  let downloadUrl: string | undefined;
  let uploadUrl: string | undefined;
  let thumbnailUrl: string | undefined;

  try {
    const { config: r2Config } = await resolveUserR2Config(file.ownerId);
    const sourceKey = extractObjectKey(file.s3Url, r2Config);
    const folderStr = file.folderId || 'root';
    const thumbKey = `${file.ownerId}/${folderStr}/extracted/thumbnails/${randomUUID()}.webp`;

    downloadUrl = await presignGet(sourceKey, file.name, r2Config);
    uploadUrl = await presignPut(thumbKey, 'image/webp', r2Config);
    thumbnailUrl = storageUrlForKey(thumbKey, r2Config);
  } catch (err) {
    console.error(
      `[Thumbnail] Failed to prepare presigned URLs for ${file.id}:`,
      err,
    );
    await recordThumbnailEnqueueFailure(file);
    return false;
  }

  const enqueued = await enqueueThumbnailProcess({
    fileId: file.id,
    s3Url: file.s3Url,
    fileName: file.name,
    ownerId: file.ownerId,
    folderId: file.folderId,
    downloadUrl,
    uploadUrl,
    thumbnailUrl,
  });

  if (!enqueued) {
    await recordThumbnailEnqueueFailure(file);
    return false;
  }

  return true;
}

/**
 * Marks an existing file as queued and pushes its thumbnail job to Redis.
 * If Redis enqueue fails, rolls status to "failed" and records a ThumbnailJob entry.
 */
export async function queueExistingFileThumbnail(
  file: ThumbnailEnqueueTarget,
): Promise<boolean> {
  const now = new Date();
  await db.file.update({
    where: { id: file.id },
    data: {
      hasThumbnail: false,
      thumbnailStatus: 'queued',
      thumbnailQueuedAt: now,
    },
  });

  return dispatchThumbnailProcess(file);
}
