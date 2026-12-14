import { getRedisClient } from './redis';

export { getRedisClient };

export interface MediaJobPayload {
  fileId: string;
  s3Url: string;
  fileName: string;
  ownerId: string;
  folderId: string | null;
  downloadUrl?: string;
  uploadUrl?: string;
  thumbnailUrl?: string;
}

/**
 * Enqueues a video processing task to the Redis task list.
 */
export async function enqueueMediaProcess(payload: MediaJobPayload) {
  try {
    const client = getRedisClient();
    const queueKey = 'aset:media_tasks';
    const data = JSON.stringify(payload);

    // We push to the right of the list (RPUSH)
    await client.rpush(queueKey, data);
    console.log(
      `[MediaQueue] Enqueued media process job for file ${payload.fileId}`,
    );
  } catch (err) {
    console.error('[MediaQueue] Failed to enqueue job:', err);
  }
}

/**
 * Enqueues a thumbnail processing task to the Redis task list.
 */
export async function enqueueThumbnailProcess(
  payload: MediaJobPayload,
): Promise<boolean> {
  try {
    const client = getRedisClient();
    const queueKey = 'aset:thumbnail_tasks';
    const data = JSON.stringify(payload);

    // We push to the right of the list (RPUSH)
    await client.rpush(queueKey, data);
    console.log(
      `[MediaQueue] Enqueued thumbnail process job for file ${payload.fileId}`,
    );
    return true;
  } catch (err) {
    console.error('[MediaQueue] Failed to enqueue thumbnail job:', err);
    return false;
  }
}
