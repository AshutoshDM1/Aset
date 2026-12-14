import { CHART_COLORS } from '@/lib/chart-primitives';
import { formatBytes } from './mockData';
import type { StorageSlice } from './mockData';

type StorageUsageProps = {
  storage: {
    totalBytes: number;
    usedBytes: number;
    slices: StorageSlice[];
  };
};

export function StorageUsage({ storage }: StorageUsageProps) {
  const { totalBytes, usedBytes, slices } = storage;
  const usedPct = Math.min(
    100,
    totalBytes > 0 ? (usedBytes / totalBytes) * 100 : 0,
  );

  const coloredSlices = slices.map((slice, idx) => ({
    ...slice,
    color: CHART_COLORS[idx % CHART_COLORS.length],
  }));

  const remainingBytes = Math.max(0, totalBytes - usedBytes);

  return (
    <div className="h-full flex flex-col gap-5 rounded-2xl border border-border/60 bg-background p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Storage</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatBytes(usedBytes)} of {formatBytes(totalBytes)} used
            </p>
          </div>
          <span className="text-sm font-semibold tabular-nums">
            {usedPct.toFixed(0)}%
          </span>
        </div>

        {/* Segmented proportional storage bar */}
        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-muted flex gap-0.5">
          {coloredSlices
            .filter((s) => s.bytes > 0)
            .map((slice) => {
              const widthPct =
                totalBytes > 0 ? (slice.bytes / totalBytes) * 100 : 0;
              return (
                <div
                  key={slice.id}
                  style={{
                    width: `${Math.max(widthPct, 1.5)}%`,
                    backgroundColor: slice.color,
                  }}
                  className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                  title={`${slice.label}: ${formatBytes(slice.bytes)}`}
                />
              );
            })}
        </div>
      </div>

      {/* Category breakdown rows with mini bars */}
      <div className="flex-1 flex flex-col justify-center gap-3.5">
        {coloredSlices.map((slice) => {
          const pct =
            usedBytes > 0 ? Math.round((slice.bytes / usedBytes) * 100) : 0;
          return (
            <div key={slice.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="font-medium text-foreground truncate">
                    {slice.label}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <span className="text-foreground font-medium">
                    {formatBytes(slice.bytes)}
                  </span>
                  <span className="text-muted-foreground w-8 text-right">
                    {pct}%
                  </span>
                </div>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-muted/60">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: slice.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-3 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground">
        <span>Available space</span>
        <span className="font-medium text-foreground tabular-nums">
          {formatBytes(remainingBytes)}
        </span>
      </div>
    </div>
  );
}
