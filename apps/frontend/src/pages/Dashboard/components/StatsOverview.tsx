import { StatCard, StatGrid } from '@/components/easy-ui/stat-card';
import { CHART_COLORS } from '@/lib/chart-primitives';
import type { StatItem } from './mockData';

type StatsOverviewProps = {
  overview: StatItem[];
};

function parseNumericValue(raw: string): number {
  const n = Number(raw.replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : 0;
}

function parseDelta(raw: string): number {
  const n = parseFloat(raw.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function buildSparkTrend(value: number, trend: StatItem['trend']): number[] {
  if (trend === 'up' && value > 0) {
    return [
      0,
      Math.round(value * 0.25),
      Math.round(value * 0.5),
      Math.round(value * 0.8),
      value,
    ];
  }
  if (trend === 'down') {
    return [value + 4, value + 3, value + 2, value + 1, value];
  }
  return [value, value, value, value, value];
}

export function StatsOverview({ overview }: StatsOverviewProps) {
  return (
    <section aria-label="Overview stats">
      <StatGrid>
        {overview.map((stat, idx) => {
          const numericVal = parseNumericValue(stat.value);
          const delta = parseDelta(stat.change);
          return (
            <StatCard
              key={stat.id}
              label={stat.label}
              value={numericVal}
              trend={buildSparkTrend(numericVal, stat.trend)}
              delta={delta}
              period={stat.hint || 'Updated live'}
              color={CHART_COLORS[idx % CHART_COLORS.length]}
            />
          );
        })}
      </StatGrid>
    </section>
  );
}
