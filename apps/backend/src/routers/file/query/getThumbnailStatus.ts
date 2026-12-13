import { TRPCError } from '@trpc/server';
import type { Context } from '../../../context';
import { resolvePublicFileUrl } from '../../../utils/r2';
import { isThumbnailSupported } from '../../../utils/thumbnail';

export interface GetThumbnailStatusInput {
  fileId: string;
}

export const getThumbnailStatusHandler = async ({
  ctx,
  input,
}: {
  ctx: Context & { auth: { userId: string } };
  input: GetThumbnailStatusInput;
}) => {
  const currentUser = await ctx.db.user.findUnique({
    where: { id: ctx.auth.userId },
    select: { email: true },
  });
  const userEmail = (currentUser?.email || ctx.auth.email || '')
    .toLowerCase()
    .trim();

  const file = await ctx.db.file.findUnique({
    where: { id: input.fileId },
    include: {
      folder: {
        include: {
          shares: userEmail
            ? { where: { email: userEmail } }
            : { where: { email: '__never__' } },
        },
      },
    },
  });

  if (!file) {
    throw new TRPCError({
      code: 'NOT_FOUND',
      message: 'File not found',
    });
  }

  const isOwner = file.ownerId === ctx.auth.userId;
  const isSharedFolder = (file.folder?.shares.length ?? 0) > 0;
  const isPublicFolder = file.folder?.isPublic ?? false;

  if (!isOwner && !isSharedFolder && !isPublicFolder) {
    throw new TRPCError({
      code: 'FORBIDDEN',
      message: 'Access denied',
    });
  }

  return {
    id: file.id,
    hasThumbnail: file.hasThumbnail,
    thumbnailStatus: file.thumbnailStatus,
    thumbnailUrl: file.thumbnailUrl
      ? resolvePublicFileUrl(file.thumbnailUrl)
      : null,
    isSupported: isThumbnailSupported(file.name),
    isOwner,
  };
};
