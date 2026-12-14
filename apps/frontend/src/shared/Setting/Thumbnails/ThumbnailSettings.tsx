import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Loader2, Trash2 } from 'lucide-react';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from 'motion/react';
import { toast } from 'sonner';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { trpc } from '@/utils/trpc';
import { SettingSegmentedTabs } from '../SettingSegmentedTabs';
import { getPanelMotionProps, getPressMotionProps } from '../settingMotion';
import { MissingThumbnailsPanel } from './MissingThumbnailsPanel';
import { ThumbnailHistoryPanel } from './ThumbnailHistoryPanel';
import {
  ThumbnailMetricsStrip,
  type ThumbnailTabKey,
} from './ThumbnailMetricsStrip';
import { ThumbnailQueuePanel } from './ThumbnailQueuePanel';

const TAB_ORDER: readonly ThumbnailTabKey[] = [
  'missing',
  'queue',
  'failed',
  'history',
];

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
  const [activeTab, setActiveTab] = useState<ThumbnailTabKey>('missing');
  const [direction, setDirection] = useState<1 | -1>(1);
  const [pendingFileId, setPendingFileId] = useState<string | null>(null);
  const [retryingFileId, setRetryingFileId] = useState<string | null>(null);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const prevQueueCountRef = useRef(0);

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

  const retryOneMutation = useMutation({
    ...trpc.file.retryThumbnail.mutationOptions(),
    onMutate: ({ fileId }) => {
      setRetryingFileId(fileId);
    },
    onSuccess: (res) => {
      if (res.status === 'failed') {
        toast.error('Max retries (3) reached. Moved to Failed tab.');
      } else {
        toast.success(`Thumbnail re-queued (attempt ${res.retryCount}/3)`);
      }
      invalidateThumbnailQueries();
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to retry thumbnail');
    },
    onSettled: () => {
      setRetryingFileId(null);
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
    (next: ThumbnailTabKey) => {
      if (next === activeTab) return;
      const prevIdx = TAB_ORDER.indexOf(activeTab);
      const nextIdx = TAB_ORDER.indexOf(next);
      setDirection(nextIdx > prevIdx ? 1 : -1);
      setActiveTab(next);
    },
    [activeTab],
  );

  const stats = statsData ?? {
    generatedCount: 0,
    missingCount: 0,
    queuedCount: 0,
    totalSupportedCount: 0,
  };
  const missingFiles = missingData ?? [];
  const queueFiles = queueData ?? [];
  const history = historyData ?? [];
  const failedJobs = useMemo(
    () => history.filter((j) => j.status === 'failed'),
    [history],
  );
  const coveragePct =
    stats.totalSupportedCount > 0
      ? Math.round((stats.generatedCount / stats.totalSupportedCount) * 100)
      : 100;

  const tabs = useMemo(
    () => [
      { id: 'missing' as const, label: 'Missing', count: missingFiles.length },
      { id: 'queue' as const, label: 'Queue', count: queueFiles.length },
      { id: 'failed' as const, label: 'Failed', count: failedJobs.length },
      { id: 'history' as const, label: 'History', count: history.length },
    ],
    [missingFiles.length, queueFiles.length, failedJobs.length, history.length],
  );

  if (
    isLoadingStats ||
    isLoadingMissing ||
    isLoadingQueue ||
    isLoadingHistory
  ) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[260px] gap-2.5 text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-primary" />
        <span className="text-xs font-medium">Loading thumbnails…</span>
      </div>
    );
  }

  const canGenerateAll =
    missingFiles.length > 0 && !generateAllMutation.isPending;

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
          disabled={!canGenerateAll}
          onClick={() => generateAllMutation.mutate()}
          {...getPressMotionProps(canGenerateAll, shouldReduceMotion)}
          className={cn(
            buttonVariants({
              variant: missingFiles.length > 0 ? 'default' : 'outline',
              size: 'sm',
            }),
            'h-8 px-3 rounded-lg text-xs font-medium gap-1.5 shrink-0 transition-colors active:translate-y-0',
          )}
        >
          {generateAllMutation.isPending && (
            <Loader2 className="size-3.5 animate-spin shrink-0" />
          )}
          <span>Generate All ({missingFiles.length})</span>
        </motion.button>
      </div>

      <ThumbnailMetricsStrip
        generatedCount={stats.generatedCount}
        coveragePct={coveragePct}
        missingCount={stats.missingCount}
        queuedCount={queueFiles.length}
        onSelectTab={selectTab}
      />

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
        <SettingSegmentedTabs
          tabs={tabs}
          activeTab={activeTab}
          onSelect={selectTab}
          layoutId="thumbnail-settings-tab-pill"
          ariaLabel="Thumbnail status views"
          idPrefix="thumbnail"
        />

        {activeTab === 'history' && history.length > 0 && (
          <motion.button
            type="button"
            disabled={clearHistoryMutation.isPending}
            onClick={() => clearHistoryMutation.mutate()}
            {...getPressMotionProps(
              !clearHistoryMutation.isPending,
              shouldReduceMotion,
            )}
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
              className="w-full h-full overflow-y-auto custom-scrollbar [scrollbar-gutter:stable] pr-0.5"
            >
              <MissingThumbnailsPanel
                missingFiles={missingFiles}
                pendingFileId={pendingFileId}
                onRegenerate={(fileId) =>
                  regenerateOneMutation.mutate({ fileId })
                }
              />
            </motion.div>
          )}

          {activeTab === 'queue' && (
            <motion.div
              key="queue"
              role="tabpanel"
              id="thumbnail-panel-queue"
              aria-labelledby="thumbnail-tab-queue"
              {...getPanelMotionProps(direction, shouldReduceMotion)}
              className="w-full h-full overflow-y-auto custom-scrollbar [scrollbar-gutter:stable] pr-0.5"
            >
              <ThumbnailQueuePanel
                queueFiles={queueFiles}
                retryingFileId={retryingFileId}
                onRetry={(fileId) => retryOneMutation.mutate({ fileId })}
              />
            </motion.div>
          )}

          {activeTab === 'failed' && (
            <motion.div
              key="failed"
              role="tabpanel"
              id="thumbnail-panel-failed"
              aria-labelledby="thumbnail-tab-failed"
              {...getPanelMotionProps(direction, shouldReduceMotion)}
              className="w-full h-full overflow-y-auto custom-scrollbar [scrollbar-gutter:stable] pr-0.5"
            >
              <ThumbnailHistoryPanel
                history={failedJobs}
                pendingFileId={pendingFileId}
                deletingJobId={deletingJobId}
                onRetry={(fileId) => regenerateOneMutation.mutate({ fileId })}
                onDeleteJob={(jobId) => clearHistoryMutation.mutate({ jobId })}
              />
            </motion.div>
          )}

          {activeTab === 'history' && (
            <motion.div
              key="history"
              role="tabpanel"
              id="thumbnail-panel-history"
              aria-labelledby="thumbnail-tab-history"
              {...getPanelMotionProps(direction, shouldReduceMotion)}
              className="w-full h-full overflow-y-auto custom-scrollbar [scrollbar-gutter:stable] pr-0.5"
            >
              <ThumbnailHistoryPanel
                history={history}
                pendingFileId={pendingFileId}
                deletingJobId={deletingJobId}
                onRetry={(fileId) => regenerateOneMutation.mutate({ fileId })}
                onDeleteJob={(jobId) => clearHistoryMutation.mutate({ jobId })}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
