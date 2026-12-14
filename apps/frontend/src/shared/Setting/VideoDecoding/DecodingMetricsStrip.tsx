export type DecodingTabKey = 'queue' | 'history';

interface DecodingMetricsStripProps {
  activeCount: number;
  completedCount: number;
  failedCount: number;
  onSelectTab: (tab: DecodingTabKey) => void;
}

/** Three-cell hairline metric bar with click-to-jump tab actions. */
export function DecodingMetricsStrip({
  activeCount,
  completedCount,
  failedCount,
  onSelectTab,
}: DecodingMetricsStripProps) {
  return (
    <div className="grid grid-cols-3 divide-x divide-border/60 rounded-xl border border-border/60 bg-muted/20 shrink-0">
      <button
        type="button"
        onClick={() => onSelectTab('queue')}
        className="px-3.5 py-2.5 text-left min-w-0 transition-colors hover:bg-muted/40 cursor-pointer rounded-l-xl focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
      >
        <span className="text-[11px] text-muted-foreground block">Active</span>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-sm font-semibold text-foreground tabular-nums">
            {activeCount}
          </span>
          {activeCount > 0 && (
            <span
              className="size-1.5 rounded-full bg-primary animate-pulse"
              aria-hidden="true"
            />
          )}
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('history')}
        className="px-3.5 py-2.5 text-left min-w-0 transition-colors hover:bg-muted/40 cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
      >
        <span className="text-[11px] text-muted-foreground block">Decoded</span>
        <span className="text-sm font-semibold text-foreground mt-0.5 block tabular-nums">
          {completedCount}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('history')}
        className="px-3.5 py-2.5 text-left min-w-0 transition-colors hover:bg-muted/40 cursor-pointer rounded-r-xl focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
      >
        <span className="text-[11px] text-muted-foreground block">Failed</span>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-sm font-semibold text-foreground tabular-nums">
            {failedCount}
          </span>
          {failedCount > 0 && (
            <span
              className="size-1.5 rounded-full bg-destructive"
              aria-hidden="true"
            />
          )}
        </div>
      </button>
    </div>
  );
}
