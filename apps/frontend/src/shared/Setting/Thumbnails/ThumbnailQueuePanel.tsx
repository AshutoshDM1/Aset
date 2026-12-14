import { formatDistanceToNow } from 'date-fns';
import { Clock, Loader2 } from 'lucide-react';
import { formatFileSize } from '@/utils/file/file-utils';

export interface ThumbnailQueueItem {
  id: string;
  name: string;
  fileType: string;
  sizeMb: number;
  thumbnailStatus: string | null;
  thumbnailQueuedAt?: string | Date | null;
  createdAt: string | Date;
}

interface ThumbnailQueuePanelProps {
  queueFiles: readonly ThumbnailQueueItem[];
}

/** Shows thumbnails currently waiting in or being processed by Optix workers. */
export function ThumbnailQueuePanel({ queueFiles }: ThumbnailQueuePanelProps) {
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
      {queueFiles.map((task) => (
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
                {task.fileType.toUpperCase()} · {formatFileSize(task.sizeMb)} ·{' '}
                {task.thumbnailStatus === 'processing'
                  ? 'Processing'
                  : 'Waiting in queue'}
              </p>
            </div>
          </div>
          <span className="text-[11px] text-muted-foreground shrink-0 tabular-nums">
            {formatDistanceToNow(
              new Date(task.thumbnailQueuedAt ?? task.createdAt),
              { addSuffix: true },
            )}
          </span>
        </div>
      ))}
    </div>
  );
}
