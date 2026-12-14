import type { Context } from '../../../context';
import {
  ACTIVE_THUMBNAIL_GUARD_MS,
  dispatchThumbnailProcess,
  supportedThumbnailNameFilter,
} from '../../../utils/thumbnail';

export const regenerateAllMissingThumbnailsHandler = async ({
  ctx,
}: {
  ctx: Context & { auth: { userId: string } };
}) => {
  const files = await ctx.db.file.findMany({
    where: {
      ownerId: ctx.auth.userId,
      trashed: false,
      hasThumbnail: false,
      OR: supportedThumbnailNameFilter(),
    },
    select: {
      id: true,
      name: true,
      s3Url: true,
      sizeMb: true,
      ownerId: true,
      folderId: true,
      thumbnailStatus: true,
      thumbnailQueuedAt: true,
    },
  });

  const guardCutoff = new Date(Date.now() - ACTIVE_THUMBNAIL_GUARD_MS);
  const candidates = files.filter(
    (file) =>
      !(
        (file.thumbnailStatus === 'queued' ||
          file.thumbnailStatus === 'processing') &&
        file.thumbnailQueuedAt &&
        file.thumbnailQueuedAt > guardCutoff
      ),
  );

  if (candidates.length === 0) {
    return { enqueuedCount: 0, failedCount: 0 };
  }

  const now = new Date();
  await ctx.db.file.updateMany({
    where: { id: { in: candidates.map((f) => f.id) } },
    data: {
      hasThumbnail: false,
      thumbnailStatus: 'queued',
      thumbnailQueuedAt: now,
    },
  });

  let enqueuedCount = 0;
  let failedCount = 0;

  const BATCH_SIZE = 10;
  for (let i = 0; i < candidates.length; i += BATCH_SIZE) {
    const batch = candidates.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map((file) => dispatchThumbnailProcess(file)),
    );
    for (const ok of results) {
      if (ok) enqueuedCount++;
      else failedCount++;
    }
  }

  return { enqueuedCount, failedCount };
};
