import type { Context } from '../../../context';
import { resolvePublicFileUrl } from '../../../utils/r2';
import {
  getThumbnailFileType,
  supportedThumbnailNameFilter,
} from '../../../utils/thumbnail';

export const getMissingThumbnailsHandler = async ({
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
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      sizeMb: true,
      createdAt: true,
      s3Url: true,
      thumbnailUrl: true,
      hasThumbnail: true,
      thumbnailStatus: true,
      thumbnailQueuedAt: true,
      folderId: true,
    },
  });

  return files.map((file) => ({
    id: file.id,
    name: file.name,
    sizeMb: file.sizeMb,
    createdAt: file.createdAt,
    folderId: file.folderId,
    url: resolvePublicFileUrl(file.s3Url),
    thumbnailUrl: file.thumbnailUrl
      ? resolvePublicFileUrl(file.thumbnailUrl)
      : null,
    hasThumbnail: file.hasThumbnail,
    thumbnailStatus: file.thumbnailStatus,
    thumbnailQueuedAt: file.thumbnailQueuedAt,
    fileType: getThumbnailFileType(file.name) ?? 'image',
  }));
};
