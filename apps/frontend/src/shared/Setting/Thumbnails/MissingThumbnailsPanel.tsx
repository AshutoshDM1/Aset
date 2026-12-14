import { CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatFileSize } from '@/utils/file/file-utils';
import { getPressMotionProps } from '../settingMotion';
import { FileTypeIcon } from './FileTypeIcon';

export interface MissingThumbnailFile {
  id: string;
  name: string;
  fileType: string;
  sizeMb: number;
  thumbnailStatus: string | null;
}

interface MissingThumbnailsPanelProps {
  missingFiles: readonly MissingThumbnailFile[];
  pendingFileId: string | null;
  onRegenerate: (fileId: string) => void;
}

/** Lists supported files without generated thumbnails and allows queueing regeneration. */
export function MissingThumbnailsPanel({
  missingFiles,
  pendingFileId,
  onRegenerate,
}: MissingThumbnailsPanelProps) {
  const shouldReduceMotion = useReducedMotion() ?? false;

  if (missingFiles.length === 0) {
    return (
      <div className="rounded-xl border border-border/60 bg-muted/10 px-4 py-10 flex flex-col items-center justify-center text-center">
        <CheckCircle2 className="size-5 text-emerald-500 mb-2" />
        <p className="text-xs font-medium text-foreground">
          All supported files have thumbnails
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          Missing images, videos, or PDFs will appear here for one-click
          generation.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border/60 divide-y divide-border/50 bg-background">
      {missingFiles.map((file) => {
        const isJobActive =
          file.thumbnailStatus === 'queued' ||
          file.thumbnailStatus === 'processing';
        const isRowPending = pendingFileId === file.id;
        const canTrigger = !(isRowPending || isJobActive);

        return (
          <div
            key={file.id}
            className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-muted/30 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="size-7 rounded-md bg-muted/60 flex items-center justify-center shrink-0">
                <FileTypeIcon fileType={file.fileType} />
              </div>
              <div className="min-w-0">
                <p
                  className="text-xs font-medium text-foreground truncate"
                  title={file.name}
                >
                  {file.name}
                </p>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
                  <span className="uppercase">{file.fileType}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {formatFileSize(file.sizeMb)}
                  </span>
                  {file.thumbnailStatus === 'failed' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-destructive font-medium">
                        Failed
                      </span>
                    </>
                  )}
                  {isJobActive && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        {file.thumbnailStatus === 'processing'
                          ? 'Processing'
                          : 'Queued'}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <motion.button
              type="button"
              disabled={!canTrigger}
              onClick={() => onRegenerate(file.id)}
              {...getPressMotionProps(canTrigger, shouldReduceMotion)}
              className={cn(
                buttonVariants({ variant: 'outline', size: 'sm' }),
                'h-7 px-2.5 rounded-lg text-[11px] font-medium gap-1.5 shrink-0 transition-colors active:translate-y-0',
              )}
            >
              {isRowPending || isJobActive ? (
                <>
                  <Loader2 className="size-3 animate-spin text-primary" />
                  <span>{isJobActive ? 'Queued' : 'Adding…'}</span>
                </>
              ) : (
                <>
                  <RefreshCw className="size-3" />
                  <span>Generate</span>
                </>
              )}
            </motion.button>
          </div>
        );
      })}
    </div>
  );
}
