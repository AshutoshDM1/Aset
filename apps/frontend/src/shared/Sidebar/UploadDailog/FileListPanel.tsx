import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileIcon, Info, Trash2 } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { UpgradeRequiredDialog } from '@/shared/BillingDailog/UpgradeRequiredDialog';
import FileThumbnail from '@/shared/Dashboard/FileThumbnail';
import { trpc } from '@/utils/trpc';
import { UPLOAD_MOTION_TOKENS, getRelativeFilepath } from './uploadMotion';
import { formatBytes, useUploadStore } from './uploadStore';

interface FileListPanelProps {
  localFiles: File[];
  setLocalFiles: React.Dispatch<React.SetStateAction<File[]>>;
  decodeVideos: boolean;
  setDecodeVideos: (v: boolean) => void;
}

export default function FileListPanel({
  localFiles,
  setLocalFiles,
  decodeVideos,
  setDecodeVideos,
}: FileListPanelProps) {
  const { persistStructure } = useUploadStore();
  const { data: userData } = useQuery(trpc.user.me.queryOptions());
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion() ?? false;
  const headingRef = useRef<HTMLDivElement>(null);

  const isVideoDecodingAllowed =
    userData?.storage?.videoDecodingEnabled ?? false;

  const videoFiles = localFiles.filter((f) => {
    const n = f.name.toLowerCase();
    return (
      n.endsWith('.mkv') ||
      n.endsWith('.mp4') ||
      n.endsWith('.mov') ||
      n.endsWith('.webm')
    );
  });
  const totalVideoSize = videoFiles.reduce((acc, f) => acc + f.size, 0);
  const totalBytes = localFiles.reduce((acc, f) => acc + f.size, 0);
  const isDecodingDisabled =
    videoFiles.length > 5 || totalVideoSize > 6 * 1024 * 1024 * 1024;

  const removeFile = (idx: number) =>
    setLocalFiles((prev) => prev.filter((_, i) => i !== idx));

  // Hand focus to a neighboring control before exiting item becomes inert (Animate UI rule A17)
  const handleRemove = (idx: number, rowEl: HTMLLIElement | null) => {
    if (rowEl) {
      const next = (rowEl.nextElementSibling ??
        rowEl.previousElementSibling) as HTMLElement | null;
      if (rowEl.contains(document.activeElement)) {
        (
          next?.querySelector<HTMLElement>('button, a, input') ??
          headingRef.current
        )?.focus();
      }
      rowEl.inert = true;
    }
    removeFile(idx);
  };

  if (localFiles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center text-center gap-2 py-8">
        <div className="size-10 rounded-xl bg-muted/50 border border-border/60 flex items-center justify-center">
          <FileIcon className="size-4 text-muted-foreground/60" />
        </div>
        <p className="text-xs text-muted-foreground">No files selected yet</p>
      </div>
    );
  }

  const seenKeys = new Map<string, number>();

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex flex-col gap-3">
        {/* Header */}
        <div
          ref={headingRef}
          tabIndex={-1}
          className="flex items-center justify-between shrink-0 outline-none"
        >
          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-medium text-foreground tabular-nums">
              {localFiles.length} file{localFiles.length > 1 ? 's' : ''}
            </span>
            <span aria-hidden="true" className="text-border">
              &middot;
            </span>
            <span className="text-muted-foreground font-mono text-[11px] tabular-nums">
              {formatBytes(totalBytes)}
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-xs h-7 px-2 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
            onClick={() => setLocalFiles([])}
          >
            Clear all
          </Button>
        </div>

        {/* Animated file list (gap layout + popLayout so removals never jump) */}
        <ul className="flex flex-col gap-1.5 max-h-[220px] overflow-y-auto custom-scrollbar [scrollbar-gutter:stable] pr-0.5">
          <AnimatePresence mode="popLayout" initial={false}>
            {localFiles.map((file, idx) => {
              const filepath = getRelativeFilepath(file);
              const baseKey = `${filepath}::${file.size}::${file.lastModified}`;
              const occurrence = seenKeys.get(baseKey) ?? 0;
              seenKeys.set(baseKey, occurrence + 1);
              const itemKey = `${baseKey}::${occurrence}`;

              const hasSubPath =
                filepath.includes('/') && filepath.lastIndexOf('/') > 0;
              const dirPath = hasSubPath
                ? filepath.substring(0, filepath.lastIndexOf('/'))
                : '';

              return (
                <motion.li
                  key={itemKey}
                  layout="position"
                  initial={{
                    opacity: 0,
                    y: shouldReduceMotion ? 0 : 8,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    transition: {
                      ...UPLOAD_MOTION_TOKENS.springReflow,
                      opacity: UPLOAD_MOTION_TOKENS.fade,
                    },
                  }}
                  exit={{
                    opacity: 0,
                    scale: shouldReduceMotion ? 1 : 0.96,
                    transition: UPLOAD_MOTION_TOKENS.fade,
                  }}
                  transition={UPLOAD_MOTION_TOKENS.springReflow}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-border/60 bg-background text-xs group hover:bg-muted/30 transition-colors"
                >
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
                        className="truncate text-foreground font-medium leading-snug"
                        title={file.name}
                      >
                        {file.name}
                      </span>
                      {persistStructure && dirPath && (
                        <span className="text-[10px] text-muted-foreground truncate font-mono">
                          {dirPath}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] text-muted-foreground font-mono tabular-nums">
                      {formatBytes(file.size)}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${file.name}`}
                      className="size-6 rounded-md text-muted-foreground/70 hover:text-destructive hover:bg-destructive/10 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-[opacity,color,background-color] cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemove(idx, e.currentTarget.closest('li'));
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>

        {/* Video decoding toggle — only when there are videos */}
        {videoFiles.length > 0 && (
          <div className="flex items-center justify-between shrink-0 border border-border/60 rounded-xl px-3.5 py-2.5 bg-muted/20">
            <Tooltip>
              <TooltipTrigger asChild>
                <label
                  htmlFor="video-decode-switch"
                  className="flex items-center gap-1.5 text-xs font-medium text-foreground cursor-pointer select-none"
                >
                  <Info className="size-3.5 text-muted-foreground" />
                  <span>Video decoding</span>
                  {isDecodingDisabled && (
                    <span className="text-destructive text-[11px]">
                      (disabled)
                    </span>
                  )}
                </label>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-60 text-xs">
                {isDecodingDisabled
                  ? 'Disabled: more than 5 videos or total size exceeds 6 GB.'
                  : 'Extract subtitle tracks and secondary audio from videos for multi-language playback.'}
              </TooltipContent>
            </Tooltip>
            <Switch
              id="video-decode-switch"
              checked={
                decodeVideos && !isDecodingDisabled && isVideoDecodingAllowed
              }
              disabled={isDecodingDisabled}
              onCheckedChange={(checked) => {
                if (!isVideoDecodingAllowed) {
                  setIsUpgradeOpen(true);
                  return;
                }
                setDecodeVideos(checked);
              }}
              className="scale-90"
            />
          </div>
        )}
        <UpgradeRequiredDialog
          isOpen={isUpgradeOpen}
          onOpenChange={setIsUpgradeOpen}
        />
      </div>
    </TooltipProvider>
  );
}
