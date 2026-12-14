import { Maximize2, Upload } from 'lucide-react';
import { MotionConfig, motion, useReducedMotion } from 'motion/react';
import { UPLOAD_MOTION_TOKENS } from './uploadMotion';
import { useUploadStore } from './uploadStore';

export default function MinimizedPill() {
  return (
    <MotionConfig reducedMotion="user">
      <MinimizedPillContent />
    </MotionConfig>
  );
}

function MinimizedPillContent() {
  const { files, maximizeDialog } = useUploadStore();
  const shouldReduceMotion = useReducedMotion() ?? false;

  const successCount = files.filter((f) => f.status === 'success').length;
  const errorCount = files.filter((f) => f.status === 'error').length;
  const isAllDone =
    files.length > 0 && successCount + errorCount === files.length;

  const totalProgress =
    files.length > 0
      ? Math.round(files.reduce((acc, f) => acc + f.progress, 0) / files.length)
      : 0;

  return (
    <motion.button
      type="button"
      onClick={maximizeDialog}
      aria-label="Expand upload progress"
      initial={{
        opacity: 0,
        y: shouldReduceMotion ? 0 : 12,
        transform: `scale(${shouldReduceMotion ? 1 : UPLOAD_MOTION_TOKENS.toastScale})`,
        filter: UPLOAD_MOTION_TOKENS.blurSurface,
      }}
      animate={{
        opacity: 1,
        y: 0,
        transform: 'scale(1)',
        filter: 'blur(0px)',
        transitionEnd: { filter: 'none' },
      }}
      whileTap={
        shouldReduceMotion
          ? undefined
          : { transform: `scale(${UPLOAD_MOTION_TOKENS.pressScale})` }
      }
      transition={UPLOAD_MOTION_TOKENS.springToast}
      className="fixed bottom-5 right-5 z-50 flex items-center gap-3 bg-popover/95 backdrop-blur-md border border-border/80 text-popover-foreground rounded-2xl shadow-2xl px-4 py-3 text-left cursor-pointer hover:bg-muted/40 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-1 focus-visible:ring-offset-background"
    >
      <div className="flex items-center justify-center size-8 rounded-lg bg-primary/10 text-primary shrink-0">
        <Upload className="size-4" />
      </div>
      <div className="flex flex-col min-w-[140px]">
        <span className="text-xs font-semibold text-foreground">
          {isAllDone ? 'Upload Completed' : 'Uploading Files...'}
        </span>
        <span className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
          {successCount + errorCount} of {files.length} done ({totalProgress}%)
        </span>
        {!isAllDone && (
          <div className="w-full bg-muted rounded-full h-1 mt-1.5 overflow-hidden">
            <div
              className="bg-primary h-full transition-[width] duration-300"
              style={{ width: `${totalProgress}%` }}
            />
          </div>
        )}
      </div>
      <span
        aria-hidden="true"
        className="size-7 rounded-lg flex items-center justify-center text-muted-foreground shrink-0"
      >
        <Maximize2 className="size-3.5" />
      </span>
    </motion.button>
  );
}
