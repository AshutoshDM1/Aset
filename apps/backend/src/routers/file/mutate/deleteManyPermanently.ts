import type { Context } from '../../../context';
import {
  extractObjectKey,
  deleteObject,
  resolveUserR2Config,
  getDefaultR2Config,
} from '../../../utils/r2';

export interface DeleteManyPermanentlyInput {
  ids: string[];
}

export const deleteManyPermanentlyHandler = async ({
  ctx,
  input,
}: {
  ctx: Context & { auth: { userId: string } };
  input: DeleteManyPermanentlyInput;
}) => {
  const files = await ctx.db.file.findMany({
    where: { id: { in: input.ids }, ownerId: ctx.auth.userId },
    include: { subtitles: true, audioTracks: true },
  });
  if (files.length === 0) return { success: true };

  const customR2 = files.some((f) => f.isCustomR2)
    ? (await resolveUserR2Config(ctx.auth.userId)).config
    : null;
  const defaultR2 = getDefaultR2Config();

  const deletions: Array<{ key: string; config: typeof defaultR2 }> = [];
  for (const file of files) {
    const cfg = file.isCustomR2 && customR2 ? customR2 : defaultR2;
    deletions.push({ key: extractObjectKey(file.s3Url, cfg), config: cfg });
    if (file.thumbnailUrl) {
      deletions.push({
        key: extractObjectKey(file.thumbnailUrl, cfg),
        config: cfg,
      });
    }
    file.subtitles.forEach((sub) => {
      deletions.push({ key: extractObjectKey(sub.s3Url, cfg), config: cfg });
    });
    file.audioTracks.forEach((aud) => {
      deletions.push({ key: extractObjectKey(aud.s3Url, cfg), config: cfg });
    });
  }

  for (const { key, config } of deletions) {
    try {
      await deleteObject(key, config);
    } catch (err) {
      console.error(`Failed to delete S3 asset ${key}:`, err);
    }
  }

  const totalSizeMb = files.reduce((sum, f) => sum + f.sizeMb, 0);

  const transactions: any[] = [
    ctx.db.file.deleteMany({
      where: { id: { in: input.ids }, ownerId: ctx.auth.userId },
    }),
  ];
  if (totalSizeMb > 0) {
    transactions.push(
      ctx.db.userStorage.update({
        where: { userId: ctx.auth.userId },
        data: { usedStorage: { decrement: totalSizeMb } },
      }),
    );
  }
  await ctx.db.$transaction(transactions);

  return { success: true };
};
