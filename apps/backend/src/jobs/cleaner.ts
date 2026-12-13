import { db } from '../utils/db';
import {
  getThumbnailFileType,
  STALE_THUMBNAIL_MS,
  THUMBNAIL_HISTORY_RETENTION_DAYS,
} from '../utils/thumbnail';

// Background task to automatically fail video decodings that take > 5 hours
export async function checkAndFailLongRunningDecodings() {
  try {
    const fiveHoursAgo = new Date(Date.now() - 5 * 60 * 60 * 1000);
    const result = await db.file.updateMany({
      where: {
        processingStatus: 'processing',
        createdAt: {
          lt: fiveHoursAgo,
        },
      },
      data: {
        processingStatus: 'failed',
      },
    });
    if (result.count > 0) {
      console.log(
        `[Cleaner] Automatically marked ${result.count} stale video decodings as failed.`,
      );
    }
  } catch (err) {
    console.error('[Cleaner] Failed to clean up stale decodings:', err);
  }
}

// Background task to expire storage trials older than 15 days
export async function checkAndExpireTrials() {
  try {
    const now = new Date();
    const result = await db.userStorage.updateMany({
      where: {
        plan: 'trial',
        trialExpiresAt: {
          lte: now,
        },
      },
      data: {
        plan: 'free',
        totalStorage: 5 * 1024, // 5 GB free limit in MB
        trialExpiresAt: null,
      },
    });
    if (result.count > 0) {
      console.log(
        `[Cleaner] Automatically expired ${result.count} storage trials.`,
      );
    }
  } catch (err) {
    console.error('[Cleaner] Failed to clean up expired trials:', err);
  }
}

// One-time safe backfill for legacy files that already had a thumbnailUrl prior to hasThumbnail
export async function backfillLegacyThumbnails() {
  try {
    const result = await db.file.updateMany({
      where: {
        thumbnailUrl: { not: null },
        hasThumbnail: false,
        thumbnailStatus: null,
      },
      data: {
        hasThumbnail: true,
        thumbnailStatus: 'completed',
      },
    });
    if (result.count > 0) {
      console.log(
        `[Cleaner] Backfilled hasThumbnail=true for ${result.count} legacy files.`,
      );
    }
  } catch (err) {
    console.error('[Cleaner] Failed to backfill legacy thumbnails:', err);
  }
}

// Background task to mark stale thumbnail jobs (> 30m) as failed so they reappear for retry
export async function checkAndFailStaleThumbnails() {
  try {
    const cutoff = new Date(Date.now() - STALE_THUMBNAIL_MS);
    const staleFiles = await db.file.findMany({
      where: {
        thumbnailStatus: { in: ['queued', 'processing'] },
        OR: [
          { thumbnailQueuedAt: { lt: cutoff } },
          { thumbnailQueuedAt: null, createdAt: { lt: cutoff } },
        ],
      },
      select: {
        id: true,
        name: true,
        sizeMb: true,
        ownerId: true,
        thumbnailQueuedAt: true,
        createdAt: true,
      },
    });

    if (staleFiles.length === 0) return;

    const now = new Date();
    const staleIds = staleFiles.map((f) => f.id);

    await db.$transaction([
      db.file.updateMany({
        where: { id: { in: staleIds } },
        data: {
          hasThumbnail: false,
          thumbnailStatus: 'failed',
          thumbnailQueuedAt: null,
        },
      }),
      db.thumbnailJob.createMany({
        data: staleFiles.map((file) => {
          const startedAt = file.thumbnailQueuedAt ?? file.createdAt;
          return {
            fileId: file.id,
            fileName: file.name,
            fileSizeMb: file.sizeMb,
            fileType: getThumbnailFileType(file.name) ?? 'image',
            status: 'failed',
            errorMessage: 'Thumbnail job timed out or dropped from queue',
            durationMs: Math.max(0, now.getTime() - startedAt.getTime()),
            startedAt,
            completedAt: now,
            ownerId: file.ownerId,
          };
        }),
      }),
    ]);

    console.log(
      `[Cleaner] Marked ${staleFiles.length} stale thumbnail jobs as failed.`,
    );
  } catch (err) {
    console.error('[Cleaner] Failed to clean up stale thumbnails:', err);
  }
}

// Background task to delete thumbnail job history older than 5 days
export async function cleanupOldThumbnailHistory() {
  try {
    const retentionCutoff = new Date(
      Date.now() - THUMBNAIL_HISTORY_RETENTION_DAYS * 24 * 60 * 60 * 1000,
    );
    const result = await db.thumbnailJob.deleteMany({
      where: {
        completedAt: {
          lt: retentionCutoff,
        },
      },
    });
    if (result.count > 0) {
      console.log(
        `[Cleaner] Deleted ${result.count} thumbnail history records older than ${THUMBNAIL_HISTORY_RETENTION_DAYS} days.`,
      );
    }
  } catch (err) {
    console.error('[Cleaner] Failed to delete old thumbnail history:', err);
  }
}

export function startStaleDecodingsCleaner() {
  // Backfill legacy files once on startup
  void backfillLegacyThumbnails();

  // Run immediately on startup, and check every 15 minutes
  checkAndFailLongRunningDecodings();
  setInterval(checkAndFailLongRunningDecodings, 15 * 60 * 1000);

  checkAndFailStaleThumbnails();
  setInterval(checkAndFailStaleThumbnails, 15 * 60 * 1000);

  // Clean thumbnail history older than 5 days on startup, and every 6 hours
  cleanupOldThumbnailHistory();
  setInterval(cleanupOldThumbnailHistory, 6 * 60 * 60 * 1000);

  // Check trial expiries on startup, and run every 24 hours
  checkAndExpireTrials();
  setInterval(checkAndExpireTrials, 24 * 60 * 60 * 1000);
}
