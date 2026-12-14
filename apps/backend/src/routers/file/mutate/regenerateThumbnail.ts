import { TRPCError } from '@trpc/server';
import type { Context } from '../../../context';
import {
  ACTIVE_THUMBNAIL_GUARD_MS,
  isThumbnailSupported,
  queueExistingFileThumbnail,
} from '../../../utils/thumbnail';

export interface RegenerateThumbnailInput {
  fileId: string;
}

export const regenerateThumbnailHandler = async ({
  ctx,
  input,
}: {
  ctx: Context & { auth: { userId: string } };
  input: RegenerateThumbnailInput;
}) => {
  const file = await ctx.db.file.findFirst({
    where: { id: input.fileId, ownerId: ctx.auth.userId },
    select: {
      id: true,
      name: true,
      s3Url: true,
      sizeMb: true,
      ownerId: true,
      folderId: true,
      trashed: true,
      thumbnailStatus: true,
      thumbnailQueuedAt: true,
    },
  });

  if (!file) {
    throw new TRPCError({
      code: 'NOT_FOUND',
      message: 'File not found',
    });
  }

  if (file.trashed) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Restore the file from trash before generating a thumbnail.',
    });
  }

  if (!isThumbnailSupported(file.name)) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Thumbnail generation is not supported for this file type.',
    });
  }

  const isRecentlyActive =
    (file.thumbnailStatus === 'queued' ||
      file.thumbnailStatus === 'processing') &&
    file.thumbnailQueuedAt &&
    Date.now() - file.thumbnailQueuedAt.getTime() < ACTIVE_THUMBNAIL_GUARD_MS;

  if (isRecentlyActive) {
    return { enqueued: true, alreadyQueued: true };
  }

  const enqueued = await queueExistingFileThumbnail(file);
  if (!enqueued) {
    throw new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to enqueue thumbnail job to Redis queue.',
    });
  }

  return { enqueued: true, alreadyQueued: false };
};
