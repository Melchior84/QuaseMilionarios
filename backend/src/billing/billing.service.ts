import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import {
  AppUser,
  BillingInterval,
  SubscriptionStatus,
  SubscriptionTier,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  GrantSubscriptionDto,
  UpdateBillingConfigDto,
  UpdatePlanDto,
} from './dto/billing.dto';

interface CachedBillingConfig {
  monetizationEnabled: boolean;
  freeTrialDays: number;
  freeModeNotice: string | null;
  fetchedAt: number;
}

const DEFAULT_PLANS = [
  {
    code: 'PARTICIPANT_MONTHLY',
    name: 'Participante Mensal',
    description:
      'Participe de quantos bolões e séries quiser, acompanhe jogos, bilhetes, resultados e carteira.',
    tier: SubscriptionTier.PARTICIPANT,
    interval: BillingInterval.MONTHLY,
    priceCents: 990,
    durationDays: 30,
    sortOrder: 1,
  },
  {
    code: 'PARTICIPANT_ANNUAL',
    name: 'Participante Anual',
    description:
      'Acesso completo de participante por 12 meses com economia de 75% em relação ao plano mensal.',
    tier: SubscriptionTier.PARTICIPANT,
    interval: BillingInterval.ANNUAL,
    priceCents: 2990,
    durationDays: 365,
    sortOrder: 2,
  },
  {
    code: 'ORGANIZER_MONTHLY',
    name: 'Organizador Mensal',
    description:
      'Tudo do Participante + Painel de Organização completo para abrir e gerenciar bolões avulsos e séries.',
    tier: SubscriptionTier.ORGANIZER,
    interval: BillingInterval.MONTHLY,
    priceCents: 1990,
    durationDays: 30,
    sortOrder: 3,
  },
  {
    code: 'ORGANIZER_ANNUAL',
    name: 'Organizador Anual',
    description:
      'Acesso completo de organizador e participante por 12 meses com economia de 58% no valor mensal.',
    tier: SubscriptionTier.ORGANIZER,
    interval: BillingInterval.ANNUAL,
    priceCents: 9990,
    durationDays: 365,
    sortOrder: 4,
  },
];

const CONFIG_CACHE_TTL_MS = 30_000;

