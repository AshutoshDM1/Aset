import { TRPCError } from '@trpc/server';
import type { Context } from '../../../context';
import {
  extractObjectKey,
  deleteObject,
  resolveUserR2Config,
  getDefaultR2Config,
} from '../../../utils/r2';

export interface DeletePermanentlyInput {
  id: string;
}

export const deletePermanentlyHandler = async ({
  ctx,
  input,
}: {
  ctx: Context & { auth: { userId: string } };
  input: DeletePermanentlyInput;
}) => {
  const file = await ctx.db.file.findFirst({
    where: { id: input.id, ownerId: ctx.auth.userId },
    include: { subtitles: true, audioTracks: true },
  });
  if (!file) {
    throw new TRPCError({
      code: 'NOT_FOUND',
      message: 'File not found',
    });
  }

  const r2Config = file.isCustomR2
    ? (await resolveUserR2Config(file.ownerId)).config
    : getDefaultR2Config();

  const keysToDelete: string[] = [];
  keysToDelete.push(extractObjectKey(file.s3Url, r2Config));
  if (file.thumbnailUrl) {
    keysToDelete.push(extractObjectKey(file.thumbnailUrl, r2Config));
  }
  file.subtitles.forEach((sub) => {
    keysToDelete.push(extractObjectKey(sub.s3Url, r2Config));
  });
  file.audioTracks.forEach((aud) => {
    keysToDelete.push(extractObjectKey(aud.s3Url, r2Config));
  });

  for (const key of keysToDelete) {
    try {
      await deleteObject(key, r2Config);
    } catch (err) {
      console.error(`Failed to delete S3 asset ${key}:`, err);
    }
  }

  await ctx.db.$transaction([
    ctx.db.file.delete({
      where: { id: input.id },
    }),
    ctx.db.userStorage.update({
      where: { userId: ctx.auth.userId },
      data: { usedStorage: { decrement: file.sizeMb } },
    }),
  ]);

  return { success: true };
};
