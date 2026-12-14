export type ThumbnailTabKey = 'missing' | 'queue' | 'failed' | 'history';

interface ThumbnailMetricsStripProps {
  generatedCount: number;
  coveragePct: number;
  missingCount: number;
  queuedCount: number;
  onSelectTab: (tab: ThumbnailTabKey) => void;
}

/** Three-cell hairline summary strip for generated coverage, missing files, and queue size. */
export function ThumbnailMetricsStrip({
  generatedCount,
  coveragePct,
  missingCount,
  queuedCount,
  onSelectTab,
}: ThumbnailMetricsStripProps) {
  return (
    <div className="grid grid-cols-3 divide-x divide-border/60 rounded-xl border border-border/60 bg-muted/20 shrink-0">
      <div className="px-3.5 py-2.5 min-w-0">
        <span className="text-[11px] text-muted-foreground block">
          Generated
        </span>
        <div className="flex items-baseline gap-1.5 mt-0.5">
          <span className="text-sm font-semibold text-foreground tabular-nums">
            {generatedCount}
          </span>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {coveragePct}%
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSelectTab('missing')}
        className="px-3.5 py-2.5 text-left min-w-0 transition-colors hover:bg-muted/40 cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
      >
        <span className="text-[11px] text-muted-foreground block">Missing</span>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-sm font-semibold text-foreground tabular-nums">
            {missingCount}
          </span>
          {missingCount > 0 && (
            <span
              className="size-1.5 rounded-full bg-amber-500"
              aria-hidden="true"
            />
          )}
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('queue')}
        className="px-3.5 py-2.5 text-left min-w-0 transition-colors hover:bg-muted/40 cursor-pointer rounded-r-xl focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
      >
        <span className="text-[11px] text-muted-foreground block">
          In Queue
        </span>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-sm font-semibold text-foreground tabular-nums">
            {queuedCount}
          </span>
          {queuedCount > 0 && (
            <span
              className="size-1.5 rounded-full bg-primary animate-pulse"
              aria-hidden="true"
            />
          )}
        </div>
      </button>
    </div>
  );
}
