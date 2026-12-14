import * as React from 'react';
import { DonutChart, type DonutDatum } from '@/components/easy-ui/donut-chart';
import { CHART_COLORS } from '@/lib/chart-primitives';
import type { FileTypePoint } from './mockData';

type FileTypeBreakdownProps = {
  data: FileTypePoint[];
};

export function FileTypeBreakdown({ data }: FileTypeBreakdownProps) {
  const total = React.useMemo(
    () => data.reduce((acc, f) => acc + f.count, 0),
    [data],
  );

  const donutData = React.useMemo<DonutDatum[]>(() => {
    return data
      .filter((item) => item.count > 0)
      .map((item, idx) => ({
        label: item.type === 'Docs' ? 'Documents' : item.type,
        value: item.count,
        color: CHART_COLORS[idx % CHART_COLORS.length],
      }));
  }, [data]);

  return (
    <div className="h-full flex flex-col justify-between rounded-2xl border border-border/60 bg-background p-5">
      <div>
        <h2 className="text-base font-semibold">By file type</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {total.toLocaleString()} {total === 1 ? 'file' : 'files'} across
          categories
        </p>
      </div>

      <div className="mt-4 flex-1 flex items-center justify-center">
        <DonutChart
          data={donutData}
          size={156}
          thickness={20}
          centerLabel="Files"
          showLegend
          ariaLabel="Files by type"
        />
      </div>
    </div>
  );
}
