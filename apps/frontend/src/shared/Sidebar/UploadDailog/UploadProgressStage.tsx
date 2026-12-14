import { AlertCircle, CheckCircle2, FileIcon, X, XCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import FileThumbnail from '@/shared/Dashboard/FileThumbnail';
import { cn } from '@/lib/utils';
import { UPLOAD_MOTION_TOKENS } from './uploadMotion';
import { cancelFileUpload, useUploadStore } from './uploadStore';

export default function UploadProgressStage() {
  const { files, persistStructure } = useUploadStore();

  const successCount = files.filter((f) => f.status === 'success').length;
  const errorCount = files.filter((f) => f.status === 'error').length;
  const cancelledCount = files.filter((f) => f.status === 'cancelled').length;
  const completedCount = successCount + errorCount + cancelledCount;

  const overallProgress =
    files.length > 0
      ? Math.round(files.reduce((acc, f) => acc + f.progress, 0) / files.length)
      : 0;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-muted-foreground">
            Processing Upload Queue
          </span>
          <span className="font-semibold text-foreground tabular-nums">
            {completedCount} / {files.length} Completed
          </span>
        </div>
        <Progress value={overallProgress} className="h-1.5" />
      </div>

      <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto custom-scrollbar [scrollbar-gutter:stable] pr-0.5">
        {files.map((file) => {
          const isPending = file.status === 'idle';
          const isActive = file.status === 'uploading';
          const isSuccess = file.status === 'success';
          const isError = file.status === 'error';
          const isCancelled = file.status === 'cancelled';
          const hasSubPath =
            file.filepath &&
            file.filepath.includes('/') &&
            file.filepath.lastIndexOf('/') > 0;
          const dirPath =
            hasSubPath && file.filepath
              ? file.filepath.substring(0, file.filepath.lastIndexOf('/'))
              : '';

          return (
            <motion.div
              key={file.id}
              layout="position"
              transition={UPLOAD_MOTION_TOKENS.springReflow}
              className={cn(
                'border rounded-xl px-3.5 py-2.5 transition-colors',
                isSuccess && 'border-emerald-500/25 bg-emerald-500/5',
                isError && 'border-destructive/25 bg-destructive/5',
                isCancelled && 'border-border/60 bg-muted/30 opacity-70',
                isActive && 'border-primary/25 bg-primary/5',
                isPending && 'border-border/60 bg-background',
              )}
            >
              <div className="flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="size-6 shrink-0 flex items-center justify-center">
                    <FileThumbnail
                      name={file.name}
                      fallbackIcon={FileIcon}
                      fallbackColorClass="text-muted-foreground"
                    />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span
                      className={cn(
                        'truncate font-medium',
                        isCancelled
                          ? 'text-muted-foreground line-through'
                          : 'text-foreground',
                      )}
                      title={file.name}
                    >
                      {file.name}
                    </span>
                    {persistStructure && dirPath && (
                      <span className="text-[10px] text-muted-foreground truncate font-mono mt-0.5">
                        {dirPath}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isSuccess && (
                    <CheckCircle2 className="size-4 text-emerald-500" />
                  )}
                  {isError && (
                    <AlertCircle className="size-4 text-destructive" />
                  )}
                  {isCancelled && (
                    <XCircle className="size-4 text-muted-foreground" />
                  )}
                  {isActive && (
                    <span className="font-mono text-primary text-xs font-medium tabular-nums">
                      {file.progress}%
                    </span>
                  )}
                  {isPending && (
                    <span className="text-[11px] text-muted-foreground">
                      Waiting
                    </span>
                  )}
                  {(isActive || isPending) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Cancel upload for ${file.name}`}
                      className="size-6 text-muted-foreground/70 hover:text-destructive hover:bg-destructive/10 rounded-md cursor-pointer shrink-0"
                      onClick={() => cancelFileUpload(file.id)}
                      title="Cancel file upload"
                    >
                      <X className="size-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              {(isActive || isSuccess) && (
                <Progress
                  value={file.progress}
                  className={cn(
                    'h-1.5 mt-2',
                    isSuccess &&
                      '*:data-[slot=progress-indicator]:bg-emerald-500',
                  )}
                />
              )}

              {isError && file.errorMsg && (
                <span className="text-[11px] text-destructive mt-1.5 block">
                  {file.errorMsg}
                </span>
              )}
              {isCancelled && (
                <span className="text-[11px] text-muted-foreground mt-1.5 block">
                  Cancelled
                </span>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
