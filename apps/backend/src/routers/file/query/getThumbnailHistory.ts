import type { Context } from '../../../context';
import { THUMBNAIL_HISTORY_RETENTION_DAYS } from '../../../utils/thumbnail';

export const getThumbnailHistoryHandler = async ({
  ctx,
}: {
  ctx: Context & { auth: { userId: string } };
}) => {
  const retentionCutoff = new Date(
    Date.now() - THUMBNAIL_HISTORY_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  );

  return ctx.db.thumbnailJob.findMany({
    where: {
      ownerId: ctx.auth.userId,
      completedAt: { gte: retentionCutoff },
    },
    orderBy: { completedAt: 'desc' },
    take: 200,
    select: {
      id: true,
      fileId: true,
      fileName: true,
      fileSizeMb: true,
      fileType: true,
      status: true,
      errorMessage: true,
      durationMs: true,
      startedAt: true,
      completedAt: true,
    },
  });
};
