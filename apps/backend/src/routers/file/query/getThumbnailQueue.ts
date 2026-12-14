import type { Context } from '../../../context';
import { getThumbnailFileType } from '../../../utils/thumbnail';

export const getThumbnailQueueHandler = async ({
  ctx,
}: {
  ctx: Context & { auth: { userId: string } };
}) => {
  const files = await ctx.db.file.findMany({
    where: {
      ownerId: ctx.auth.userId,
      trashed: false,
      thumbnailStatus: { in: ['queued', 'processing'] },
    },
    orderBy: [{ thumbnailQueuedAt: 'desc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      name: true,
      sizeMb: true,
      createdAt: true,
      thumbnailStatus: true,
      thumbnailQueuedAt: true,
      thumbnailRetryCount: true,
    },
  });

  return files.map((file) => ({
    id: file.id,
    name: file.name,
    sizeMb: file.sizeMb,
    createdAt: file.createdAt,
    thumbnailStatus: file.thumbnailStatus,
    thumbnailQueuedAt: file.thumbnailQueuedAt,
    thumbnailRetryCount: file.thumbnailRetryCount,
    fileType: getThumbnailFileType(file.name) ?? 'image',
  }));
};
