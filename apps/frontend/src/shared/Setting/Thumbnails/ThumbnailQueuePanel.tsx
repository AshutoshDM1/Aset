import { useEffect, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Clock, Loader2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatFileSize } from '@/utils/file/file-utils';

const RETRY_COOLDOWN_MS = 60_000;
const MAX_RETRIES = 3;

export interface ThumbnailQueueItem {
  id: string;
  name: string;
  fileType: string;
  sizeMb: number;
  thumbnailStatus: string | null;
  thumbnailQueuedAt?: string | Date | null;
  thumbnailRetryCount?: number;
  createdAt: string | Date;
}

interface ThumbnailQueuePanelProps {
  queueFiles: readonly ThumbnailQueueItem[];
  retryingFileId?: string | null;
  onRetry: (fileId: string) => void;
}

/** Shows thumbnails currently waiting in or being processed by Optix workers. */
export function ThumbnailQueuePanel({
  queueFiles,
  retryingFileId,
  onRetry,
}: ThumbnailQueuePanelProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (queueFiles.length === 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [queueFiles.length]);

  if (queueFiles.length === 0) {
    return (
      <div className="rounded-xl border border-border/60 bg-muted/10 px-4 py-10 flex flex-col items-center justify-center text-center">
        <Clock className="size-5 text-muted-foreground/60 mb-2" />
        <p className="text-xs font-medium text-foreground">Queue is empty</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          Uploaded or regenerated thumbnail tasks appear here while Optix
          processes them.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border/60 divide-y divide-border/50 bg-background">
      {queueFiles.map((task) => {
        const queuedAt = new Date(
          task.thumbnailQueuedAt ?? task.createdAt,
        ).getTime();
        const elapsedMs = Math.max(0, now - queuedAt);
        const isCoolingDown = elapsedMs < RETRY_COOLDOWN_MS;
        const waitSec = Math.ceil((RETRY_COOLDOWN_MS - elapsedMs) / 1000);
        const retryCount = task.thumbnailRetryCount ?? 0;
        const retriesLeft = Math.max(0, MAX_RETRIES - retryCount);
        const isRetrying = retryingFileId === task.id;

        return (
          <div
            key={task.id}
            className="px-3.5 py-2.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Loader2 className="size-3.5 text-primary animate-spin shrink-0" />
              <div className="min-w-0">
                <p
                  className="text-xs font-medium text-foreground truncate"
                  title={task.name}
                >
                  {task.name}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                  {task.fileType.toUpperCase()} · {formatFileSize(task.sizeMb)}{' '}
                  ·{' '}
                  {task.thumbnailStatus === 'processing'
                    ? 'Processing'
                    : 'Waiting in queue'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-[11px] text-muted-foreground tabular-nums hidden sm:inline">
                {formatDistanceToNow(
                  new Date(task.thumbnailQueuedAt ?? task.createdAt),
                  { addSuffix: true },
                )}
              </span>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isCoolingDown || isRetrying}
                onClick={() => onRetry(task.id)}
                className="h-7 px-2.5 text-[11px] gap-1.5 cursor-pointer"
                title={
                  isCoolingDown
                    ? `Available in ${waitSec}s`
                    : retriesLeft === 0
                      ? 'Max retries reached — click to move to Failed'
                      : `Retry (${retriesLeft} left)`
                }
              >
                {isRetrying ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <RotateCcw className="size-3" />
                )}
                <span>
                  {isCoolingDown
                    ? `Wait ${waitSec}s`
                    : retriesLeft === 0
                      ? 'Mark Failed'
                      : `Retry (${retriesLeft})`}
                </span>
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
