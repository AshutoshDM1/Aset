import { useMemo } from 'react';
import {
  InteractiveAreaChart,
  type AreaChartData,
  type ChartPoint,
} from '@/components/easy-ui/interactive-area-chart';
import type { UploadsPoint } from './mockData';

type UploadsChartProps = {
  data: UploadsPoint[];
  rangeDays: number;
  onRangeDaysChange: (days: number) => void;
};

function toChartPoint(
  point: UploadsPoint,
  index: number,
  total: number,
): ChartPoint {
  const parsed = Date.parse(point.date);
  const fallback = Date.now() - Math.max(0, total - 1 - index) * 86_400_000;
  return {
    date: Number.isFinite(parsed) ? parsed : fallback,
    value: point.uploads + point.downloads,
  };
}

export function UploadsChart({ data, rangeDays }: UploadsChartProps) {
  const chartData = useMemo<AreaChartData>(() => {
    const points = data.map((p, idx) => toChartPoint(p, idx, data.length));
    const safePoints =
      points.length > 0 ? points : [{ date: Date.now(), value: 0 }];
    return {
      '7D': safePoints.slice(-7),
      '30D': safePoints,
    };
  }, [data]);

  return (
    <div className="h-full rounded-2xl border border-border/60 bg-background p-5">
      <InteractiveAreaChart
        data={chartData}
        defaultRange={rangeDays <= 7 ? '7D' : '30D'}
        title="Activity (Uploads & Downloads)"
        height={240}
        valueFormat="number"
        className="h-full"
      />
    </div>
  );
}
