import type { Context } from '../../../context';
import { supportedThumbnailNameFilter } from '../../../utils/thumbnail';

export const getThumbnailStatsHandler = async ({
  ctx,
}: {
  ctx: Context & { auth: { userId: string } };
}) => {
  const supportedWhere = {
    ownerId: ctx.auth.userId,
    trashed: false,
    OR: supportedThumbnailNameFilter(),
  };

  const [generatedCount, missingCount, queuedCount] = await Promise.all([
    ctx.db.file.count({
      where: { ...supportedWhere, hasThumbnail: true },
    }),
    ctx.db.file.count({
      where: { ...supportedWhere, hasThumbnail: false },
    }),
    ctx.db.file.count({
      where: {
        ownerId: ctx.auth.userId,
        trashed: false,
        thumbnailStatus: { in: ['queued', 'processing'] },
      },
    }),
  ]);

  return {
    generatedCount,
    missingCount,
    queuedCount,
    totalSupportedCount: generatedCount + missingCount,
  };
};
