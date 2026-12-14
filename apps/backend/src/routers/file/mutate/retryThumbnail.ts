import { TRPCError } from '@trpc/server';
import type { Context } from '../../../context';
import {
  dispatchThumbnailProcess,
  getThumbnailFileType,
} from '../../../utils/thumbnail';

const RETRY_COOLDOWN_MS = 60_000; // 1 minute
const MAX_RETRIES = 3;

export const retryThumbnailHandler = async ({
  ctx,
  input,
}: {
  ctx: Context & { auth: { userId: string } };
  input: { fileId: string };
}) => {
  const file = await ctx.db.file.findFirst({
    where: {
      id: input.fileId,
      ownerId: ctx.auth.userId,
      trashed: false,
    },
    select: {
      id: true,
      name: true,
      s3Url: true,
      sizeMb: true,
      ownerId: true,
      folderId: true,
      createdAt: true,
      thumbnailStatus: true,
      thumbnailQueuedAt: true,
      thumbnailRetryCount: true,
    },
  });

  if (!file) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'File not found' });
  }

  if (
    file.thumbnailStatus !== 'queued' &&
    file.thumbnailStatus !== 'processing'
  ) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'This file is not currently in the thumbnail queue.',
    });
  }

  const queuedAt = (file.thumbnailQueuedAt ?? file.createdAt).getTime();
  const elapsedMs = Date.now() - queuedAt;
  if (elapsedMs < RETRY_COOLDOWN_MS) {
    const waitSec = Math.ceil((RETRY_COOLDOWN_MS - elapsedMs) / 1000);
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: `Please wait ${waitSec}s before retrying.`,
    });
  }

  if (file.thumbnailRetryCount >= MAX_RETRIES) {
    const now = new Date();
    await ctx.db.$transaction([
      ctx.db.file.update({
        where: { id: file.id },
        data: {
          hasThumbnail: false,
          thumbnailStatus: 'failed',
          thumbnailQueuedAt: null,
        },
      }),
      ctx.db.thumbnailJob.create({
        data: {
          fileId: file.id,
          fileName: file.name,
          fileSizeMb: file.sizeMb,
          fileType: getThumbnailFileType(file.name) ?? 'image',
          status: 'failed',
          errorMessage: 'Max retries (3) exceeded while stuck in queue',
          durationMs: 0,
          startedAt: file.thumbnailQueuedAt ?? file.createdAt,
          completedAt: now,
          ownerId: file.ownerId,
        },
      }),
    ]);

    return {
      status: 'failed' as const,
      retryCount: file.thumbnailRetryCount,
    };
  }

  const nextRetryCount = file.thumbnailRetryCount + 1;
  await ctx.db.file.update({
    where: { id: file.id },
    data: {
      thumbnailStatus: 'queued',
      thumbnailQueuedAt: new Date(),
      thumbnailRetryCount: nextRetryCount,
    },
  });

  await dispatchThumbnailProcess({
    id: file.id,
    name: file.name,
    s3Url: file.s3Url,
    sizeMb: file.sizeMb,
    ownerId: file.ownerId,
    folderId: file.folderId,
  });

  return {
    status: 'queued' as const,
    retryCount: nextRetryCount,
  };
};
