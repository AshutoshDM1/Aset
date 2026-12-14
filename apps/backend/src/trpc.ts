import { initTRPC, TRPCError } from '@trpc/server';
import type { Context } from './context';
import { checkAndTrackIngress } from './utils/ingressLimiter';

const t = initTRPC.context<Context>().create();

// Read-only account/billing/settings paths stay accessible so Free users can view usage or upgrade.
const INGRESS_EXEMPT_PATHS = new Set([
  'user.me',
  'user.updateStorageLimit',
  'user.getIngressUsage',
  'user.getR2Config',
  'user.saveR2Config',
  'user.toggleR2Config',
  'user.deleteR2Config',
  'pricing.getPlans',
]);

export const protectedProcedure = t.procedure.use(
  async ({ ctx, path, next }) => {
    if (!ctx.auth.userId) {
      throw new TRPCError({ code: 'UNAUTHORIZED' });
    }

    if (!INGRESS_EXEMPT_PATHS.has(path)) {
      const storage = await ctx.db.userStorage.findUnique({
        where: { userId: ctx.auth.userId },
        select: { plan: true },
      });
      const plan = storage?.plan ?? 'free';
      const ingress = await checkAndTrackIngress(ctx.auth.userId, plan);
      if (!ingress.allowed) {
        throw new TRPCError({
          code: 'TOO_MANY_REQUESTS',
          message: `Free plan monthly API ingress limit (${ingress.limit?.toLocaleString()} requests) reached. Upgrade to Pro for unlimited API ingress.`,
        });
      }
    }

    return next({
      ctx: {
        ...ctx,
        auth: ctx.auth as Extract<Context['auth'], { userId: string }>,
      },
    });
  },
);

export const router = t.router;
export const publicProcedure = t.procedure;
export const mergeRouters = t.mergeRouters;
