import { formatDistanceToNow } from 'date-fns';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { formatFileSize } from '@/utils/file/file-utils';
import { formatDurationMs } from '../settingMotion';

export interface DecodingHistoryJob {
  id: string;
  fileName: string;
  fileSizeMb: number;
  status: string;
  audioTracksCount: number;
  subtitleTracksCount: number;
  durationMs: number;
  completedAt: string | Date;
}

interface DecodingHistoryPanelProps {
  history: readonly DecodingHistoryJob[];
}

/** Displays completed and failed video decoding runs chronologically. */
export function DecodingHistoryPanel({ history }: DecodingHistoryPanelProps) {
  if (history.length === 0) {
    return (
      <div className="rounded-xl border border-border/60 bg-muted/10 px-4 py-10 flex flex-col items-center justify-center text-center">
        <Clock className="size-5 text-muted-foreground/60 mb-2" />
        <p className="text-xs font-medium text-foreground">
          No decoding history
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          Completed and failed decoding jobs appear here in chronological order.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border/60 divide-y divide-border/50 bg-background">
      {history.map((job) => (
        <div
          key={job.id}
          className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {job.status === 'completed' ? (
              <CheckCircle2 className="size-4 text-emerald-500 shrink-0" />
            ) : (
              <XCircle className="size-4 text-destructive shrink-0" />
            )}
            <div className="min-w-0">
              <p
                className="text-xs font-medium text-foreground truncate"
                title={job.fileName}
              >
                {job.fileName}
              </p>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                <span>{formatFileSize(job.fileSizeMb)}</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                  {job.audioTracksCount} audio
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                  {job.subtitleTracksCount} subtitles
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatDurationMs(job.durationMs)}</span>
                <span className="sm:hidden" aria-hidden="true">
                  ·
                </span>
                <span className="sm:hidden">
                  {formatDistanceToNow(new Date(job.completedAt), {
                    addSuffix: true,
                  })}
                </span>
              </div>
            </div>
          </div>

          <span className="text-[11px] text-muted-foreground hidden sm:inline shrink-0 tabular-nums">
            {formatDistanceToNow(new Date(job.completedAt), {
              addSuffix: true,
            })}
          </span>
        </div>
      ))}
    </div>
  );
}
