import { formatDistanceToNow } from 'date-fns';
import {
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatFileSize } from '@/utils/file/file-utils';
import { formatDurationMs, getPressMotionProps } from '../settingMotion';

export interface ThumbnailHistoryJob {
  id: string;
  fileId: string;
  fileName: string;
  fileType: string;
  fileSizeMb: number;
  status: string;
  durationMs: number;
  completedAt: string | Date;
  errorMessage?: string | null;
}

interface ThumbnailHistoryPanelProps {
  history: readonly ThumbnailHistoryJob[];
  pendingFileId: string | null;
  deletingJobId: string | null;
  onRetry: (fileId: string) => void;
  onDeleteJob: (jobId: string) => void;
}

/** Displays completed and failed thumbnail jobs from the 5-day retention log. */
export function ThumbnailHistoryPanel({
  history,
  pendingFileId,
  deletingJobId,
  onRetry,
  onDeleteJob,
}: ThumbnailHistoryPanelProps) {
  const shouldReduceMotion = useReducedMotion() ?? false;

  if (history.length === 0) {
    return (
      <div className="rounded-xl border border-border/60 bg-muted/10 px-4 py-10 flex flex-col items-center justify-center text-center">
        <Clock className="size-5 text-muted-foreground/60 mb-2" />
        <p className="text-xs font-medium text-foreground">
          No recent thumbnail history
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          Jobs from the last 5 days are logged here automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border/60 divide-y divide-border/50 bg-background">
      {history.map((job) => {
        const canRetry = pendingFileId !== job.fileId;
        const canDelete = deletingJobId !== job.id;

        return (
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
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                  <span className="uppercase">{job.fileType}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatFileSize(job.fileSizeMb)}</span>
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
                {job.status === 'failed' && job.errorMessage && (
                  <p
                    className="text-[11px] text-destructive mt-0.5 truncate max-w-md"
                    title={job.errorMessage}
                  >
                    {job.errorMessage}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] text-muted-foreground hidden sm:inline tabular-nums">
                {formatDistanceToNow(new Date(job.completedAt), {
                  addSuffix: true,
                })}
              </span>
              {job.status === 'failed' && (
                <motion.button
                  type="button"
                  disabled={!canRetry}
                  onClick={() => onRetry(job.fileId)}
                  {...getPressMotionProps(canRetry, shouldReduceMotion)}
                  className={cn(
                    buttonVariants({
                      variant: 'outline',
                      size: 'sm',
                    }),
                    'h-6 px-2 text-[11px] rounded-md gap-1 transition-colors active:translate-y-0',
                  )}
                  title="Retry thumbnail generation"
                >
                  <RefreshCw className="size-3" />
                  <span>Retry</span>
                </motion.button>
              )}
              <motion.button
                type="button"
                disabled={!canDelete}
                onClick={() => onDeleteJob(job.id)}
                {...getPressMotionProps(canDelete, shouldReduceMotion)}
                aria-label={`Delete history for ${job.fileName}`}
                className={cn(
                  buttonVariants({ variant: 'ghost', size: 'icon' }),
                  'size-7 text-muted-foreground hover:text-destructive transition-colors active:translate-y-0',
                )}
                title="Delete history entry"
              >
                {deletingJobId === job.id ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Trash2 className="size-3" />
                )}
              </motion.button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
