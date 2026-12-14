// StorageOverview.tsx
// Right-panel content for the Storage tab — shows usage stats and a CTA to view plans.

import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { trpc } from '@/utils/trpc';
import { useSettingStore } from './settingStore';
import { useBillingStore } from '../../../store/billingStore';

const MB_PER_GB = 1024;

function mbToGb(mb: number) {
  return (mb / MB_PER_GB).toFixed(2);
}

function getPlanLabel(
  plan: string | undefined,
  totalMb: number,
  isCustomR2: boolean,
) {
  const planKey = plan?.toLowerCase() || '';
  if (planKey === 'self-hosted' || (isCustomR2 && planKey === 'free')) {
    return 'Self-Hosted (BYO-R2) — Unlimited';
  }
  if (planKey === 'free' || totalMb <= 1024) return 'Free plan — 1 GB';
  if (planKey === 'pro' || totalMb <= 512000) return 'Pro plan — 500 GB';
  if (planKey === 'business' || totalMb <= 1048576)
    return 'Business plan — 1 TB';
  return `Custom plan — ${(totalMb / 1024).toFixed(0)} GB`;
}

export function StorageOverview() {
  const { setStorageView, closeDialog } = useSettingStore();
  const openPricing = useBillingStore((state) => state.openPricing);
  const { data, isPending } = useQuery(trpc.user.me.queryOptions());
  const { data: ingress } = useQuery(trpc.user.getIngressUsage.queryOptions());

  const storage = data?.storage;
  const isCustomR2 = Boolean(storage?.isCustomR2);
  const totalMb = storage?.totalStorage ?? 1024;
  const usedMb = storage?.usedStorage ?? 0;
  const totalGb = totalMb / MB_PER_GB;
  const usedGb = usedMb / MB_PER_GB;
  const percent =
    totalMb > 0 ? Math.min(100, Math.round((usedMb / totalMb) * 100)) : 0;

  const ingressPercent =
    ingress && !ingress.unlimited && ingress.limit
      ? Math.min(100, Math.round((ingress.used / ingress.limit) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-base font-semibold">Storage</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Your current storage usage and plan details.
        </p>
      </div>

      {/* Usage meter */}
      <div className="flex flex-col gap-3 py-4 px-5 rounded-xl border border-border/60 bg-muted/20">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Storage Used</span>
          <span className="font-semibold tabular-nums">
            {isPending
              ? '—'
              : isCustomR2
                ? `${mbToGb(usedMb)} GB · Unlimited (BYO-R2)`
                : `${mbToGb(usedMb)} / ${totalGb.toFixed(0)} GB`}
          </span>
        </div>

        <Progress value={isCustomR2 ? 0 : percent} className="h-2" />

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {isCustomR2 ? 'Stored in your Cloudflare R2' : `${percent}% used`}
          </span>
          <span>
            {isCustomR2
              ? 'Unlimited'
              : `${(totalGb - usedGb).toFixed(2)} GB free`}
          </span>
        </div>
      </div>

      {/* API Ingress meter (Free plan metered, Paid plans unlimited) */}
      {ingress && (
        <div className="flex flex-col gap-2.5 py-3.5 px-5 rounded-xl border border-border/60 bg-muted/20">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Monthly API Ingress</span>
            <span className="font-semibold tabular-nums">
              {ingress.unlimited
                ? 'Unlimited'
                : `${ingress.used.toLocaleString()} / ${ingress.limit?.toLocaleString()} reqs`}
            </span>
          </div>
          {!ingress.unlimited && (
            <>
              <Progress value={ingressPercent} className="h-1.5" />
              <p className="text-[11px] text-muted-foreground">
                Free plan includes {ingress.limit?.toLocaleString()} API
                requests/month. Upgrade to Pro for unlimited API ingress.
              </p>
            </>
          )}
        </div>
      )}

      {/* Current plan row */}
      <div className="flex items-center justify-between py-3 border-b border-border/40">
        <div>
          <p className="text-sm font-medium">Current plan</p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs text-muted-foreground">
              {isPending
                ? 'Loading...'
                : getPlanLabel(storage?.plan, totalMb, isCustomR2)}
            </span>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="gap-1 text-xs text-primary hover:text-primary cursor-pointer"
          onClick={() => setStorageView('plans')}
        >
          Change plan
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Upgrade CTA */}
      <Button
        className="w-fit px-5 cursor-pointer"
        onClick={() => {
          closeDialog();
          openPricing();
        }}
      >
        Upgrade Storage
      </Button>
    </div>
  );
}
