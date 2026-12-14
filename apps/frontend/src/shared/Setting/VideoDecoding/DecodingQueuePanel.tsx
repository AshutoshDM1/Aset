import { formatDistanceToNow } from 'date-fns';
import { CheckCircle2, Clock, PlayCircle } from 'lucide-react';
import { formatFileSize } from '@/utils/file/file-utils';

export interface DecodingQueueTask {
  id: string;
  name: string;
  sizeMb: number;
  createdAt: string | Date;
}

interface DecodingQueuePanelProps {
  tasks: readonly DecodingQueueTask[];
}

/** Renders active video decoding jobs or an empty state when idle. */
export function DecodingQueuePanel({ tasks }: DecodingQueuePanelProps) {
  if (tasks.length === 0) {
    return (
      <div className="rounded-xl border border-border/60 bg-muted/10 px-4 py-10 flex flex-col items-center justify-center text-center">
        <CheckCircle2 className="size-5 text-emerald-500 mb-2" />
        <p className="text-xs font-medium text-foreground">
          No active decodings
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          Newly uploaded videos will appear here while Optix extracts tracks.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border/60 divide-y divide-border/50 bg-background">
      {tasks.map((task) => (
        <div
          key={task.id}
          className="px-3.5 py-2.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <PlayCircle className="size-4 text-primary shrink-0" />
            <div className="min-w-0">
              <p
                className="text-xs font-medium text-foreground truncate"
                title={task.name}
              >
                {task.name}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                {formatFileSize(task.sizeMb)} · Extracting tracks
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground shrink-0 tabular-nums">
            <Clock className="size-3" />
            Started{' '}
            {formatDistanceToNow(new Date(task.createdAt), {
              addSuffix: true,
            })}
          </span>
        </div>
      ))}
    </div>
  );
}