@Injectable()
export class BillingService implements OnModuleInit {
  private readonly logger = new Logger(BillingService.name);
  private configCache: CachedBillingConfig | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      await this.ensureDefaultPlans();
    } catch (error) {
      this.logger.warn(
        `Não foi possível inicializar os planos padrão no startup: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private async ensureDefaultPlans() {
    const count = await this.prisma.subscriptionPlan.count();
    if (count > 0) return;

    for (const plan of DEFAULT_PLANS) {
      await this.prisma.subscriptionPlan.upsert({
        where: { code: plan.code },
        update: {},
        create: plan,
      });
    }
    this.logger.log('Planos padrão de assinatura criados com sucesso.');
  }

  invalidateConfigCache() {
    this.configCache = null;
  }

  async getBillingConfig(): Promise<{
    monetizationEnabled: boolean;
    freeTrialDays: number;
    freeModeNotice: string | null;
  }> {
    const now = Date.now();
    if (
      this.configCache &&
      now - this.configCache.fetchedAt < CONFIG_CACHE_TTL_MS
    ) {
      return {
        monetizationEnabled: this.configCache.monetizationEnabled,
        freeTrialDays: this.configCache.freeTrialDays,
        freeModeNotice: this.configCache.freeModeNotice,
      };
    }

    const config = await this.prisma.siteConfig.findUnique({
      where: { id: 'default' },
      select: {
        monetizationEnabled: true,
        freeTrialDays: true,
        freeModeNotice: true,
      },
    });

    const resolved = {
      monetizationEnabled: config?.monetizationEnabled ?? false,
      freeTrialDays: config?.freeTrialDays ?? 0,
      freeModeNotice:
        config?.freeModeNotice ??
        'Fase de Lançamento — Acesso 100% gratuito para participantes e organizadores.',
    };

    this.configCache = { ...resolved, fetchedAt: now };
    return resolved;
  }

  async getPublicPlans() {
    await this.ensureDefaultPlans();
    const [config, plans] = await Promise.all([
      this.getBillingConfig(),
      this.prisma.subscriptionPlan.findMany({
        where: { active: true },
        orderBy: [{ sortOrder: 'asc' }, { priceCents: 'asc' }],
      }),
    ]);

    return {
      ...config,
      plans,
    };
  }

  private async findEffectiveSubscription(userId: string) {
    const now = new Date();
    const subs = await this.prisma.userSubscription.findMany({
      where: {
        userId,
        status: {
          in: [
            SubscriptionStatus.EXEMPT,
            SubscriptionStatus.ACTIVE,
            SubscriptionStatus.TRIAL,
          ],
        },
        OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
      },
      include: { plan: true },
      orderBy: [{ createdAt: 'desc' }],
    });

    if (subs.length === 0) return null;

    // Prioriza ORGANIZER se o usuário tiver mais de uma assinatura vigente
    return (
      subs.find((s) => s.tier === SubscriptionTier.ORGANIZER) ?? subs[0]
    );
  }

  async checkUserAccess(
    user: Pick<AppUser, 'id' | 'role' | 'isAuditor'>,
    requiredTier: SubscriptionTier,
  ): Promise<boolean> {
    const config = await this.getBillingConfig();
    if (!config.monetizationEnabled) {
      return true;
    }

    if (
      user.role === UserRole.ADMIN ||
      user.role === UserRole.AUDITOR ||
      user.isAuditor
    ) {
      return true;
    }

    const activeSub = await this.findEffectiveSubscription(user.id);
    if (!activeSub) {
      return false;
    }

    if (requiredTier === SubscriptionTier.ORGANIZER) {
      return activeSub.tier === SubscriptionTier.ORGANIZER;
    }

    return true;
  }

  async getMyBillingStatus(user: AppUser) {
    await this.ensureDefaultPlans();
    const [config, activeSub, latestSub, invoices, plans] = await Promise.all([
      this.getBillingConfig(),
      this.findEffectiveSubscription(user.id),
      this.prisma.userSubscription.findFirst({
        where: { userId: user.id },
        include: { plan: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.subscriptionInvoice.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.subscriptionPlan.findMany({
        where: { active: true },
        orderBy: [{ sortOrder: 'asc' }, { priceCents: 'asc' }],
      }),
    ]);

    const isPrivileged =
      user.role === UserRole.ADMIN ||
      user.role === UserRole.AUDITOR ||
      user.isAuditor;

    let accessSource:
      | 'FREE_MODE'
      | 'ROLE'
      | 'EXEMPT'
      | 'ACTIVE'
      | 'TRIAL'
      | 'NONE' = 'NONE';
    let hasParticipantAccess = false;
    let hasOrganizerAccess = false;

    if (!config.monetizationEnabled) {
      accessSource = 'FREE_MODE';
      hasParticipantAccess = true;
      hasOrganizerAccess =
        user.role === UserRole.ADMIN || user.role === UserRole.ORGANIZER;
    } else if (isPrivileged) {
      accessSource = 'ROLE';
      hasParticipantAccess = true;
      hasOrganizerAccess = true;
    } else if (activeSub) {
      accessSource =
        activeSub.status === SubscriptionStatus.EXEMPT
          ? 'EXEMPT'
          : activeSub.status === SubscriptionStatus.TRIAL
            ? 'TRIAL'
            : 'ACTIVE';
      hasParticipantAccess = true;
      hasOrganizerAccess = activeSub.tier === SubscriptionTier.ORGANIZER;
    }

    return {
      ...config,
      accessSource,
      hasParticipantAccess,
      hasOrganizerAccess,
      subscription: activeSub ?? latestSub,
      invoices,
      plans,
    };
  }

  async getAdminOverview() {
    await this.ensureDefaultPlans();
    const now = new Date();
    const [config, plans, subscriptions] = await Promise.all([
      this.getBillingConfig(),
      this.prisma.subscriptionPlan.findMany({
        orderBy: [{ sortOrder: 'asc' }, { priceCents: 'asc' }],
      }),
      this.prisma.userSubscription.findMany({
        include: {
          plan: true,
          user: {
            select: {
              id: true,
              name: true,
              displayName: true,
              email: true,
              role: true,
            },
          },
        },
        orderBy: [{ updatedAt: 'desc' }],
        take: 100,
      }),
    ]);

    const isStillValid = (s: { currentPeriodEnd: Date | null }) =>
      !s.currentPeriodEnd || s.currentPeriodEnd > now;

    const activeSubs = subscriptions.filter(
      (s) => s.status === SubscriptionStatus.ACTIVE && isStillValid(s),
    );
    const exemptSubs = subscriptions.filter(
      (s) => s.status === SubscriptionStatus.EXEMPT && isStillValid(s),
    );
    const trialSubs = subscriptions.filter(
      (s) => s.status === SubscriptionStatus.TRIAL && isStillValid(s),
    );

    const estimatedMrrCents = activeSubs.reduce((sum, s) => {
      if (!s.plan) return sum;
      if (s.plan.interval === BillingInterval.ANNUAL) {
        return sum + Math.round(s.plan.priceCents / 12);
      }
      return sum + s.plan.priceCents;
    }, 0);

    return {
      config,
      plans,
      stats: {
        activeCount: activeSubs.length,
        exemptCount: exemptSubs.length,
        trialCount: trialSubs.length,
        totalRecords: subscriptions.length,
        estimatedMrrCents,
      },
      subscriptions,
    };
  }

  async updateConfig(dto: UpdateBillingConfigDto) {
    const updated = await this.prisma.siteConfig.upsert({
      where: { id: 'default' },
      update: {
        ...(dto.monetizationEnabled !== undefined
          ? { monetizationEnabled: dto.monetizationEnabled }
          : {}),
        ...(dto.freeTrialDays !== undefined
          ? { freeTrialDays: dto.freeTrialDays }
          : {}),
        ...(dto.freeModeNotice !== undefined
          ? {
              freeModeNotice: dto.freeModeNotice?.trim() || null,
            }
          : {}),
      },
      create: {
        id: 'default',
        homePageVariant: 'CLASSIC',
        monetizationEnabled: dto.monetizationEnabled ?? false,
        freeTrialDays: dto.freeTrialDays ?? 0,
        freeModeNotice: dto.freeModeNotice?.trim() || null,
      },
    });

    this.invalidateConfigCache();
    return {
      monetizationEnabled: updated.monetizationEnabled,
      freeTrialDays: updated.freeTrialDays,
      freeModeNotice: updated.freeModeNotice,
    };
  }

  async updatePlan(id: string, dto: UpdatePlanDto) {
    const existing = await this.prisma.subscriptionPlan.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Plano de assinatura não encontrado.');
    }

    return this.prisma.subscriptionPlan.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.priceCents !== undefined ? { priceCents: dto.priceCents } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
      },
    });
  }

  async grantUserSubscription(
    userId: string,
    dto: GrantSubscriptionDto,
    admin: AppUser,
  ) {
    const targetUser = await this.prisma.appUser.findUnique({
      where: { id: userId },
    });
    if (!targetUser || targetUser.deletedAt) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    let planId: string | null = dto.planId || null;
    if (planId) {
      const plan = await this.prisma.subscriptionPlan.findUnique({
        where: { id: planId },
      });
      if (!plan) {
        throw new BadRequestException('Plano informado não existe.');
      }
    }

    const periodEnd = dto.currentPeriodEnd
      ? new Date(dto.currentPeriodEnd)
      : null;

    if (periodEnd && Number.isNaN(periodEnd.getTime())) {
      throw new BadRequestException('Data de validade inválida.');
    }

    // Desativa assinaturas anteriores ativas/exempt/trial do usuário para manter uma fonte única
    await this.prisma.userSubscription.updateMany({
      where: {
        userId,
        status: {
          in: [
            SubscriptionStatus.ACTIVE,
            SubscriptionStatus.EXEMPT,
            SubscriptionStatus.TRIAL,
          ],
        },
      },
      data: { status: SubscriptionStatus.EXPIRED },
    });

    const created = await this.prisma.userSubscription.create({
      data: {
        userId,
        planId,
        tier: dto.tier,
        status: dto.status,
        currentPeriodStart: new Date(),
        currentPeriodEnd: periodEnd,
        provider: 'MANUAL',
        exemptReason: dto.exemptReason?.trim() || null,
        grantedById: admin.id,
      },
      include: {
        plan: true,
        user: {
          select: {
            id: true,
            name: true,
            displayName: true,
            email: true,
            role: true,
          },
        },
      },
    });

    // Auto-upgrade: plano Organizador ativo/cortesia/trial promove USER -> ORGANIZER automaticamente
    const isGrantingAccess =
      dto.status === SubscriptionStatus.ACTIVE ||
      dto.status === SubscriptionStatus.EXEMPT ||
      dto.status === SubscriptionStatus.TRIAL;

    if (
      isGrantingAccess &&
      dto.tier === SubscriptionTier.ORGANIZER &&
      targetUser.role === UserRole.USER
    ) {
      await this.prisma.appUser.update({
        where: { id: targetUser.id },
        data: { role: UserRole.ORGANIZER },
      });
    }

    return created;
  }

  async revokeUserSubscription(subscriptionId: string) {
    const sub = await this.prisma.userSubscription.findUnique({
      where: { id: subscriptionId },
    });
    if (!sub) {
      throw new NotFoundException('Assinatura não encontrada.');
    }

    return this.prisma.userSubscription.update({
      where: { id: subscriptionId },
      data: {
        status: SubscriptionStatus.CANCELLED,
        currentPeriodEnd: new Date(),
      },
    });
  }
}
