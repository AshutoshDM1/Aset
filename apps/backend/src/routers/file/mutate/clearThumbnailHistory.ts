import type { Context } from '../../../context';

export interface ClearThumbnailHistoryInput {
  jobId?: string;
}

export const clearThumbnailHistoryHandler = async ({
  ctx,
  input,
}: {
  ctx: Context & { auth: { userId: string } };
  input?: ClearThumbnailHistoryInput;
}) => {
  const result = await ctx.db.thumbnailJob.deleteMany({
    where: {
      ownerId: ctx.auth.userId,
      ...(input?.jobId ? { id: input.jobId } : {}),
    },
  });

  return { deletedCount: result.count };
};
