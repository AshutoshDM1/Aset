import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Loader2 } from 'lucide-react';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from 'motion/react';
import { trpc } from '@/utils/trpc';
import { SettingSegmentedTabs } from '../SettingSegmentedTabs';
import { getPanelMotionProps } from '../settingMotion';
import { DecodingHistoryPanel } from './DecodingHistoryPanel';
import {
  DecodingMetricsStrip,
  type DecodingTabKey,
} from './DecodingMetricsStrip';
import { DecodingQueuePanel } from './DecodingQueuePanel';

const TAB_ORDER: readonly DecodingTabKey[] = ['queue', 'history'];

export function VideoDecodingSettings() {
  return (
    <MotionConfig reducedMotion="user">
      <VideoDecodingSettingsContent />
    </MotionConfig>
  );
}

function VideoDecodingSettingsContent() {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [selectedTab, setSelectedTab] = useState<DecodingTabKey | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);

  // Poll every 5 seconds to keep progress updated
  const { data: processingFiles, isLoading: isLoadingQueue } = useQuery({
    ...trpc.file.getProcessingFiles.queryOptions(),
    refetchInterval: 5000,
  });

  // Fetch decoding history
  const { data: decodingHistory, isLoading: isLoadingHistory } = useQuery({
    ...trpc.file.getDecodingHistory.queryOptions(),
    refetchInterval: 10000,
  });

  const activeTasks = processingFiles ?? [];
  const history = useMemo(() => decodingHistory ?? [], [decodingHistory]);

  // Default to Queue when videos are actively processing, otherwise show History immediately
  const activeTab: DecodingTabKey =
    selectedTab ??
    (activeTasks.length > 0
      ? 'queue'
      : history.length > 0
        ? 'history'
        : 'queue');

  const selectTab = useCallback(
    (next: DecodingTabKey) => {
      if (next === activeTab) return;
      const prevIdx = TAB_ORDER.indexOf(activeTab);
      const nextIdx = TAB_ORDER.indexOf(next);
      setDirection(nextIdx > prevIdx ? 1 : -1);
      setSelectedTab(next);
    },
    [activeTab],
  );

  const completedCount = useMemo(
    () => history.filter((job) => job.status === 'completed').length,
    [history],
  );
  const failedCount = useMemo(
    () => history.filter((job) => job.status !== 'completed').length,
    [history],
  );

  const tabs = useMemo(
    () => [
      { id: 'queue' as const, label: 'Queue', count: activeTasks.length },
      { id: 'history' as const, label: 'History', count: history.length },
    ],
    [activeTasks.length, history.length],
  );

  if (isLoadingQueue || isLoadingHistory) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[260px] gap-2.5 text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-primary" />
        <span className="text-xs font-medium">Loading decoding tasks…</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 w-full min-w-0 h-full min-h-0">
      <div className="min-w-0 shrink-0">
        <h3 className="text-base font-semibold text-foreground tracking-tight">
          Video Decoding
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Subtitle and secondary audio track extraction via Optix.
        </p>
      </div>

      <DecodingMetricsStrip
        activeCount={activeTasks.length}
        completedCount={completedCount}
        failedCount={failedCount}
        onSelectTab={selectTab}
      />

      {/* Slim Live Banner when viewing History while videos decode */}
      {activeTasks.length > 0 && activeTab !== 'queue' && (
        <button
          type="button"
          onClick={() => selectTab('queue')}
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-primary/20 bg-primary/5 text-xs text-foreground hover:bg-primary/10 transition-colors cursor-pointer shrink-0"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Loader2 className="size-3.5 animate-spin text-primary shrink-0" />
            <span className="truncate font-medium">
              Decoding {activeTasks.length}{' '}
              {activeTasks.length === 1 ? 'video' : 'videos'}…
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary shrink-0">
            View queue
            <ArrowRight className="size-3" />
          </span>
        </button>
      )}

      <div className="flex items-center justify-between gap-2 shrink-0">
        <SettingSegmentedTabs
          tabs={tabs}
          activeTab={activeTab}
          onSelect={selectTab}
          layoutId="decoding-settings-tab-pill"
          ariaLabel="Video decoding views"
          idPrefix="decoding"
        />
      </div>

      <div className="relative flex-1 min-h-0 overflow-x-clip">
        <AnimatePresence mode="wait" initial={false}>
          {activeTab === 'queue' && (
            <motion.div
              key="queue"
              role="tabpanel"
              id="decoding-panel-queue"
              aria-labelledby="decoding-tab-queue"
              {...getPanelMotionProps(direction, shouldReduceMotion)}
              className="w-full h-full overflow-y-auto custom-scrollbar [scrollbar-gutter:stable] pr-0.5"
            >
              <DecodingQueuePanel tasks={activeTasks} />
            </motion.div>
          )}

          {activeTab === 'history' && (
            <motion.div
              key="history"
              role="tabpanel"
              id="decoding-panel-history"
              aria-labelledby="decoding-tab-history"
              {...getPanelMotionProps(direction, shouldReduceMotion)}
              className="w-full h-full overflow-y-auto custom-scrollbar [scrollbar-gutter:stable] pr-0.5"
            >
              <DecodingHistoryPanel history={history} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
