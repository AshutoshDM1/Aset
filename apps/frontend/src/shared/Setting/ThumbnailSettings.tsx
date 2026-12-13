import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from 'motion/react';
import { toast } from 'sonner';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  ImageIcon,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  Video,
  XCircle,
} from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatFileSize } from '@/utils/file/file-utils';
import { trpc } from '@/utils/trpc';

type TabKey = 'missing' | 'queue' | 'history';

const TAB_ORDER: readonly TabKey[] = ['missing', 'queue', 'history'];

// Animate UI motion tokens (references/tokens.md)
const MOTION_TOKENS = {
  springSelection: { type: 'spring' as const, stiffness: 300, damping: 30 },
  springPress: {
    type: 'spring' as const,
    stiffness: 550,
    damping: 30,
    restSpeed: 10,
  },
  panelEnter: { duration: 0.24, ease: [0.25, 0.1, 0.35, 1] as const },
  panelLeave: { duration: 0.15, ease: [0, 0, 0.58, 1] as const },
  swap: { duration: 0.15, ease: [0.23, 1, 0.32, 1] as const },
  pressScale: 0.97,
  iconScale: 0.5,
  tabShiftPx: 12,
  panelBlur: 'blur(5px)',
  iconBlur: 'blur(2px)',
};

function formatDuration(ms: number) {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function FileTypeIcon({ fileType }: { fileType: string }) {
  if (fileType === 'video') {
    return <Video className="size-3.5 text-indigo-500 shrink-0" />;
  }
  if (fileType === 'pdf') {
    return <FileText className="size-3.5 text-rose-500 shrink-0" />;
  }
  return <ImageIcon className="size-3.5 text-emerald-500 shrink-0" />;
}

function getPanelMotionProps(direction: 1 | -1, shouldReduceMotion: boolean) {
  const shift = shouldReduceMotion ? 0 : direction * MOTION_TOKENS.tabShiftPx;
  return {
    initial: {
      opacity: 0,
      x: shift,
      filter: MOTION_TOKENS.panelBlur,
    },
    animate: {
      opacity: 1,
      x: 0,
      filter: 'blur(0px)',
      transition: MOTION_TOKENS.panelEnter,
    },
    exit: {
      opacity: 0,
      x: -shift,
      filter: MOTION_TOKENS.panelBlur,
      transition: MOTION_TOKENS.panelLeave,
    },
  };
}

function getIconSwapProps(shouldReduceMotion: boolean) {
  const scale = shouldReduceMotion ? 1 : MOTION_TOKENS.iconScale;
  return {
    initial: { opacity: 0, scale, filter: MOTION_TOKENS.iconBlur },
    animate: {
      opacity: 1,
      scale: 1,
      filter: 'blur(0px)',
      transition: MOTION_TOKENS.swap,
    },
    exit: {
      opacity: 0,
      scale,
      filter: MOTION_TOKENS.iconBlur,
      transition: MOTION_TOKENS.swap,
    },
  };
}

export function ThumbnailSettings() {
  return (
    <MotionConfig reducedMotion="user">
      <ThumbnailSettingsContent />
    </MotionConfig>
  );
}

function ThumbnailSettingsContent() {
  const queryClient = useQueryClient();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [activeTab, setActiveTab] = useState<TabKey>('missing');
  const [direction, setDirection] = useState<1 | -1>(1);
  const [pendingFileId, setPendingFileId] = useState<string | null>(null);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const prevQueueCountRef = useRef(0);
  const tabRefs = useRef<Record<TabKey, HTMLButtonElement | null>>({
    missing: null,
    queue: null,
    history: null,
  });

  const { data: queueData, isLoading: isLoadingQueue } = useQuery({
    ...trpc.file.getThumbnailQueue.queryOptions(),
    refetchInterval: (query) =>
      (query.state.data?.length ?? 0) > 0 ? 3000 : 8000,
  });

  const activeQueueCount = queueData?.length ?? 0;

  const { data: statsData, isLoading: isLoadingStats } = useQuery({
    ...trpc.file.getThumbnailStats.queryOptions(),
    refetchInterval: activeQueueCount > 0 ? 3000 : 10000,
  });

  const { data: missingData, isLoading: isLoadingMissing } = useQuery({
    ...trpc.file.getMissingThumbnails.queryOptions(),
    refetchInterval: activeQueueCount > 0 ? 3000 : 10000,
  });

  const { data: historyData, isLoading: isLoadingHistory } = useQuery({
    ...trpc.file.getThumbnailHistory.queryOptions(),
    refetchInterval: activeQueueCount > 0 ? 4000 : 12000,
  });

  const invalidateThumbnailQueries = useCallback(() => {
    void queryClient.invalidateQueries(
      trpc.file.getThumbnailStats.queryFilter(),
    );
    void queryClient.invalidateQueries(
      trpc.file.getMissingThumbnails.queryFilter(),
    );
    void queryClient.invalidateQueries(
      trpc.file.getThumbnailQueue.queryFilter(),
    );
    void queryClient.invalidateQueries(
      trpc.file.getThumbnailHistory.queryFilter(),
    );
    void queryClient.invalidateQueries(trpc.file.listByFolder.queryFilter());
    void queryClient.invalidateQueries(trpc.file.getRecent.queryFilter());
    void queryClient.invalidateQueries(trpc.file.getStarred.queryFilter());
  }, [queryClient]);

  // Refresh dashboard file views when queued jobs complete
  useEffect(() => {
    if (prevQueueCountRef.current > activeQueueCount) {
      invalidateThumbnailQueries();
    }
    prevQueueCountRef.current = activeQueueCount;
  }, [activeQueueCount, invalidateThumbnailQueries]);

  const regenerateOneMutation = useMutation({
    ...trpc.file.regenerateThumbnail.mutationOptions(),
    onMutate: ({ fileId }) => {
      setPendingFileId(fileId);
    },
    onSuccess: (res) => {
      toast.success(
        res.alreadyQueued
          ? 'Thumbnail is already queued for generation'
          : 'Thumbnail generation queued',
      );
      invalidateThumbnailQueries();
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to queue thumbnail generation');
      invalidateThumbnailQueries();
    },
    onSettled: () => {
      setPendingFileId(null);
    },
  });

  const generateAllMutation = useMutation({
    ...trpc.file.regenerateAllMissingThumbnails.mutationOptions(),
    onSuccess: (res) => {
      if (res.enqueuedCount === 0 && res.failedCount === 0) {
        toast.info('No eligible missing thumbnails to queue');
      } else if (res.failedCount > 0) {
        toast.warning(
          `Queued ${res.enqueuedCount} thumbnails (${res.failedCount} failed to enqueue)`,
        );
      } else {
        toast.success(
          `Queued ${res.enqueuedCount} ${res.enqueuedCount === 1 ? 'file' : 'files'} for thumbnail generation`,
        );
      }
      invalidateThumbnailQueries();
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to queue missing thumbnails');
    },
  });

  const clearHistoryMutation = useMutation({
    ...trpc.file.clearThumbnailHistory.mutationOptions(),
    onMutate: (variables) => {
      setDeletingJobId(variables?.jobId ?? 'all');
    },
    onSuccess: (_, variables) => {
      toast.success(
        variables?.jobId ? 'History item deleted' : 'Thumbnail history cleared',
      );
      void queryClient.invalidateQueries(
        trpc.file.getThumbnailHistory.queryFilter(),
      );
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to delete thumbnail history');
    },
    onSettled: () => {
      setDeletingJobId(null);
    },
  });

  const selectTab = useCallback(
    (next: TabKey) => {
      if (next === activeTab) return;
      const prevIdx = TAB_ORDER.indexOf(activeTab);
      const nextIdx = TAB_ORDER.indexOf(next);
      setDirection(nextIdx > prevIdx ? 1 : -1);
      setActiveTab(next);
    },
    [activeTab],
  );

  const handleTabKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    let targetIdx: number | null = null;
    if (e.key === 'ArrowRight') {
      targetIdx = (idx + 1) % TAB_ORDER.length;
    } else if (e.key === 'ArrowLeft') {
      targetIdx = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    } else if (e.key === 'Home') {
      targetIdx = 0;
    } else if (e.key === 'End') {
      targetIdx = TAB_ORDER.length - 1;
    }
    if (targetIdx !== null) {
      e.preventDefault();
      const targetTab = TAB_ORDER[targetIdx];
      selectTab(targetTab);
      tabRefs.current[targetTab]?.focus();
    }
  };

  const stats = statsData ?? {
    generatedCount: 0,
    missingCount: 0,
    queuedCount: 0,
    totalSupportedCount: 0,
  };
  const missingFiles = missingData ?? [];
  const queueFiles = queueData ?? [];
  const history = historyData ?? [];
  const coveragePct =
    stats.totalSupportedCount > 0
      ? Math.round((stats.generatedCount / stats.totalSupportedCount) * 100)
      : 100;

  const tabs = useMemo(
    () => [
      { id: 'missing' as const, label: 'Missing', count: missingFiles.length },
      { id: 'queue' as const, label: 'Queue', count: queueFiles.length },
      { id: 'history' as const, label: 'History', count: history.length },
    ],
    [missingFiles.length, queueFiles.length, history.length],
  );

  const pressScale = shouldReduceMotion
    ? 'scale(1)'
    : `scale(${MOTION_TOKENS.pressScale})`;

  if (
    isLoadingStats ||
    isLoadingMissing ||
    isLoadingQueue ||
    isLoadingHistory
  ) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-2.5 text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-primary" />
        <span className="text-xs font-medium">Loading thumbnails…</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 w-full min-w-0 h-full min-h-0">
      {/* Header + Primary Action */}
      <div className="flex flex-wrap items-start justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-foreground tracking-tight">
            Thumbnails
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            WebP previews for images, videos, and PDFs. History is kept for 5
            days.
          </p>
        </div>

        <motion.button
          type="button"
          disabled={missingFiles.length === 0 || generateAllMutation.isPending}
          onClick={() => generateAllMutation.mutate()}
          initial={{ transform: 'scale(1)' }}
          whileTap={
            missingFiles.length > 0 && !generateAllMutation.isPending
              ? { transform: pressScale }
              : undefined
          }
          transition={MOTION_TOKENS.springPress}
          className={cn(
            buttonVariants({
              variant: missingFiles.length > 0 ? 'default' : 'outline',
              size: 'sm',
            }),
            'h-8 px-3 rounded-lg text-xs font-medium gap-1.5 shrink-0 transition-colors active:translate-y-0',
          )}
        >
          <span className="relative inline-flex items-center justify-center size-3.5">
            <AnimatePresence mode="popLayout" initial={false}>
              {generateAllMutation.isPending ? (
                <motion.span
                  key="loading"
                  {...getIconSwapProps(shouldReduceMotion)}
                  className="inline-flex"
                >
                  <Loader2 className="size-3.5 animate-spin" />
                </motion.span>
              ) : (
                <motion.span
                  key="idle"
                  {...getIconSwapProps(shouldReduceMotion)}
                  className="inline-flex"
                >
                  <Sparkles className="size-3.5" />
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          <span>Generate All ({missingFiles.length})</span>
        </motion.button>
      </div>

      {/* Compact Metric Strip */}
      <div className="grid grid-cols-3 divide-x divide-border/60 rounded-xl border border-border/60 bg-muted/20 shrink-0">
        <div className="px-3.5 py-2.5 min-w-0">
          <span className="text-[11px] text-muted-foreground block">
            Generated
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-sm font-semibold text-foreground tabular-nums">
              {stats.generatedCount}
            </span>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {coveragePct}%
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => selectTab('missing')}
          className="px-3.5 py-2.5 text-left min-w-0 transition-colors hover:bg-muted/40 cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
        >
          <span className="text-[11px] text-muted-foreground block">
            Missing
          </span>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-sm font-semibold text-foreground tabular-nums">
              {stats.missingCount}
            </span>
            {stats.missingCount > 0 && (
              <span
                className="size-1.5 rounded-full bg-amber-500"
                aria-hidden="true"
              />
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => selectTab('queue')}
          className="px-3.5 py-2.5 text-left min-w-0 transition-colors hover:bg-muted/40 cursor-pointer rounded-r-xl focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
        >
          <span className="text-[11px] text-muted-foreground block">
            In Queue
          </span>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-sm font-semibold text-foreground tabular-nums">
              {queueFiles.length}
            </span>
            {queueFiles.length > 0 && (
              <span
                className="size-1.5 rounded-full bg-primary animate-pulse"
                aria-hidden="true"
              />
            )}
          </div>
        </button>
      </div>

      {/* Slim Live Banner (visible only when jobs are active & user is on another tab) */}
      {queueFiles.length > 0 && activeTab !== 'queue' && (
        <button
          type="button"
          onClick={() => selectTab('queue')}
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-primary/20 bg-primary/5 text-xs text-foreground hover:bg-primary/10 transition-colors cursor-pointer shrink-0"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Loader2 className="size-3.5 animate-spin text-primary shrink-0" />
            <span className="truncate font-medium">
              Processing {queueFiles.length}{' '}
              {queueFiles.length === 1 ? 'thumbnail' : 'thumbnails'}…
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary shrink-0">
            View queue
            <ArrowRight className="size-3" />
          </span>
        </button>
      )}

      {/* Segmented Tabs + Contextual Action */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div
          role="tablist"
          aria-label="Thumbnail status views"
          className="inline-flex items-center rounded-lg bg-muted/60 p-0.5 border border-border/50"
        >
          {tabs.map((tab, idx) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`thumbnail-panel-${tab.id}`}
                id={`thumbnail-tab-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => selectTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={cn(
                  'relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1',
                  isSelected
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {isSelected && (
                  <motion.span
                    layoutId="thumbnail-settings-tab-pill"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : MOTION_TOKENS.springSelection
                    }
                    className="absolute inset-0 rounded-md bg-background shadow-xs border border-border/50"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      'text-[11px] tabular-nums',
                      isSelected
                        ? 'text-muted-foreground'
                        : 'text-muted-foreground/70',
                    )}
                  >
                    {tab.count}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {activeTab === 'history' && history.length > 0 && (
          <motion.button
            type="button"
            disabled={clearHistoryMutation.isPending}
            onClick={() => clearHistoryMutation.mutate()}
            initial={{ transform: 'scale(1)' }}
            whileTap={
              !clearHistoryMutation.isPending
                ? { transform: pressScale }
                : undefined
            }
            transition={MOTION_TOKENS.springPress}
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'sm' }),
              'h-7 px-2.5 rounded-lg text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 gap-1.5 transition-colors active:translate-y-0',
            )}
          >
            {deletingJobId === 'all' ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <Trash2 className="size-3" />
            )}
            <span>Clear history</span>
          </motion.button>
        )}
      </div>

      {/* Active Panel Content */}
      <div className="relative flex-1 min-h-0 overflow-x-clip">
        <AnimatePresence mode="wait" initial={false}>
          {activeTab === 'missing' && (
            <motion.div
              key="missing"
              role="tabpanel"
              id="thumbnail-panel-missing"
              aria-labelledby="thumbnail-tab-missing"
              {...getPanelMotionProps(direction, shouldReduceMotion)}
              className="w-full max-h-[340px] sm:max-h-[370px] overflow-y-auto custom-scrollbar pr-0.5"
            >
              {missingFiles.length === 0 ? (
                <div className="rounded-xl border border-border/60 bg-muted/10 px-4 py-10 flex flex-col items-center justify-center text-center">
                  <CheckCircle2 className="size-5 text-emerald-500 mb-2" />
                  <p className="text-xs font-medium text-foreground">
                    All supported files have thumbnails
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Missing images, videos, or PDFs will appear here for
                    one-click generation.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-border/60 divide-y divide-border/50 bg-background">
                  {missingFiles.map((file) => {
                    const isJobActive =
                      file.thumbnailStatus === 'queued' ||
                      file.thumbnailStatus === 'processing';
                    const isRowPending = pendingFileId === file.id;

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
                          disabled={isRowPending || isJobActive}
                          onClick={() =>
                            regenerateOneMutation.mutate({ fileId: file.id })
                          }
                          initial={{ transform: 'scale(1)' }}
                          whileTap={
                            !(isRowPending || isJobActive)
                              ? { transform: pressScale }
                              : undefined
                          }
                          transition={MOTION_TOKENS.springPress}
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
              )}
            </motion.div>
          )}

          {activeTab === 'queue' && (
            <motion.div
              key="queue"
              role="tabpanel"
              id="thumbnail-panel-queue"
              aria-labelledby="thumbnail-tab-queue"
              {...getPanelMotionProps(direction, shouldReduceMotion)}
              className="w-full max-h-[340px] sm:max-h-[370px] overflow-y-auto custom-scrollbar pr-0.5"
            >
              {queueFiles.length === 0 ? (
                <div className="rounded-xl border border-border/60 bg-muted/10 px-4 py-10 flex flex-col items-center justify-center text-center">
                  <Clock className="size-5 text-muted-foreground/60 mb-2" />
                  <p className="text-xs font-medium text-foreground">
                    Queue is empty
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Uploaded or regenerated thumbnail tasks appear here while
                    Optix processes them.
                  </p>
                </div>
              ) : (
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
                            {task.fileType.toUpperCase()} ·{' '}
                            {formatFileSize(task.sizeMb)} ·{' '}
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
              )}
            </motion.div>
          )}

          {activeTab === 'history' && (
            <motion.div
              key="history"
              role="tabpanel"
              id="thumbnail-panel-history"
              aria-labelledby="thumbnail-tab-history"
              {...getPanelMotionProps(direction, shouldReduceMotion)}
              className="w-full max-h-[340px] sm:max-h-[370px] overflow-y-auto custom-scrollbar pr-0.5"
            >
              {history.length === 0 ? (
                <div className="rounded-xl border border-border/60 bg-muted/10 px-4 py-10 flex flex-col items-center justify-center text-center">
                  <Clock className="size-5 text-muted-foreground/60 mb-2" />
                  <p className="text-xs font-medium text-foreground">
                    No recent thumbnail history
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Jobs from the last 5 days are logged here automatically.
                  </p>
                </div>
              ) : (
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
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                            <span className="uppercase">{job.fileType}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatFileSize(job.fileSizeMb)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDuration(job.durationMs)}</span>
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
                            disabled={pendingFileId === job.fileId}
                            onClick={() =>
                              regenerateOneMutation.mutate({
                                fileId: job.fileId,
                              })
                            }
                            initial={{ transform: 'scale(1)' }}
                            whileTap={
                              pendingFileId !== job.fileId
                                ? { transform: pressScale }
                                : undefined
                            }
                            transition={MOTION_TOKENS.springPress}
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
                          disabled={deletingJobId === job.id}
                          onClick={() =>
                            clearHistoryMutation.mutate({ jobId: job.id })
                          }
                          initial={{ transform: 'scale(1)' }}
                          whileTap={
                            deletingJobId !== job.id
                              ? { transform: pressScale }
                              : undefined
                          }
                          transition={MOTION_TOKENS.springPress}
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
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
