import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { router, protectedProcedure } from '../../trpc';
import { PRICING_PLANS } from '../../config/pricing.config';
import { decryptSecret, encryptSecret } from '../../utils/crypto';
import { verifyR2Connection } from '../../utils/r2';
import { getIngressUsage } from '../../utils/ingressLimiter';

export const userRouter = router({
  me: protectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.db.user.findUnique({
      where: { id: ctx.auth.userId },
      include: { storage: true, r2Config: { select: { enabled: true } } },
    });

    if (!user) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'User not provisioned',
      });
    }

    const planName = user.storage?.plan || 'free';
    const plan = PRICING_PLANS.find(
      (p) =>
        p.name.toLowerCase().includes(planName.toLowerCase()) ||
        ((planName.toLowerCase() === 'free' ||
          planName.toLowerCase() === 'self-hosted') &&
          p.monthlyPrice === 0),
    );
    const isCustomR2 = Boolean(user.r2Config?.enabled);
    const maxFileUploadSize = isCustomR2
      ? Number.MAX_SAFE_INTEGER
      : plan
        ? plan.maxFileUploadSize
        : 200;
    const videoDecodingEnabled =
      planName !== 'free' && planName !== 'self-hosted';

    return {
      ...user,
      storage: user.storage
        ? {
            ...user.storage,
            maxFileUploadSize,
            videoDecodingEnabled,
            isCustomR2,
          }
        : null,
    };
  }),

  updateStorageLimit: protectedProcedure
    .input(z.object({ planId: z.enum(['free', 'pro', 'business']) }))
    .mutation(async ({ ctx, input }) => {
      const freePlan = PRICING_PLANS.find((p) => p.monthlyPrice === 0);
      const proPlan = PRICING_PLANS.find((p) =>
        p.name.toLowerCase().includes('pro'),
      );
      const businessPlan = PRICING_PLANS.find((p) =>
        p.name.toLowerCase().includes('business'),
      );

      const starterLimitMb = freePlan ? freePlan.storageMb : 1024;
      const proLimitMb = proPlan ? proPlan.storageMb : 500 * 1024;
      const businessLimitMb = businessPlan
        ? businessPlan.storageMb
        : 1024 * 1024;

      let limitMb = starterLimitMb;
      let planName = 'free';

      if (input.planId === 'pro') {
        limitMb = proLimitMb;
        planName = 'pro';
      } else if (input.planId === 'business') {
        limitMb = businessLimitMb;
        planName = 'business';
      }

      const storage = await ctx.db.userStorage.upsert({
        where: { userId: ctx.auth.userId },
        update: {
          totalStorage: limitMb,
          plan: planName,
        },
        create: {
          userId: ctx.auth.userId,
          totalStorage: limitMb,
          usedStorage: 0,
          plan: planName,
        },
      });
      return storage;
    }),

  getIngressUsage: protectedProcedure.query(async ({ ctx }) => {
    const storage = await ctx.db.userStorage.findUnique({
      where: { userId: ctx.auth.userId },
      select: { plan: true },
    });
    return getIngressUsage(ctx.auth.userId, storage?.plan ?? 'free');
  }),

  getR2Config: protectedProcedure.query(async ({ ctx }) => {
    const config = await ctx.db.userR2Config.findUnique({
      where: { userId: ctx.auth.userId },
    });
    if (!config) {
      return {
        configured: false,
        enabled: false,
        endpoint: '',
        bucket: '',
        publicBaseUrl: '',
        maskedAccessKeyId: '',
      };
    }

    let maskedAccessKeyId = '****';
    try {
      const raw = decryptSecret(config.accessKeyId);
      maskedAccessKeyId =
        raw.length > 8 ? `${raw.slice(0, 4)}••••${raw.slice(-4)}` : '••••';
    } catch {
      // ignore
    }

    return {
      configured: true,
      enabled: config.enabled,
      endpoint: config.endpoint,
      bucket: config.bucket,
      publicBaseUrl: config.publicBaseUrl ?? '',
      maskedAccessKeyId,
    };
  }),

  saveR2Config: protectedProcedure
    .input(
      z.object({
        endpoint: z.string().url('Must be a valid R2 S3 endpoint URL'),
        bucket: z.string().min(1, 'Bucket name is required'),
        accessKeyId: z.string().min(1, 'Access Key ID is required'),
        secretAccessKey: z.string().min(1, 'Secret Access Key is required'),
        publicBaseUrl: z
          .string()
          .url('Must be a valid URL')
          .optional()
          .or(z.literal('')),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const normalizedEndpoint = input.endpoint.trim().replace(/\/$/, '');
      const normalizedPublic =
        input.publicBaseUrl?.trim().replace(/\/$/, '') || null;

      try {
        await verifyR2Connection({
          endpoint: normalizedEndpoint,
          bucket: input.bucket.trim(),
          accessKeyId: input.accessKeyId.trim(),
          secretAccessKey: input.secretAccessKey.trim(),
          publicBaseUrl: normalizedPublic,
        });
      } catch (err: any) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `R2 connection check failed: ${err?.message || 'Unable to access bucket'}`,
        });
      }

      const encryptedAccessKey = encryptSecret(input.accessKeyId.trim());
      const encryptedSecretKey = encryptSecret(input.secretAccessKey.trim());

      await ctx.db.userR2Config.upsert({
        where: { userId: ctx.auth.userId },
        update: {
          enabled: true,
          endpoint: normalizedEndpoint,
          bucket: input.bucket.trim(),
          accessKeyId: encryptedAccessKey,
          secretAccessKey: encryptedSecretKey,
          publicBaseUrl: normalizedPublic,
        },
        create: {
          userId: ctx.auth.userId,
          enabled: true,
          endpoint: normalizedEndpoint,
          bucket: input.bucket.trim(),
          accessKeyId: encryptedAccessKey,
          secretAccessKey: encryptedSecretKey,
          publicBaseUrl: normalizedPublic,
        },
      });

      await ctx.db.userStorage.updateMany({
        where: { userId: ctx.auth.userId, plan: 'free' },
        data: { plan: 'self-hosted' },
      });

      return { success: true };
    }),

  toggleR2Config: protectedProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.userR2Config.findUnique({
        where: { userId: ctx.auth.userId },
      });
      if (!existing) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'No custom R2 configuration found.',
        });
      }
      await ctx.db.userR2Config.update({
        where: { userId: ctx.auth.userId },
        data: { enabled: input.enabled },
      });
      await ctx.db.userStorage.updateMany({
        where: {
          userId: ctx.auth.userId,
          plan: input.enabled ? 'free' : 'self-hosted',
        },
        data: { plan: input.enabled ? 'self-hosted' : 'free' },
      });
      return { enabled: input.enabled };
    }),

  deleteR2Config: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db.userR2Config.deleteMany({
      where: { userId: ctx.auth.userId },
    });
    await ctx.db.userStorage.updateMany({
      where: { userId: ctx.auth.userId, plan: 'self-hosted' },
      data: { plan: 'free' },
    });
    return { success: true };
  }),
});
