import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  AppUser,
  AuditAction,
  DrawPrizeDestination,
  PaymentStatus,
  PoolDrawStatus,
  PoolStatus,
  UserRole,
  WithdrawalStatus,
} from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import { getUploadsRoot } from '../common/multer.config';
import { DrawResultsService } from '../draw-results/draw-results.service';
import { calculateCombinations } from '../lottery-types/lottery-types.service';
import { EmailAttachment, MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminRewindPoolStatusDto } from './dto/admin-rewind-pool-status.dto';
import { CreatePoolGameDto } from './dto/create-pool-game.dto';
import { CreatePoolDto } from './dto/create-pool.dto';
import {
  CopyDrawGamesDto,
  CreatePoolDrawDto,
  UpdatePoolDrawDto,
} from './dto/manage-pool-draw.dto';
import { RecordResultDto } from './dto/record-result.dto';
import { UpdatePoolDto } from './dto/update-pool.dto';
import {
  HOME_PAGE_VARIANTS,
  HomePageVariant,
} from './dto/update-site-config.dto';

export const PAYMENT_CONFIRMATION_GRACE_MS = 60 * 60 * 1000; // 1 hora após o fechamento

export type EffectivePoolStatus =
  | 'OPEN'
  | 'VALIDATING_PARTICIPANTS'
  | 'AWAITING_DRAW'
  | 'AWAITING_RESULT'
  | 'FINISHED'
  | 'CANCELLED';

export function getPaymentConfirmationDeadline(joinDeadlineAt: Date): Date {
  return new Date(joinDeadlineAt.getTime() + PAYMENT_CONFIRMATION_GRACE_MS);
}

export function computeEffectiveDrawStatus(
  draw: {
    status: PoolDrawStatus;
    drawAt?: Date | null;
    drawnNumbers?: string | null;
    resultRecordedAt?: Date | null;
  },
  now: Date = new Date(),
): PoolDrawStatus {
  if (
    draw.status === PoolDrawStatus.FINISHED ||
    Boolean(draw.drawnNumbers?.trim()) ||
    Boolean(draw.resultRecordedAt)
  ) {
    return PoolDrawStatus.FINISHED;
  }
  if (draw.drawAt && now >= draw.drawAt) {
    return PoolDrawStatus.AWAITING_RESULT;
  }
  return PoolDrawStatus.SCHEDULED;
}

export function computeEffectivePoolStatus(
  pool: {
    status: PoolStatus;
    joinDeadlineAt: Date;
    drawAt: Date;
    drawnNumbers?: string | null;
    participantsValidatedAt?: Date | null;
    plannedDrawsCount?: number | null;
    draws?: Array<{ status: PoolDrawStatus; drawAt?: Date | null }>;
  },
  now: Date = new Date(),
): EffectivePoolStatus {
  if (pool.status === PoolStatus.CANCELLED) {
    return 'CANCELLED';
  }
  const isMultiDraw =
    (pool.plannedDrawsCount ?? 1) > 1 &&
    Array.isArray(pool.draws) &&
    pool.draws.length > 0;

  if (isMultiDraw) {
    const allFinished = pool.draws!.every(
      (d) => d.status === PoolDrawStatus.FINISHED,
    );
    if (allFinished) {
      return 'FINISHED';
    }
    const hasCompletedDraw = pool.draws!.some(
      (d) => d.status === PoolDrawStatus.FINISHED,
    );
    if (
      !hasCompletedDraw &&
      now <= pool.joinDeadlineAt &&
      pool.status === PoolStatus.OPEN
    ) {
      return 'OPEN';
    }
    const validationDeadline = getPaymentConfirmationDeadline(
      pool.joinDeadlineAt,
    );
    if (
      !hasCompletedDraw &&
      !pool.participantsValidatedAt &&
      now <= validationDeadline
    ) {
      return 'VALIDATING_PARTICIPANTS';
    }
    const nextPendingDraw = pool.draws!.find(
      (d) => d.status !== PoolDrawStatus.FINISHED,
    );
    if (
      nextPendingDraw &&
      (nextPendingDraw.status === PoolDrawStatus.AWAITING_RESULT ||
        (nextPendingDraw.drawAt && now > nextPendingDraw.drawAt))
    ) {
      return 'AWAITING_RESULT';
    }
    return 'AWAITING_DRAW';
  }

  if (pool.status === PoolStatus.FINISHED || Boolean(pool.drawnNumbers?.trim())) {
    return 'FINISHED';
  }
  if (now > pool.drawAt) {
    return 'AWAITING_RESULT';
  }
  if (pool.participantsValidatedAt) {
    return 'AWAITING_DRAW';
  }
  const validationDeadline = getPaymentConfirmationDeadline(pool.joinDeadlineAt);
  if (now > validationDeadline) {
    return 'AWAITING_DRAW';
  }
  if (now > pool.joinDeadlineAt || pool.status === PoolStatus.CLOSED) {
    return 'VALIDATING_PARTICIPANTS';
  }
  return 'OPEN';
}

export function parseNormalizedNumbers(raw?: string | null): string[] {
  if (!raw?.trim()) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const token of raw.split(/[\s,;|-]+/)) {
    const t = token.trim();
    if (!t) continue;
    const normalized = t.length === 1 && /^\d$/.test(t) ? `0${t}` : t;
    if (!seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }
  return result.sort((a, b) => {
    const numA = Number(a);
    const numB = Number(b);
    if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
      return numA - numB;
    }
    return a.localeCompare(b, 'pt-BR', { numeric: true });
  });
}

@Injectable()
export class PoolsService {
  private readonly logger = new Logger(PoolsService.name);
  private lotteryNewsCache: {
    fetchedAt: number;
    items: Array<{
      title: string;
      link: string;
      source: string;
      publishedAt: string | null;
    }>;
  } | null = null;

  constructor(
    private prisma: PrismaService,
    private mailService: MailService,
    private drawResultsService: DrawResultsService,
  ) {}

  private isPoolManager(pool: { createdById: string }, user: AppUser): boolean {
    return (
      user.role === UserRole.ADMIN ||
      (user.role === UserRole.ORGANIZER && pool.createdById === user.id)
    );
  }

  private async ensureCanManagePool(poolId: string, actor?: AppUser) {
    if (!actor || actor.role === UserRole.ADMIN) return;
    const pool = await this.prisma.pool.findUnique({
      where: { id: poolId },
      select: { id: true, createdById: true },
    });
    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }
    if (pool.createdById !== actor.id) {
      throw new ForbiddenException(
        'Apenas o organizador deste bolão ou um administrador pode realizar esta ação.',
      );
    }
  }

  /**
   * Expira automaticamente participações PENDING cuja janela de 1h após o fechamento já passou.
   */
  async expireOverduePendingParticipations(poolId?: string) {
    const cutoff = new Date(Date.now() - PAYMENT_CONFIRMATION_GRACE_MS);
    await this.prisma.poolParticipation.updateMany({
      where: {
        paymentStatus: PaymentStatus.PENDING,
        ...(poolId ? { poolId } : {}),
        pool: {
          joinDeadlineAt: { lt: cutoff },
        },
      },
      data: {
        paymentStatus: PaymentStatus.EXPIRED,
      },
    });
  }

  private validateDeadlines(drawAt: Date, joinDeadlineAt: Date) {
    if (joinDeadlineAt.getTime() > drawAt.getTime()) {
      throw new BadRequestException(
        'A data/hora limite para ingresso não pode ser posterior à data/hora do sorteio.',
      );
    }
  }

  private normalizeServiceFee(hasServiceFee: boolean, serviceFee?: number): number {
    if (!hasServiceFee) return 0;
    const value = Number(serviceFee ?? 0);
    if (!Number.isFinite(value) || value <= 0) {
      throw new BadRequestException(
        'Informe um valor de rateio de custos maior que zero.',
      );
    }
    return Number(value.toFixed(2));
  }

  async getPublicOverview() {
    await this.expireOverduePendingParticipations();

    const pools = await this.prisma.pool.findMany({
      orderBy: [{ status: 'asc' }, { drawAt: 'asc' }],
      select: {
        id: true,
        name: true,
        lotteryType: true,
        drawReference: true,
        drawAt: true,
        plannedDrawsCount: true,
        joinDeadlineAt: true,
        allowMultipleQuotas: true,
        prizeAmount: true,
        quotaPrice: true,
        hasServiceFee: true,
        serviceFee: true,
        drawnNumbers: true,
        participantsValidatedAt: true,
        status: true,
        draws: {
          orderBy: { sequence: 'asc' },
          select: {
            id: true,
            sequence: true,
            drawReference: true,
            drawAt: true,
            estimatedPrize: true,
            status: true,
            drawnNumbers: true,
            resultRecordedAt: true,
          },
        },
        participations: {
          where: { paymentStatus: PaymentStatus.CONFIRMED },
          select: {
            userId: true,
            quotas: true,
          },
        },
      },
    });

    const now = new Date();
    const allConfirmedUserIds = new Set<string>();
    let totalConfirmedQuotas = 0;
    let activePoolsCount = 0;
    let openPoolsCount = 0;
    let totalPrizeInPlay = 0;

    const mapped = pools.map((pool) => {
      const normalizedDraws = pool.draws.map((d) => ({
        ...d,
        status: computeEffectiveDrawStatus(d, now),
      }));
      const effectiveStatus = computeEffectivePoolStatus(
        { ...pool, draws: normalizedDraws },
        now,
      );
      const isActive =
        effectiveStatus === 'OPEN' ||
        effectiveStatus === 'VALIDATING_PARTICIPANTS' ||
        effectiveStatus === 'AWAITING_DRAW' ||
        effectiveStatus === 'AWAITING_RESULT';

      const poolUserIds = new Set<string>();
      let confirmedQuotas = 0;
      for (const p of pool.participations) {
        poolUserIds.add(p.userId);
        allConfirmedUserIds.add(p.userId);
        confirmedQuotas += p.quotas;
      }
      totalConfirmedQuotas += confirmedQuotas;

      const activeDraw =
        normalizedDraws.length > 0
          ? normalizedDraws.find((d) => d.status !== PoolDrawStatus.FINISHED) ||
            normalizedDraws[normalizedDraws.length - 1]
          : null;
      const prizeAmount = activeDraw
        ? Number(activeDraw.estimatedPrize || pool.prizeAmount || 0)
        : Number(pool.prizeAmount);
      if (isActive) {
        activePoolsCount += 1;
        totalPrizeInPlay += prizeAmount;
      }
      if (effectiveStatus === 'OPEN') {
        openPoolsCount += 1;
      }

      const quotaPrice = Number(pool.quotaPrice);
      const serviceFee = pool.hasServiceFee ? Number(pool.serviceFee) : 0;
      const effectiveQuotaPrice = Number((quotaPrice + serviceFee).toFixed(2));

      const completedDrawsCount = normalizedDraws.filter(
        (d) => d.status === PoolDrawStatus.FINISHED,
      ).length;

      return {
        id: pool.id,
        name: pool.name,
        lotteryType: pool.lotteryType,
        drawReference: activeDraw
          ? activeDraw.drawReference
          : pool.drawReference,
        drawAt: (activeDraw?.drawAt || pool.drawAt).toISOString(),
        joinDeadlineAt: pool.joinDeadlineAt.toISOString(),
        allowMultipleQuotas: pool.allowMultipleQuotas,
        plannedDrawsCount: Math.max(
          pool.plannedDrawsCount || 1,
          normalizedDraws.length,
        ),
        completedDrawsCount,
        activeDrawSequence: activeDraw ? activeDraw.sequence : null,
        prizeAmount,
        effectiveQuotaPrice,
        effectiveStatus,
        isActive,
        confirmedParticipantsCount: poolUserIds.size,
        confirmedQuotas,
      };
    });

    const featuredPools = mapped
      .filter((p) => p.isActive)
      .slice(0, 4)
      .map(({ isActive: _ignored, ...rest }) => rest);

    const siteConfig = await this.getSiteConfig();

    return {
      homePageVariant: siteConfig.homePageVariant,
      stats: {
        activePoolsCount,
        openPoolsCount,
        totalPoolsCount: pools.length,
        totalConfirmedQuotas,
        totalParticipantsCount: allConfirmedUserIds.size,
        totalPrizeInPlay: Number(totalPrizeInPlay.toFixed(2)),
      },
      featuredPools,
    };
  }

  private normalizeHomePageVariant(raw?: string | null): HomePageVariant {
    if (raw && (HOME_PAGE_VARIANTS as readonly string[]).includes(raw)) {
      return raw as HomePageVariant;
    }
    return 'CLASSIC';
  }

  async getSiteConfig(): Promise<{ homePageVariant: HomePageVariant }> {
    const config = await this.prisma.siteConfig
      .findUnique({ where: { id: 'default' } })
      .catch(() => null);
    return {
      homePageVariant: this.normalizeHomePageVariant(config?.homePageVariant),
    };
  }

  async updateSiteConfig(
    homePageVariant: HomePageVariant,
  ): Promise<{ homePageVariant: HomePageVariant }> {
    const existing = await this.prisma.siteConfig.findUnique({
      where: { id: 'default' },
    });

    const saved = existing
      ? await this.prisma.siteConfig.update({
          where: { id: 'default' },
          data: { homePageVariant },
        })
      : await this.prisma.siteConfig.create({
          data: { id: 'default', homePageVariant },
        });

    return {
      homePageVariant: this.normalizeHomePageVariant(saved.homePageVariant),
    };
  }

  private decodeXmlEntities(text: string): string {
    return text
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)))
      .trim();
  }

  async getLotteryNews(limit = 3) {
    const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutos
    const now = Date.now();

    if (
      this.lotteryNewsCache &&
      now - this.lotteryNewsCache.fetchedAt < CACHE_TTL_MS &&
      this.lotteryNewsCache.items.length > 0
    ) {
      return {
        items: this.lotteryNewsCache.items.slice(0, limit),
        cachedAt: new Date(this.lotteryNewsCache.fetchedAt).toISOString(),
      };
    }

    const rssUrl =
      'https://news.google.com/rss/search?q=%22Mega-Sena%22+OR+%22Mega+da+Virada%22+OR+%22Loterias+Caixa%22&hl=pt-BR&gl=BR&ceid=BR:pt-419';

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);
      const response = await fetch(rssUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'QuaseMilionariosBot/1.0 (+https://quasemilionarios.com.br)',
          Accept: 'application/rss+xml, application/xml, text/xml',
        },
      });
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const xml = await response.text();
      const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
      const parsed: Array<{
        title: string;
        link: string;
        source: string;
        publishedAt: string | null;
      }> = [];
      const seenTitles = new Set<string>();

      let match: RegExpExecArray | null;
      while ((match = itemRegex.exec(xml)) !== null) {
        const block = match[1];
        const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '';
        const rawLink = block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '';
        const rawPubDate =
          block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '';
        const rawSource =
          block.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] || '';

        let title = this.decodeXmlEntities(rawTitle);
        const link = this.decodeXmlEntities(rawLink);
        let source = this.decodeXmlEntities(rawSource);

        // Google News costuma concatenar " - Nome do Portal" no final do título
        if (source && title.endsWith(` - ${source}`)) {
          title = title.slice(0, -(source.length + 3)).trim();
        } else if (!source && title.includes(' - ')) {
          const idx = title.lastIndexOf(' - ');
          source = title.slice(idx + 3).trim();
          title = title.slice(0, idx).trim();
        }

        if (!title || !link || !/^https?:\/\//i.test(link)) continue;
        const normKey = title.toLowerCase();
        if (seenTitles.has(normKey)) continue;
        seenTitles.add(normKey);

        const parsedDate = rawPubDate ? new Date(rawPubDate.trim()) : null;
        const publishedAt =
          parsedDate && !Number.isNaN(parsedDate.getTime())
            ? parsedDate.toISOString()
            : null;

        parsed.push({
          title,
          link,
          source: source || 'Google Notícias',
          publishedAt,
        });
      }

      // Ordena das mais recentes para as mais antigas
      parsed.sort((a, b) => {
        const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
        const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
        return tb - ta;
      });

      const topItems = parsed.slice(0, 6);
      if (topItems.length > 0) {
        this.lotteryNewsCache = { fetchedAt: now, items: topItems };
      }

      return {
        items: (this.lotteryNewsCache?.items || []).slice(0, limit),
        cachedAt: this.lotteryNewsCache
          ? new Date(this.lotteryNewsCache.fetchedAt).toISOString()
          : null,
      };
    } catch (err) {
      this.logger.warn(
        `Falha ao consultar notícias de loterias (RSS): ${err instanceof Error ? err.message : String(err)}`,
      );
      return {
        items: (this.lotteryNewsCache?.items || []).slice(0, limit),
        cachedAt: this.lotteryNewsCache
          ? new Date(this.lotteryNewsCache.fetchedAt).toISOString()
          : null,
      };
    }
  }

  async findAll(currentUser: AppUser, status?: PoolStatus, mineOnly = false) {
    await this.expireOverduePendingParticipations();

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (mineOnly) where.createdById = currentUser.id;

    const pools = await this.prisma.pool.findMany({
      where: Object.keys(where).length > 0 ? where : undefined,
      orderBy: [{ status: 'asc' }, { drawAt: 'asc' }],
      include: {
        group: {
          select: { id: true, name: true },
        },
        allowedGroups: {
          select: {
            group: { select: { id: true, name: true } },
          },
        },
        createdBy: {
          select: { id: true, name: true, displayName: true, email: true },
        },
        participations: {
          select: {
            id: true,
            userId: true,
            quotas: true,
            totalAmount: true,
            paymentStatus: true,
          },
        },
        draws: {
          orderBy: { sequence: 'asc' },
          select: {
            id: true,
            sequence: true,
            drawReference: true,
            drawAt: true,
            estimatedPrize: true,
            status: true,
            drawnNumbers: true,
            resultRecordedAt: true,
            wonPrizeAmount: true,
            prizeDestination: true,
          },
        },
        _count: {
          select: {
            games: true,
            tickets: true,
          },
        },
      },
    });

    const canSeeAllGroups =
      currentUser.role === UserRole.ADMIN ||
      currentUser.role === UserRole.AUDITOR ||
      currentUser.isAuditor;

    let userGroupIds = new Set<string>();
    if (!canSeeAllGroups && !mineOnly) {
      const memberships = await this.prisma.userGroup.findMany({
        where: { userId: currentUser.id },
        select: { groupId: true },
      });
      userGroupIds = new Set(memberships.map((m) => m.groupId));
    }

    const visiblePools =
      canSeeAllGroups || mineOnly
        ? pools
        : pools.filter((pool) => {
            const allowedIds =
              pool.allowedGroups.length > 0
                ? pool.allowedGroups.map((g) => g.group.id)
                : pool.groupId
                  ? [pool.groupId]
                  : [];
            return (
              allowedIds.length === 0 ||
              allowedIds.some((gid) => userGroupIds.has(gid)) ||
              pool.createdById === currentUser.id ||
              pool.participations.some((p) => p.userId === currentUser.id)
            );
          });

    const now = new Date();

    return visiblePools.map((pool) => {
      const confirmed = pool.participations.filter(
        (p) => p.paymentStatus === PaymentStatus.CONFIRMED,
      );
      const pendingCount = pool.participations.filter(
        (p) => p.paymentStatus === PaymentStatus.PENDING,
      ).length;
      const confirmedUserIds = new Set(confirmed.map((p) => p.userId));
      const confirmedQuotas = confirmed.reduce((sum, p) => sum + p.quotas, 0);
      const totalRaised = confirmed.reduce(
        (sum, p) => sum + Number(p.totalAmount),
        0,
      );
      const myParticipations = pool.participations.filter(
        (p) => p.userId === currentUser.id,
      );
      const paymentConfirmationDeadlineAt = getPaymentConfirmationDeadline(
        pool.joinDeadlineAt,
      );
      const effectiveStatus = computeEffectivePoolStatus(pool, now);
      const isJoinOpen = effectiveStatus === 'OPEN';

      const {
        participations: _ignored,
        draws: poolDraws,
        allowedGroups,
        group: _poolGroup,
        groupId: _poolGroupId,
        ...rest
      } = pool;
      const normalizedPoolDraws = poolDraws.map((d) => ({
        ...d,
        status: computeEffectiveDrawStatus(d, now),
      }));
      const completedDrawsCount = normalizedPoolDraws.filter(
        (d) => d.status === PoolDrawStatus.FINISHED,
      ).length;
      const activeDrawRaw =
        normalizedPoolDraws.find((d) => d.status !== PoolDrawStatus.FINISHED) ||
        normalizedPoolDraws[normalizedPoolDraws.length - 1] ||
        null;
      const activeDraw = activeDrawRaw
        ? {
            id: activeDrawRaw.id,
            sequence: activeDrawRaw.sequence,
            drawReference: activeDrawRaw.drawReference,
            drawAt: activeDrawRaw.drawAt
              ? activeDrawRaw.drawAt.toISOString()
              : null,
            estimatedPrize:
              activeDrawRaw.estimatedPrize !== null &&
              activeDrawRaw.estimatedPrize !== undefined
                ? Number(activeDrawRaw.estimatedPrize)
                : null,
            status: activeDrawRaw.status,
          }
        : null;
      const reinvestedPrizeTotal = Number(
        poolDraws
          .filter((d) => d.prizeDestination === DrawPrizeDestination.REINVEST)
          .reduce((sum, d) => sum + Number(d.wonPrizeAmount || 0), 0)
          .toFixed(2),
      );
      const groupsList =
        allowedGroups.length > 0
          ? allowedGroups.map((ag) => ag.group)
          : pool.group
            ? [pool.group]
            : [];
      const quotaPrice = Number(pool.quotaPrice);
      const serviceFee = pool.hasServiceFee ? Number(pool.serviceFee) : 0;
      const effectiveQuotaPrice = Number((quotaPrice + serviceFee).toFixed(2));
      const isManager = this.isPoolManager(pool, currentUser);
      const canSeeFeeDetails =
        isManager || (pool.hasServiceFee && pool.showServiceFeeToParticipants);

      const totalQuotasAmount = Number((confirmedQuotas * quotaPrice).toFixed(2));
      const totalServiceFee = Number((confirmedQuotas * serviceFee).toFixed(2));

      return {
        ...rest,
        ...(isManager || canSeeAllGroups
          ? {
              groupId: _poolGroupId,
              group: _poolGroup,
              groups: groupsList,
            }
          : {}),
        effectiveStatus,
        plannedDrawsCount: Math.max(pool.plannedDrawsCount || 1, poolDraws.length),
        completedDrawsCount,
        reinvestedPrizeTotal,
        activeDraw,
        prizeAmount: Number(pool.prizeAmount),
        wonPrizeAmount:
          pool.wonPrizeAmount !== null && pool.wonPrizeAmount !== undefined
            ? Number(pool.wonPrizeAmount)
            : null,
        quotaPrice: canSeeFeeDetails ? quotaPrice : effectiveQuotaPrice,
        hasServiceFee: canSeeFeeDetails ? pool.hasServiceFee : false,
        serviceFee: canSeeFeeDetails ? serviceFee : 0,
        showServiceFeeToParticipants: pool.hasServiceFee
          ? pool.showServiceFeeToParticipants
          : false,
        effectiveQuotaPrice,
        paymentConfirmationDeadlineAt:
          paymentConfirmationDeadlineAt.toISOString(),
        isJoinOpen,
        stats: {
          confirmedParticipantsCount: confirmedUserIds.size,
          confirmedEntriesCount: confirmed.length,
          confirmedQuotas,
          totalRaised,
          totalQuotasAmount,
          totalServiceFee: isManager ? totalServiceFee : undefined,
          pendingPaymentsCount: isManager ? pendingCount : undefined,
          gamesCount: pool._count.games,
          ticketsCount: pool._count.tickets,
        },
        myParticipations: myParticipations.map((p) => ({
          ...p,
          totalAmount: Number(p.totalAmount),
        })),
      };
    });
  }

  async findOne(id: string, currentUser: AppUser) {
    await this.expireOverduePendingParticipations(id);

    const pool = await this.prisma.pool.findUnique({
      where: { id },
      include: {
        group: {
          select: { id: true, name: true },
        },
        allowedGroups: {
          select: {
            group: { select: { id: true, name: true } },
          },
        },
        createdBy: {
          select: { id: true, name: true, displayName: true, email: true },
        },
        draws: { orderBy: { sequence: 'asc' } },
        games: { orderBy: { createdAt: 'asc' } },
        tickets: { orderBy: { createdAt: 'desc' } },
        participations: {
          orderBy: { createdAt: 'desc' },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                displayName: true,
                email: true,
                whatsappPhone: true,
                pixKey: true,
              },
            },
            confirmedBy: { select: { id: true, name: true, displayName: true } },
            prizeCreditUsages: {
              include: {
                sourcePool: {
                  select: {
                    id: true,
                    name: true,
                    lotteryType: true,
                    drawReference: true,
                    createdById: true,
                    createdBy: {
                      select: {
                        id: true,
                        name: true,
                        displayName: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    // Isolamento de visibilidade por grupo/setor
    const poolGroupsList =
      pool.allowedGroups.length > 0
        ? pool.allowedGroups.map((ag) => ag.group)
        : pool.group
          ? [pool.group]
          : [];
    const poolAllowedGroupIds = poolGroupsList.map((g) => g.id);

    const canSeeAllGroups =
      currentUser.role === UserRole.ADMIN ||
      currentUser.role === UserRole.AUDITOR ||
      currentUser.isAuditor ||
      pool.createdById === currentUser.id;

    if (!canSeeAllGroups && poolAllowedGroupIds.length > 0) {
      const hasParticipation = pool.participations.some(
        (p) => p.userId === currentUser.id,
      );
      if (!hasParticipation) {
        const membership = await this.prisma.userGroup.findFirst({
          where: {
            userId: currentUser.id,
            groupId: { in: poolAllowedGroupIds },
          },
          select: { id: true },
        });
        if (!membership) {
          throw new ForbiddenException(
            'Este bolão é restrito a outro grupo de participantes.',
          );
        }
      }
    }

    // Consome automaticamente da Central de Resultados caso exista resultado para este sorteio
    const isMultiDrawPool =
      (pool.plannedDrawsCount ?? 1) > 1 || pool.draws.length > 0;

    if (isMultiDrawPool && pool.status !== PoolStatus.CANCELLED) {
      for (const d of pool.draws) {
        const match = await this.drawResultsService.findMatchingForPool(
          pool.lotteryType,
          d.drawReference,
        );
        if (match && d.drawnNumbers !== match.drawnNumbers) {
          const syncedAt = d.resultRecordedAt || match.updatedAt;
          await this.prisma.poolDraw.update({
            where: { id: d.id },
            data: {
              drawnNumbers: match.drawnNumbers,
              resultRecordedAt: syncedAt,
              status: PoolDrawStatus.FINISHED,
              ...(!d.resultNotes?.trim() && match.notes?.trim()
                ? { resultNotes: match.notes.trim() }
                : {}),
            },
          });
          d.drawnNumbers = match.drawnNumbers;
          d.resultRecordedAt = syncedAt;
          d.status = PoolDrawStatus.FINISHED;
          if (!d.resultNotes?.trim() && match.notes?.trim()) {
            d.resultNotes = match.notes.trim();
          }
        }
      }
      const allDrawsFinished =
        pool.draws.length > 0 &&
        pool.draws.every((d) => d.status === PoolDrawStatus.FINISHED);
      if (allDrawsFinished && pool.status !== PoolStatus.FINISHED) {
        await this.prisma.pool.update({
          where: { id: pool.id },
          data: { status: PoolStatus.FINISHED },
        });
        pool.status = PoolStatus.FINISHED;
      } else if (!allDrawsFinished && pool.status === PoolStatus.FINISHED) {
        await this.prisma.pool.update({
          where: { id: pool.id },
          data: { status: PoolStatus.CLOSED },
        });
        pool.status = PoolStatus.CLOSED;
      }
    } else {
      const centralResult =
        pool.status !== PoolStatus.CANCELLED
          ? await this.drawResultsService.findMatchingForPool(
              pool.lotteryType,
              pool.drawReference,
            )
          : null;

      if (centralResult && pool.drawnNumbers !== centralResult.drawnNumbers) {
        const syncedAt = pool.resultRecordedAt || centralResult.updatedAt;
        await this.prisma.pool.update({
          where: { id: pool.id },
          data: {
            drawnNumbers: centralResult.drawnNumbers,
            resultRecordedAt: syncedAt,
            status: PoolStatus.FINISHED,
            ...(!pool.resultNotes?.trim() && centralResult.notes?.trim()
              ? { resultNotes: centralResult.notes.trim() }
              : {}),
          },
        });
        pool.drawnNumbers = centralResult.drawnNumbers;
        pool.resultRecordedAt = syncedAt;
        pool.status = PoolStatus.FINISHED;
        if (!pool.resultNotes?.trim() && centralResult.notes?.trim()) {
          pool.resultNotes = centralResult.notes.trim();
        }
      }
    }

    const nowForRegret = new Date();
    const REGRET_WINDOW_MS = 72 * 60 * 60 * 1000;
    const REGRET_CLOSING_BUFFER_MS = 24 * 60 * 60 * 1000;
    const poolRegretClosingCutoff = new Date(
      pool.joinDeadlineAt.getTime() - REGRET_CLOSING_BUFFER_MS,
    );

    const mappedParticipations = pool.participations.map((p) => {
      const totalAmount = Number(p.totalAmount);
      const prizeCreditUsed = Number(p.prizeCreditUsed || 0);
      const regretWindowEnd = new Date(
        p.createdAt.getTime() + REGRET_WINDOW_MS,
      );
      const effectiveRegretDeadline =
        regretWindowEnd < poolRegretClosingCutoff
          ? regretWindowEnd
          : poolRegretClosingCutoff;
      const canWithdrawByRegret =
        p.userId === currentUser.id &&
        p.paymentStatus === PaymentStatus.CONFIRMED &&
        pool.status === PoolStatus.OPEN &&
        nowForRegret <= regretWindowEnd &&
        nowForRegret < poolRegretClosingCutoff;

      return {
        ...p,
        totalAmount,
        prizeCreditUsed,
        refundCreditAmount: Number(p.refundCreditAmount || 0),
        refundedAt: p.refundedAt ? p.refundedAt.toISOString() : null,
        refundCreditPaidAt: p.refundCreditPaidAt
          ? p.refundCreditPaidAt.toISOString()
          : null,
        canWithdrawByRegret,
        regretDeadlineAt:
          p.paymentStatus === PaymentStatus.CONFIRMED &&
          pool.status === PoolStatus.OPEN
            ? effectiveRegretDeadline.toISOString()
            : null,
        pixAmountDue: Math.max(
          0,
          Number((totalAmount - prizeCreditUsed).toFixed(2)),
        ),
        prizeCreditUsages: p.prizeCreditUsages.map((u) => ({
          id: u.id,
          sourcePoolId: u.sourcePoolId,
          amount: Number(u.amount),
          isCrossOrganizer: u.sourcePool.createdById !== pool.createdById,
          settledAt: u.settledAt ? u.settledAt.toISOString() : null,
          sourcePool: {
            id: u.sourcePool.id,
            name: u.sourcePool.name,
            lotteryType: u.sourcePool.lotteryType,
            drawReference: u.sourcePool.drawReference,
            createdBy: u.sourcePool.createdBy,
          },
        })),
      };
    });

    const confirmedParticipants = mappedParticipations
      .filter((p) => p.paymentStatus === PaymentStatus.CONFIRMED)
      .map((p) => ({
        ...p,
        user: p.user
          ? {
              id: p.user.id,
              name: p.user.name,
              displayName: p.user.displayName,
            }
          : undefined,
      }))
      .sort((a, b) => {
        const nameA = (a.user?.displayName || a.user?.name || '').trim();
        const nameB = (b.user?.displayName || b.user?.name || '').trim();
        return nameA.localeCompare(nameB, 'pt-BR', { sensitivity: 'base' });
      });
    const myParticipations = mappedParticipations.filter(
      (p) => p.userId === currentUser.id,
    );
    const confirmedUserIds = new Set(
      confirmedParticipants.map((p) => p.userId),
    );
    const confirmedQuotas = confirmedParticipants.reduce(
      (sum, p) => sum + p.quotas,
      0,
    );
    const totalRaised = confirmedParticipants.reduce(
      (sum, p) => sum + p.totalAmount,
      0,
    );

    const now = new Date();
    const paymentConfirmationDeadlineAt = getPaymentConfirmationDeadline(
      pool.joinDeadlineAt,
    );
    const effectiveStatus = computeEffectivePoolStatus(pool, now);
    const isJoinOpen = effectiveStatus === 'OPEN';
    const isPaymentConfirmationOpen =
      now <= paymentConfirmationDeadlineAt && !pool.participantsValidatedAt;

    const lotteryTypeRecord = await this.prisma.lotteryGameType.findUnique({
      where: { name: pool.lotteryType },
    });
    const lotteryTypeConfig = lotteryTypeRecord
      ? {
          id: lotteryTypeRecord.id,
          name: lotteryTypeRecord.name,
          betPrice: Number(lotteryTypeRecord.betPrice),
          minNumbers: lotteryTypeRecord.minNumbers,
          maxNumbers: lotteryTypeRecord.maxNumbers,
          drawnNumbersCount: lotteryTypeRecord.drawnNumbersCount,
          numberRangeMin: lotteryTypeRecord.numberRangeMin,
          numberRangeMax: lotteryTypeRecord.numberRangeMax,
        }
      : null;

    const drawnNumbersList = parseNormalizedNumbers(pool.drawnNumbers);
    const drawnSet = new Set(drawnNumbersList);
    const drawDrawnSets = new Map<string, Set<string>>();
    for (const d of pool.draws) {
      const dNums = parseNormalizedNumbers(d.drawnNumbers);
      if (dNums.length > 0) {
        drawDrawnSets.set(d.id, new Set(dNums));
      }
    }
    const enrichedGames = pool.games.map((g) => {
      const numbersList = parseNormalizedNumbers(g.numbers);
      const targetDrawnSet = g.drawId
        ? drawDrawnSets.get(g.drawId) || null
        : drawnSet;
      const matchedNumbers =
        targetDrawnSet && targetDrawnSet.size > 0
          ? numbersList.filter((n) => targetDrawnSet.has(n))
          : [];
      const combinationsCount = lotteryTypeConfig
        ? calculateCombinations(numbersList.length, lotteryTypeConfig.minNumbers)
        : 1;
      const gameCost = lotteryTypeConfig
        ? Number((combinationsCount * lotteryTypeConfig.betPrice).toFixed(2))
        : null;

      return {
        ...g,
        numbersList,
        matchedNumbers,
        hitsCount: matchedNumbers.length,
        combinationsCount,
        gameCost,
      };
    }).sort((a, b) => b.numbersList.length - a.numbersList.length);
    const bestHitsCount = enrichedGames.reduce(
      (max, g) => Math.max(max, g.hitsCount),
      0,
    );
    const totalGamesCost = lotteryTypeConfig
      ? Number(
          enrichedGames
            .reduce((sum, g) => sum + (g.gameCost || 0), 0)
            .toFixed(2),
        )
      : null;

    const {
      participations: _raw,
      games: _rawGames,
      draws: _rawDraws,
      allowedGroups: _rawAllowedGroups,
      group: _rawGroup,
      groupId: _rawGroupId,
      ...poolData
    } = pool;
    const isAdmin = this.isPoolManager(pool, currentUser);
    const canSeeGames = isAdmin || pool.status !== PoolStatus.OPEN;

    const nowForDraws = new Date();
    const enrichedDraws = _rawDraws.map((d) => {
      const dGames = enrichedGames.filter((g) => g.drawId === d.id);
      const dTickets = pool.tickets.filter((t) => t.drawId === d.id);
      const dDrawnList = parseNormalizedNumbers(d.drawnNumbers);
      const dBestHits = dGames.reduce((max, g) => Math.max(max, g.hitsCount), 0);
      const dGamesCost = lotteryTypeConfig
        ? Number(
            dGames.reduce((sum, g) => sum + (g.gameCost || 0), 0).toFixed(2),
          )
        : null;
      const effectiveDrawStatus = computeEffectiveDrawStatus(d, nowForDraws);
      return {
        id: d.id,
        poolId: d.poolId,
        sequence: d.sequence,
        drawReference: d.drawReference,
        drawAt: d.drawAt ? d.drawAt.toISOString() : null,
        estimatedPrize:
          d.estimatedPrize !== null && d.estimatedPrize !== undefined
            ? Number(d.estimatedPrize)
            : null,
        status: effectiveDrawStatus,
        drawnNumbers: d.drawnNumbers,
        drawnNumbersList: dDrawnList,
        wonPrizeAmount: Number(d.wonPrizeAmount || 0),
        prizeDestination: d.prizeDestination,
        resultNotes: d.resultNotes,
        resultRecordedAt: d.resultRecordedAt
          ? d.resultRecordedAt.toISOString()
          : null,
        gamesCount: dGames.length,
        ticketsCount: dTickets.length,
        gamesCost: canSeeGames ? dGamesCost : null,
        bestHitsCount: dDrawnList.length ? dBestHits : null,
      };
    });
    const completedDrawsCount = enrichedDraws.filter(
      (d) => d.status === PoolDrawStatus.FINISHED,
    ).length;
    const reinvestedPrizeTotal = Number(
      enrichedDraws
        .filter((d) => d.prizeDestination === DrawPrizeDestination.REINVEST)
        .reduce((sum, d) => sum + d.wonPrizeAmount, 0)
        .toFixed(2),
    );
    const walletPrizeTotal = Number(
      enrichedDraws
        .filter((d) => d.prizeDestination === DrawPrizeDestination.WALLET)
        .reduce((sum, d) => sum + d.wonPrizeAmount, 0)
        .toFixed(2),
    );
    const quotaPrice = Number(pool.quotaPrice);
    const serviceFee = pool.hasServiceFee ? Number(pool.serviceFee) : 0;
    const effectiveQuotaPrice = Number((quotaPrice + serviceFee).toFixed(2));
    const totalQuotasAmount = Number((confirmedQuotas * quotaPrice).toFixed(2));
    const totalServiceFee = Number((confirmedQuotas * serviceFee).toFixed(2));
    const canSeeFeeDetails =
      isAdmin || (pool.hasServiceFee && pool.showServiceFeeToParticipants);

    const wonPrizeAmount =
      pool.wonPrizeAmount !== null && pool.wonPrizeAmount !== undefined
        ? Number(pool.wonPrizeAmount)
        : null;
    const hasWonPrize = Boolean(
      wonPrizeAmount !== null && wonPrizeAmount > 0 && confirmedQuotas > 0,
    );
    const prizePerQuota = hasWonPrize
      ? Number((wonPrizeAmount! / confirmedQuotas).toFixed(2))
      : null;

    const confirmedRawByUser = new Map<
      string,
      {
        userId: string;
        displayName: string;
        pixKey: string | null;
        quotas: number;
        entriesCount: number;
        paidEntriesCount: number;
        latestPaidAt: Date | null;
      }
    >();
    for (const p of mappedParticipations) {
      if (p.paymentStatus !== PaymentStatus.CONFIRMED) continue;
      const displayName =
        (p.user?.displayName || p.user?.name || 'Participante').trim();
      const prev = confirmedRawByUser.get(p.userId);
      const paidAt = p.prizePaidAt ? new Date(p.prizePaidAt) : null;
      if (prev) {
        prev.quotas += p.quotas;
        prev.entriesCount += 1;
        if (paidAt) {
          prev.paidEntriesCount += 1;
          if (!prev.latestPaidAt || paidAt > prev.latestPaidAt) {
            prev.latestPaidAt = paidAt;
          }
        }
      } else {
        confirmedRawByUser.set(p.userId, {
          userId: p.userId,
          displayName,
          pixKey: p.user?.pixKey || null,
          quotas: p.quotas,
          entriesCount: 1,
          paidEntriesCount: paidAt ? 1 : 0,
          latestPaidAt: paidAt,
        });
      }
    }

    const activeCreditUsagesFromThisPool = hasWonPrize
      ? await this.prisma.prizeCreditUsage.findMany({
          where: {
            sourcePoolId: pool.id,
            targetParticipation: {
              paymentStatus: {
                in: [PaymentStatus.PENDING, PaymentStatus.CONFIRMED],
              },
            },
          },
          select: {
            id: true,
            userId: true,
            amount: true,
            settledAt: true,
            targetParticipation: {
              select: {
                paymentStatus: true,
                pool: {
                  select: {
                    id: true,
                    name: true,
                    drawReference: true,
                    createdById: true,
                    createdBy: {
                      select: {
                        id: true,
                        name: true,
                        displayName: true,
                        pixKey: true,
                      },
                    },
                  },
                },
              },
            },
          },
        })
      : [];

    const creditUsedByUser = new Map<
      string,
      {
        total: number;
        targets: Array<{
          usageId: string;
          poolId: string;
          poolName: string;
          drawReference: string;
          amount: number;
          paymentStatus: PaymentStatus;
          isCrossOrganizer: boolean;
          targetOrganizerId: string;
          targetOrganizerName: string;
          targetOrganizerPixKey?: string | null;
          settledAt: string | null;
        }>;
      }
    >();
    for (const usage of activeCreditUsagesFromThisPool) {
      const amount = Number(usage.amount);
      const entry = creditUsedByUser.get(usage.userId) || {
        total: 0,
        targets: [],
      };
      const targetPool = usage.targetParticipation.pool;
      const targetOrganizerName = (
        targetPool.createdBy?.displayName ||
        targetPool.createdBy?.name ||
        'Organizador'
      ).trim();
      entry.total = Number((entry.total + amount).toFixed(2));
      entry.targets.push({
        usageId: usage.id,
        poolId: targetPool.id,
        poolName: targetPool.name,
        drawReference: targetPool.drawReference,
        amount,
        paymentStatus: usage.targetParticipation.paymentStatus,
        isCrossOrganizer: targetPool.createdById !== pool.createdById,
        targetOrganizerId: targetPool.createdById,
        targetOrganizerName,
        ...(isAdmin
          ? { targetOrganizerPixKey: targetPool.createdBy?.pixKey || null }
          : {}),
        settledAt: usage.settledAt ? usage.settledAt.toISOString() : null,
      });
      creditUsedByUser.set(usage.userId, entry);
    }

    const prizeDistribution = hasWonPrize
      ? Array.from(confirmedRawByUser.values())
          .sort((a, b) =>
            a.displayName.localeCompare(b.displayName, 'pt-BR', {
              sensitivity: 'base',
            }),
          )
          .map((item) => {
            const prizePaid =
              item.entriesCount > 0 &&
              item.paidEntriesCount === item.entriesCount;
            const prizeShare = Number(
              ((wonPrizeAmount! * item.quotas) / confirmedQuotas).toFixed(2),
            );
            const creditInfo = creditUsedByUser.get(item.userId);
            const creditUsedAmount = creditInfo?.total ?? 0;
            const remainingPrizeToPay = prizePaid
              ? 0
              : Math.max(
                  0,
                  Number((prizeShare - creditUsedAmount).toFixed(2)),
                );
            return {
              userId: item.userId,
              displayName: item.displayName,
              ...(isAdmin ? { pixKey: item.pixKey } : {}),
              quotas: item.quotas,
              percentage: Number(
                ((item.quotas / confirmedQuotas) * 100).toFixed(2),
              ),
              prizeShare,
              creditUsedAmount,
              remainingPrizeToPay,
              ...(isAdmin || item.userId === currentUser.id
                ? { creditUsedTargets: creditInfo?.targets ?? [] }
                : {}),
              prizePaid,
              prizePaidAt: prizePaid && item.latestPaidAt
                ? item.latestPaidAt.toISOString()
                : null,
            };
          })
      : [];

    const mySummary = confirmedRawByUser.get(currentUser.id);
    const myConfirmedQuotas = mySummary?.quotas ?? 0;
    const myPrizeShare =
      hasWonPrize && myConfirmedQuotas > 0
        ? Number(
            ((wonPrizeAmount! * myConfirmedQuotas) / confirmedQuotas).toFixed(
              2,
            ),
          )
        : null;
    const myPrizePaid = Boolean(
      mySummary &&
        mySummary.entriesCount > 0 &&
        mySummary.paidEntriesCount === mySummary.entriesCount,
    );
    const myPrizePaidAt =
      myPrizePaid && mySummary?.latestPaidAt
        ? mySummary.latestPaidAt.toISOString()
        : null;
    const myPrizeCreditUsed =
      hasWonPrize && myConfirmedQuotas > 0
        ? (creditUsedByUser.get(currentUser.id)?.total ?? 0)
        : 0;
    const myRemainingPrizeShare =
      myPrizeShare !== null
        ? myPrizePaid
          ? 0
          : Math.max(0, Number((myPrizeShare - myPrizeCreditUsed).toFixed(2)))
        : null;
    const myRegretCount = myParticipations.filter(
      (p) => p.paymentStatus === PaymentStatus.REFUNDED,
    ).length;
    const isBlockedByRegretLimit = myRegretCount >= 2;

    return {
      ...poolData,
      ...(isAdmin || canSeeAllGroups
        ? {
            groupId: _rawGroupId,
            group: _rawGroup,
            groups: poolGroupsList,
          }
        : {}),
      effectiveStatus,
      plannedDrawsCount: Math.max(
        pool.plannedDrawsCount || 1,
        enrichedDraws.length,
      ),
      completedDrawsCount,
      reinvestedPrizeTotal,
      walletPrizeTotal,
      draws: enrichedDraws,
      myRegretCount,
      isBlockedByRegretLimit,
      prizeAmount: Number(pool.prizeAmount),
      wonPrizeAmount,
      prizePerQuota,
      myConfirmedQuotas,
      myPrizeShare,
      myPrizeCreditUsed,
      myRemainingPrizeShare,
      myPrizePaid,
      myPrizePaidAt,
      prizeDistribution,
      quotaPrice: canSeeFeeDetails ? quotaPrice : effectiveQuotaPrice,
      hasServiceFee: canSeeFeeDetails ? pool.hasServiceFee : false,
      serviceFee: canSeeFeeDetails ? serviceFee : 0,
      showServiceFeeToParticipants: pool.hasServiceFee
        ? pool.showServiceFeeToParticipants
        : false,
      effectiveQuotaPrice,
      lotteryTypeConfig,
      drawnNumbersList,
      bestHitsCount: drawnNumbersList.length ? bestHitsCount : null,
      totalGamesCost: canSeeGames ? totalGamesCost : null,
      paymentConfirmationDeadlineAt:
        paymentConfirmationDeadlineAt.toISOString(),
      isJoinOpen,
      isPaymentConfirmationOpen,
      games: canSeeGames ? enrichedGames : [],
      stats: {
        confirmedParticipantsCount: confirmedUserIds.size,
        confirmedEntriesCount: confirmedParticipants.length,
        confirmedQuotas,
        totalRaised,
        totalQuotasAmount,
        totalServiceFee,
        pendingPaymentsCount: isAdmin
          ? mappedParticipations.filter(
              (p) => p.paymentStatus === PaymentStatus.PENDING,
            ).length
          : undefined,
      },
      confirmedParticipants,
      myParticipations,
      allParticipations: isAdmin ? mappedParticipations : undefined,
    };
  }

  private buildNextDrawReference(baseRef: string, offset: number): string {
    const trimmed = baseRef.trim();
    const match = trimmed.match(/^(.*?)(\d+)(\D*)$/);
    if (match) {
      const [, prefix, numStr, suffix] = match;
      const nextNum = Number(numStr) + offset;
      const padded = String(nextNum).padStart(numStr.length, '0');
      return `${prefix}${padded}${suffix}`.slice(0, 80);
    }
    return `Concurso ${offset + 1}`;
  }

  private async syncPoolPrizeFromDraws(poolId: string) {
    const pool = await this.prisma.pool.findUnique({
      where: { id: poolId },
      include: { draws: { orderBy: { sequence: 'asc' } } },
    });
    if (!pool || pool.draws.length === 0) return;

    const walletPrizeTotal = Number(
      pool.draws
        .filter((d) => d.prizeDestination === DrawPrizeDestination.WALLET)
        .reduce((sum, d) => sum + Number(d.wonPrizeAmount || 0), 0)
        .toFixed(2),
    );
    const allFinished = pool.draws.every(
      (d) => d.status === PoolDrawStatus.FINISHED,
    );
    const latestWithNumbers = [...pool.draws]
      .reverse()
      .find((d) => Boolean(d.drawnNumbers?.trim()));

    let nextStatus = pool.status;
    if (pool.status !== PoolStatus.CANCELLED) {
      if (allFinished) {
        nextStatus = PoolStatus.FINISHED;
      } else if (pool.status === PoolStatus.FINISHED) {
        nextStatus = PoolStatus.CLOSED;
      }
    }

    await this.prisma.pool.update({
      where: { id: poolId },
      data: {
        wonPrizeAmount: walletPrizeTotal > 0 ? walletPrizeTotal : null,
        plannedDrawsCount: pool.draws.length,
        status: nextStatus,
        ...(latestWithNumbers?.drawnNumbers
          ? {
              drawnNumbers: latestWithNumbers.drawnNumbers,
              resultRecordedAt:
                latestWithNumbers.resultRecordedAt ||
                pool.resultRecordedAt ||
                new Date(),
            }
          : {}),
      },
    });
  }

  async create(dto: CreatePoolDto, adminId: string) {
    const drawAt = new Date(dto.drawAt);
    const joinDeadlineAt = new Date(dto.joinDeadlineAt);
    this.validateDeadlines(drawAt, joinDeadlineAt);

    const plannedDrawsCount = Math.max(
      1,
      Math.min(50, Math.round(dto.plannedDrawsCount ?? 1)),
    );

    const hasServiceFee = Boolean(dto.hasServiceFee);
    const serviceFee = this.normalizeServiceFee(hasServiceFee, dto.serviceFee);
    const showServiceFeeToParticipants = hasServiceFee
      ? Boolean(dto.showServiceFeeToParticipants)
      : false;

    const resolvedGroupIds =
      dto.groupIds !== undefined
        ? Array.from(new Set(dto.groupIds.map((g) => g.trim()).filter(Boolean)))
        : dto.groupId?.trim()
          ? [dto.groupId.trim()]
          : [];

    if (resolvedGroupIds.length > 0) {
      const validGroups = await this.prisma.poolGroup.findMany({
        where: { id: { in: resolvedGroupIds } },
        select: { id: true },
      });
      if (validGroups.length !== resolvedGroupIds.length) {
        throw new BadRequestException(
          'Um ou mais grupos de participantes selecionados são inválidos.',
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.pool.create({
        data: {
          name: dto.name.trim(),
          lotteryType: dto.lotteryType.trim(),
          drawReference: dto.drawReference.trim(),
          drawAt,
          plannedDrawsCount,
          joinDeadlineAt,
          allowMultipleQuotas: dto.allowMultipleQuotas ?? true,
          prizeAmount: plannedDrawsCount > 1 ? 0 : (dto.prizeAmount ?? 0),
          quotaPrice: dto.quotaPrice,
          hasServiceFee,
          serviceFee,
          showServiceFeeToParticipants,
          pixPayload: dto.pixPayload.trim(),
          pixReceiverName: dto.pixReceiverName?.trim() || null,
          description: dto.description?.trim() || null,
          groupId: resolvedGroupIds.length === 1 ? resolvedGroupIds[0] : null,
          createdById: adminId,
        },
      });

      if (resolvedGroupIds.length > 0) {
        await tx.poolAllowedGroup.createMany({
          data: resolvedGroupIds.map((groupId) => ({
            poolId: created.id,
            groupId,
          })),
          skipDuplicates: true,
        });
      }

      if (plannedDrawsCount > 1) {
        const baseRef = dto.drawReference.trim();
        await tx.poolDraw.createMany({
          data: Array.from({ length: plannedDrawsCount }, (_, idx) => ({
            poolId: created.id,
            sequence: idx + 1,
            drawReference:
              idx === 0 ? baseRef : this.buildNextDrawReference(baseRef, idx),
            drawAt: idx === 0 ? drawAt : null,
            estimatedPrize: null,
            status: PoolDrawStatus.SCHEDULED,
          })),
        });
      }

      return created;
    });
  }

  async update(id: string, dto: UpdatePoolDto, actor?: AppUser) {
    await this.ensureCanManagePool(id, actor);
    const existing = await this.prisma.pool.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    const nextDrawAt = dto.drawAt ? new Date(dto.drawAt) : existing.drawAt;
    const nextJoinDeadlineAt = dto.joinDeadlineAt
      ? new Date(dto.joinDeadlineAt)
      : existing.joinDeadlineAt;
    this.validateDeadlines(nextDrawAt, nextJoinDeadlineAt);

    const hasFeeInput =
      dto.hasServiceFee !== undefined ||
      dto.serviceFee !== undefined ||
      dto.showServiceFeeToParticipants !== undefined;
    const nextHasServiceFee = dto.hasServiceFee ?? existing.hasServiceFee;
    const nextServiceFee = hasFeeInput
      ? this.normalizeServiceFee(
          nextHasServiceFee,
          dto.serviceFee ?? Number(existing.serviceFee),
        )
      : undefined;
    const nextShowServiceFee = hasFeeInput
      ? nextHasServiceFee
        ? (dto.showServiceFeeToParticipants ??
          existing.showServiceFeeToParticipants)
        : false
      : undefined;

    const updated = await this.prisma.pool.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.lotteryType !== undefined
          ? { lotteryType: dto.lotteryType.trim() }
          : {}),
        ...(dto.drawReference !== undefined
          ? { drawReference: dto.drawReference.trim() }
          : {}),
        ...(dto.drawAt !== undefined ? { drawAt: nextDrawAt } : {}),
        ...(dto.joinDeadlineAt !== undefined
          ? { joinDeadlineAt: nextJoinDeadlineAt }
          : {}),
        ...(dto.allowMultipleQuotas !== undefined
          ? { allowMultipleQuotas: dto.allowMultipleQuotas }
          : {}),
        ...(dto.prizeAmount !== undefined
          ? { prizeAmount: dto.prizeAmount }
          : {}),
        ...(dto.quotaPrice !== undefined ? { quotaPrice: dto.quotaPrice } : {}),
        ...(hasFeeInput
          ? {
              hasServiceFee: nextHasServiceFee,
              serviceFee: nextServiceFee,
              showServiceFeeToParticipants: nextShowServiceFee,
            }
          : {}),
        ...(dto.pixPayload !== undefined
          ? { pixPayload: dto.pixPayload.trim() }
          : {}),
        ...(dto.pixReceiverName !== undefined
          ? { pixReceiverName: dto.pixReceiverName.trim() || null }
          : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() || null }
          : {}),
        ...(dto.closingNotes !== undefined
          ? { closingNotes: dto.closingNotes.trim() || null }
          : {}),
        ...(dto.groupIds !== undefined
          ? {
              groupId:
                dto.groupIds.filter(Boolean).length === 1
                  ? dto.groupIds.filter(Boolean)[0]
                  : null,
            }
          : dto.groupId !== undefined
            ? { groupId: dto.groupId?.trim() || null }
            : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });

    if (dto.groupIds !== undefined || dto.groupId !== undefined) {
      const nextGroupIds =
        dto.groupIds !== undefined
          ? Array.from(
              new Set(dto.groupIds.map((g) => g.trim()).filter(Boolean)),
            )
          : dto.groupId?.trim()
            ? [dto.groupId.trim()]
            : [];

      if (nextGroupIds.length > 0) {
        const validGroups = await this.prisma.poolGroup.findMany({
          where: { id: { in: nextGroupIds } },
          select: { id: true },
        });
        if (validGroups.length !== nextGroupIds.length) {
          throw new BadRequestException(
            'Um ou mais grupos de participantes selecionados são inválidos.',
          );
        }
      }

      await this.prisma.poolAllowedGroup.deleteMany({ where: { poolId: id } });
      if (nextGroupIds.length > 0) {
        await this.prisma.poolAllowedGroup.createMany({
          data: nextGroupIds.map((groupId) => ({ poolId: id, groupId })),
          skipDuplicates: true,
        });
      }
    }

    return updated;
  }

  async validateParticipants(poolId: string, actor?: AppUser) {
    await this.ensureCanManagePool(poolId, actor);
    const existing = await this.prisma.pool.findUnique({
      where: { id: poolId },
    });
    if (!existing) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    if (
      existing.status === PoolStatus.CANCELLED ||
      existing.status === PoolStatus.FINISHED
    ) {
      throw new BadRequestException(
        'Não é possível validar participantes de um bolão finalizado ou cancelado.',
      );
    }

    const now = new Date();
    if (
      existing.status === PoolStatus.OPEN &&
      now <= existing.joinDeadlineAt
    ) {
      throw new BadRequestException(
        'Feche o bolão para novas participações antes de validar os participantes.',
      );
    }

    // Expira quaisquer pagamentos que ainda tenham ficado pendentes no momento da validação antecipada
    await this.prisma.poolParticipation.updateMany({
      where: {
        poolId,
        paymentStatus: PaymentStatus.PENDING,
      },
      data: {
        paymentStatus: PaymentStatus.EXPIRED,
      },
    });

    return this.prisma.pool.update({
      where: { id: poolId },
      data: {
        status:
          existing.status === PoolStatus.OPEN
            ? PoolStatus.CLOSED
            : existing.status,
        participantsValidatedAt: now,
      },
    });
  }

  async sendClosingEmails(poolId: string, actor?: AppUser, drawId?: string) {
    await this.ensureCanManagePool(poolId, actor);
    await this.expireOverduePendingParticipations(poolId);

    const pool = await this.prisma.pool.findUnique({
      where: { id: poolId },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
            displayName: true,
            email: true,
            receiveEmails: true,
          },
        },
        draws: { orderBy: { sequence: 'asc' } },
        games: { orderBy: { createdAt: 'asc' } },
        tickets: {
          select: { id: true, drawId: true, title: true, fileUrl: true },
          orderBy: { createdAt: 'asc' },
        },
        participations: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                displayName: true,
                email: true,
                cpf: true,
                whatsappPhone: true,
                receiveEmails: true,
              },
            },
          },
        },
      },
    });

    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    const targetDraw = drawId
      ? pool.draws.find((d) => d.id === drawId) || null
      : null;
    if (drawId && !targetDraw) {
      throw new NotFoundException('Concurso não encontrado neste bolão.');
    }

    const scopedGames = targetDraw
      ? pool.games.filter((g) => g.drawId === targetDraw.id)
      : pool.games;
    const scopedTickets = targetDraw
      ? pool.tickets.filter((t) => t.drawId === targetDraw.id)
      : pool.tickets;

    const confirmedByUser = new Map<
      string,
      {
        email: string;
        nomeExibicao: string;
        nomeCadastro: string;
        cpf?: string | null;
        whatsappPhone?: string | null;
        receiveEmails: boolean;
        cotas: number;
        valorTotal: number;
      }
    >();

    for (const p of pool.participations) {
      if (p.paymentStatus !== PaymentStatus.CONFIRMED || !p.user) continue;
      const existing = confirmedByUser.get(p.user.id);
      const nomeExibicao = (
        p.user.displayName?.trim() ||
        p.user.name?.trim() ||
        ''
      ).trim();

      if (existing) {
        existing.cotas += p.quotas;
        existing.valorTotal += Number(p.totalAmount);
      } else {
        confirmedByUser.set(p.user.id, {
          email: p.user.email,
          nomeExibicao,
          nomeCadastro: p.user.name,
          cpf: p.user.cpf,
          whatsappPhone: p.user.whatsappPhone,
          receiveEmails: p.user.receiveEmails !== false,
          cotas: p.quotas,
          valorTotal: Number(p.totalAmount),
        });
      }
    }

    const participantesDetalhados = Array.from(confirmedByUser.values()).sort(
      (a, b) =>
        a.nomeExibicao.localeCompare(b.nomeExibicao, 'pt-BR', {
          sensitivity: 'base',
        }),
    );

    const participantesConfirmadosPublico = participantesDetalhados.map(
      (part) => ({
        nomeExibicao: part.nomeExibicao,
        cotas: part.cotas,
      }),
    );

    const participacoesPendentes = pool.participations
      .filter((p) => p.paymentStatus === PaymentStatus.PENDING && p.user)
      .map((p) => ({
        nomeExibicao: (
          p.user.displayName?.trim() ||
          p.user.name?.trim() ||
          ''
        ).trim(),
        email: p.user.email,
        cotas: p.quotas,
        valorTotal: Number(p.totalAmount),
      }));

    const totalQuotas = participantesDetalhados.reduce(
      (sum, part) => sum + part.cotas,
      0,
    );
    const totalRaised = Number(
      participantesDetalhados
        .reduce((sum, part) => sum + part.valorTotal, 0)
        .toFixed(2),
    );

    const lotteryTypeRecord = await this.prisma.lotteryGameType.findUnique({
      where: { name: pool.lotteryType },
    });
    const totalGamesCost = lotteryTypeRecord
      ? Number(
          scopedGames
            .reduce((sum, g) => {
              const numbersList = parseNormalizedNumbers(g.numbers);
              const combinations = calculateCombinations(
                numbersList.length,
                lotteryTypeRecord.minNumbers,
              );
              return sum + combinations * Number(lotteryTypeRecord.betPrice);
            }, 0)
            .toFixed(2),
        )
      : null;
    const allSeriesGamesCost =
      targetDraw && lotteryTypeRecord
        ? Number(
            pool.games
              .reduce((sum, g) => {
                const numbersList = parseNormalizedNumbers(g.numbers);
                const combinations = calculateCombinations(
                  numbersList.length,
                  lotteryTypeRecord.minNumbers,
                );
                return sum + combinations * Number(lotteryTypeRecord.betPrice);
              }, 0)
              .toFixed(2),
          )
        : totalGamesCost;
    const reinvestedPrizeTotal = targetDraw
      ? Number(
          pool.draws
            .filter((d) => d.prizeDestination === DrawPrizeDestination.REINVEST)
            .reduce((sum, d) => sum + Number(d.wonPrizeAmount || 0), 0)
            .toFixed(2),
        )
      : 0;
    const quotaPrice = Number(pool.quotaPrice);
    const serviceFee = pool.hasServiceFee ? Number(pool.serviceFee) : 0;
    const effectiveQuotaPrice = Number((quotaPrice + serviceFee).toFixed(2));
    const totalQuotasAmount = Number((totalQuotas * quotaPrice).toFixed(2));
    const totalServiceFee = Number((totalQuotas * serviceFee).toFixed(2));
    const balance =
      allSeriesGamesCost !== null
        ? Number(
            (
              totalQuotasAmount +
              reinvestedPrizeTotal -
              allSeriesGamesCost
            ).toFixed(2),
          )
        : null;

    const ticketsDir = path.resolve(getUploadsRoot(), 'tickets');
    const usedAttachmentNames = new Set<string>();
    const ticketAttachments: EmailAttachment[] = [];

    for (let i = 0; i < scopedTickets.length; i += 1) {
      const ticket = scopedTickets[i];
      const safeFileName = path.basename(ticket.fileUrl || '');
      if (!safeFileName) continue;
      const fullPath = path.resolve(ticketsDir, safeFileName);
      if (!fullPath.startsWith(ticketsDir + path.sep)) continue;
      if (!fs.existsSync(fullPath)) continue;

      try {
        const content = fs.readFileSync(fullPath);
        const ext = path.extname(safeFileName).toLowerCase() || '.jpg';
        const rawBase = (ticket.title || `bilhete-${i + 1}`)
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-zA-Z0-9._-]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 60);
        const baseName = rawBase || `bilhete-${i + 1}`;
        const baseWithoutExt = baseName.toLowerCase().endsWith(ext)
          ? baseName.slice(0, -ext.length)
          : baseName;

        let candidate = `${baseWithoutExt}${ext}`;
        let suffix = 2;
        while (usedAttachmentNames.has(candidate.toLowerCase())) {
          candidate = `${baseWithoutExt}_${suffix}${ext}`;
          suffix += 1;
        }
        usedAttachmentNames.add(candidate.toLowerCase());
        ticketAttachments.push({ filename: candidate, content });
      } catch (err) {
        this.logger.warn(
          `Não foi possível ler o bilhete ${safeFileName} para anexar ao e-mail: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    const drawSummaryNote = targetDraw
      ? [
          `Série de Bolões — Concurso #${targetDraw.sequence} de ${pool.draws.length} (${targetDraw.drawReference}).`,
          totalGamesCost !== null
            ? `Gasto neste concurso: R$ ${totalGamesCost.toFixed(2).replace('.', ',')}.`
            : null,
          balance !== null
            ? `Saldo restante no caixa da série: R$ ${balance.toFixed(2).replace('.', ',')}.`
            : null,
          pool.closingNotes?.trim() || null,
        ]
          .filter(Boolean)
          .join(' ')
      : pool.closingNotes;

    const resumoBase = {
      poolId: pool.id,
      poolName: targetDraw
        ? `${pool.name} — Concurso #${targetDraw.sequence} (${targetDraw.drawReference})`
        : pool.name,
      lotteryType: pool.lotteryType,
      drawReference: targetDraw ? targetDraw.drawReference : pool.drawReference,
      drawAt: targetDraw?.drawAt || pool.drawAt,
      joinDeadlineAt: pool.joinDeadlineAt,
      paymentConfirmationDeadlineAt: getPaymentConfirmationDeadline(
        pool.joinDeadlineAt,
      ),
      prizeAmount: targetDraw
        ? Number(targetDraw.estimatedPrize || pool.prizeAmount || 0)
        : Number(pool.prizeAmount),
      quotaPrice: effectiveQuotaPrice,
      allowMultipleQuotas: pool.allowMultipleQuotas,
      description: pool.description,
      closingNotes: drawSummaryNote,
      totalParticipants: participantesDetalhados.length,
      totalQuotas,
      totalRaised,
      games: scopedGames
        .map((g) => {
          const numbersList = parseNormalizedNumbers(g.numbers);
          return {
            label: g.label,
            numbers: numbersList.join(' - '),
            count: numbersList.length,
          };
        })
        .sort((a, b) => b.count - a.count)
        .map(({ label, numbers }) => ({ label, numbers })),
      ticketsCount: scopedTickets.length,
      attachments: ticketAttachments,
    };

    // E-mail [Organizador] deve ser enviado apenas para o organizador (criador) do bolão
    const organizerRecipients = new Map<string, string>();
    if (pool.createdBy?.email && pool.createdBy.receiveEmails !== false) {
      organizerRecipients.set(
        pool.createdBy.email.toLowerCase(),
        pool.createdBy.displayName?.trim() || pool.createdBy.name,
      );
    }

    const participantTasks = participantesDetalhados
      .filter((part) => part.receiveEmails)
      .map((part) =>
        this.mailService.enviarFechamentoParticipante({
          ...resumoBase,
          totalRaised: totalQuotasAmount,
          para: part.email,
          nomeParticipante: part.nomeExibicao,
          minhasCotas: part.cotas,
          meuValorPago: part.valorTotal,
          showServiceFeeToParticipants:
            pool.hasServiceFee && pool.showServiceFeeToParticipants,
          baseQuotaPrice: quotaPrice,
          serviceFee,
          participantesConfirmados: participantesConfirmadosPublico,
        }),
      );

    const organizerTasks = Array.from(organizerRecipients.entries()).map(
      ([email, nomeOrganizador]) =>
        this.mailService.enviarFechamentoOrganizador({
          ...resumoBase,
          para: email,
          nomeOrganizador,
          baseQuotaPrice: quotaPrice,
          hasServiceFee: pool.hasServiceFee,
          serviceFee,
          totalQuotasAmount,
          totalServiceFee,
          totalGamesCost,
          balance,
          participantesDetalhados,
          participacoesPendentes,
        }),
    );

    const [participantResults, organizerResults] = await Promise.all([
      Promise.allSettled(participantTasks),
      Promise.allSettled(organizerTasks),
    ]);

    const sentParticipants = participantResults.filter(
      (r) => r.status === 'fulfilled',
    ).length;
    const sentOrganizers = organizerResults.filter(
      (r) => r.status === 'fulfilled',
    ).length;
    const failed =
      participantResults.filter((r) => r.status === 'rejected').length +
      organizerResults.filter((r) => r.status === 'rejected').length;

    if (failed > 0) {
      this.logger.warn(
        `Envio de e-mails do bolão ${pool.id}: ${sentParticipants} participantes, ${sentOrganizers} organizadores, ${failed} falhas.`,
      );
    }

    return {
      sentParticipants,
      sentOrganizers,
      failed,
    };
  }

  async remove(id: string, actor?: AppUser) {
    await this.ensureCanManagePool(id, actor);
    const existing = await this.prisma.pool.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Bolão não encontrado.');
    }
    await this.prisma.pool.delete({ where: { id } });
    return { deleted: true };
  }

  private async validateAndNormalizeGameNumbers(
    lotteryType: string,
    rawNumbers: string,
  ): Promise<string> {
    const rawTokens = rawNumbers
      .split(/[\s,;|-]+/)
      .map((n) => n.trim())
      .filter(Boolean);
    const normalizedList = parseNormalizedNumbers(rawNumbers);

    if (normalizedList.length === 0) {
      throw new BadRequestException('Informe as dezenas apostadas.');
    }

    if (rawTokens.length !== normalizedList.length) {
      throw new BadRequestException(
        'Existem dezenas repetidas neste jogo. Informe apenas dezenas distintas.',
      );
    }

    const lotteryTypeConfig = await this.prisma.lotteryGameType.findUnique({
      where: { name: lotteryType },
    });

    if (lotteryTypeConfig) {
      if (
        normalizedList.length < lotteryTypeConfig.minNumbers ||
        normalizedList.length > lotteryTypeConfig.maxNumbers
      ) {
        const rangeLabel =
          lotteryTypeConfig.minNumbers === lotteryTypeConfig.maxNumbers
            ? `exatamente ${lotteryTypeConfig.minNumbers} dezenas`
            : `entre ${lotteryTypeConfig.minNumbers} e ${lotteryTypeConfig.maxNumbers} dezenas`;
        throw new BadRequestException(
          `Para ${lotteryTypeConfig.name}, o jogo deve conter ${rangeLabel} distintas (você informou ${normalizedList.length}).`,
        );
      }

      const invalidNumbers = normalizedList.filter((token) => {
        if (!/^\d+$/.test(token)) return true;
        const val = Number(token);
        return (
          val < lotteryTypeConfig.numberRangeMin ||
          val > lotteryTypeConfig.numberRangeMax
        );
      });

      if (invalidNumbers.length > 0) {
        const minStr = String(lotteryTypeConfig.numberRangeMin).padStart(2, '0');
        const maxStr = String(lotteryTypeConfig.numberRangeMax).padStart(2, '0');
        throw new BadRequestException(
          `Dezena(s) inválida(s) para ${lotteryTypeConfig.name}: ${invalidNumbers.join(', ')}. Permitido apenas do ${minStr} ao ${maxStr}.`,
        );
      }
    }

    return normalizedList.join(' - ');
  }

  async addDraw(poolId: string, dto: CreatePoolDrawDto, actor?: AppUser) {
    await this.ensureCanManagePool(poolId, actor);
    const pool = await this.prisma.pool.findUnique({
      where: { id: poolId },
      include: { draws: { orderBy: { sequence: 'asc' } } },
    });
    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    // Se o bolão ainda era de concurso único e não tinha rows em pool_draws, cria o #1 primeiro
    if (pool.draws.length === 0) {
      const firstDraw = await this.prisma.poolDraw.create({
        data: {
          poolId,
          sequence: 1,
          drawReference: pool.drawReference,
          drawAt: pool.drawAt,
          estimatedPrize: pool.prizeAmount,
          status:
            pool.status === PoolStatus.FINISHED || pool.drawnNumbers
              ? PoolDrawStatus.FINISHED
              : PoolDrawStatus.SCHEDULED,
          drawnNumbers: pool.drawnNumbers,
          wonPrizeAmount: pool.wonPrizeAmount ?? 0,
          prizeDestination: DrawPrizeDestination.WALLET,
          resultNotes: pool.resultNotes,
          resultRecordedAt: pool.resultRecordedAt,
        },
      });
      await Promise.all([
        this.prisma.poolGame.updateMany({
          where: { poolId, drawId: null },
          data: { drawId: firstDraw.id },
        }),
        this.prisma.poolTicket.updateMany({
          where: { poolId, drawId: null },
          data: { drawId: firstDraw.id },
        }),
      ]);
      pool.draws.push(firstDraw);
    }

    if (pool.draws.length >= 50) {
      throw new BadRequestException(
        'O limite máximo é de 50 concursos por bolão.',
      );
    }

    const nextSeq =
      pool.draws.reduce((max, d) => Math.max(max, d.sequence), 0) + 1;

    const created = await this.prisma.poolDraw.create({
      data: {
        poolId,
        sequence: nextSeq,
        drawReference: dto.drawReference.trim().slice(0, 80),
        drawAt: dto.drawAt ? new Date(dto.drawAt) : null,
        estimatedPrize:
          dto.estimatedPrize !== undefined ? dto.estimatedPrize : null,
        status: PoolDrawStatus.SCHEDULED,
      },
    });

    await this.syncPoolPrizeFromDraws(poolId);
    return created;
  }

  async updateDraw(
    poolId: string,
    drawId: string,
    dto: UpdatePoolDrawDto,
    actor?: AppUser,
  ) {
    await this.ensureCanManagePool(poolId, actor);
    const [pool, draw] = await Promise.all([
      this.prisma.pool.findUnique({ where: { id: poolId } }),
      this.prisma.poolDraw.findFirst({ where: { id: drawId, poolId } }),
    ]);
    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }
    if (!draw) {
      throw new NotFoundException('Concurso não encontrado neste bolão.');
    }

    const nextRef =
      dto.drawReference !== undefined
        ? dto.drawReference.trim().slice(0, 80)
        : draw.drawReference;
    const nextDrawAt =
      dto.drawAt !== undefined
        ? dto.drawAt
          ? new Date(dto.drawAt)
          : null
        : draw.drawAt;
    let nextDrawnNumbers = draw.drawnNumbers;
    let nextResultRecordedAt = draw.resultRecordedAt;

    const centralMatch = await this.drawResultsService.findMatchingForPool(
      pool.lotteryType,
      nextRef,
    );
    if (centralMatch && centralMatch.drawnNumbers) {
      nextDrawnNumbers = centralMatch.drawnNumbers;
      nextResultRecordedAt = draw.resultRecordedAt || centralMatch.updatedAt;
    }

    const nextWonPrize =
      dto.wonPrizeAmount !== undefined
        ? Number(Math.max(0, dto.wonPrizeAmount).toFixed(2))
        : Number(draw.wonPrizeAmount || 0);
    const nextDestination = dto.prizeDestination ?? draw.prizeDestination;

    // Trava financeira: se reduzir o total liberado para a carteira (redução de valor ou troca WALLET -> REINVEST),
    // impede caso participantes já tenham sacado (PAID) ou usado o crédito em outro bolão.
    const previousDrawWalletContribution =
      draw.prizeDestination === DrawPrizeDestination.WALLET
        ? Number(draw.wonPrizeAmount || 0)
        : 0;
    const nextDrawWalletContribution =
      nextDestination === DrawPrizeDestination.WALLET ? nextWonPrize : 0;

    if (nextDrawWalletContribution < previousDrawWalletContribution) {
      const [allDraws, activeCreditUsages, paidWithdrawals] = await Promise.all(
        [
          this.prisma.poolDraw.findMany({
            where: { poolId },
            select: {
              id: true,
              wonPrizeAmount: true,
              prizeDestination: true,
            },
          }),
          this.prisma.prizeCreditUsage.findMany({
            where: {
              sourcePoolId: poolId,
              targetParticipation: {
                paymentStatus: {
                  in: [PaymentStatus.PENDING, PaymentStatus.CONFIRMED],
                },
              },
            },
            select: { amount: true },
          }),
          this.prisma.prizeWithdrawalRequest.findMany({
            where: {
              sourcePoolId: poolId,
              status: WithdrawalStatus.PAID,
            },
            select: { amount: true },
          }),
        ],
      );

      const otherDrawsWalletTotal = allDraws
        .filter(
          (d) =>
            d.id !== draw.id &&
            d.prizeDestination === DrawPrizeDestination.WALLET,
        )
        .reduce((sum, d) => sum + Number(d.wonPrizeAmount || 0), 0);
      const nextPoolWalletTotal = Number(
        (otherDrawsWalletTotal + nextDrawWalletContribution).toFixed(2),
      );
      const committedTotal = Number(
        (
          activeCreditUsages.reduce((s, u) => s + Number(u.amount || 0), 0) +
          paidWithdrawals.reduce((s, w) => s + Number(w.amount || 0), 0)
        ).toFixed(2),
      );

      if (committedTotal > nextPoolWalletTotal + 0.001) {
        throw new BadRequestException(
          `Não é possível reduzir ou reinvestir este prêmio porque R$ ${committedTotal.toFixed(2).replace('.', ',')} já foram utilizados em outros bolões ou pagos via saque PIX.`,
        );
      }
    }

    const hasResultRecorded =
      Boolean(nextDrawnNumbers?.trim()) || nextWonPrize > 0;
    const nextStatus = hasResultRecorded
      ? PoolDrawStatus.FINISHED
      : nextDrawAt && new Date() >= nextDrawAt
        ? PoolDrawStatus.AWAITING_RESULT
        : PoolDrawStatus.SCHEDULED;

    const updated = await this.prisma.poolDraw.update({
      where: { id: drawId },
      data: {
        drawReference: nextRef,
        drawAt: nextDrawAt,
        ...(dto.estimatedPrize !== undefined
          ? { estimatedPrize: dto.estimatedPrize }
          : {}),
        status: nextStatus,
        drawnNumbers: nextDrawnNumbers,
        wonPrizeAmount: nextWonPrize,
        prizeDestination: nextDestination,
        ...(dto.resultNotes !== undefined
          ? { resultNotes: dto.resultNotes?.trim() || null }
          : {}),
        resultRecordedAt:
          nextStatus === PoolDrawStatus.FINISHED
            ? nextResultRecordedAt || new Date()
            : null,
      },
    });

    await this.syncPoolPrizeFromDraws(poolId);
    return updated;
  }

  async removeDraw(poolId: string, drawId: string, actor?: AppUser) {
    await this.ensureCanManagePool(poolId, actor);
    const draws = await this.prisma.poolDraw.findMany({
      where: { poolId },
      orderBy: { sequence: 'asc' },
    });
    const target = draws.find((d) => d.id === drawId);
    if (!target) {
      throw new NotFoundException('Concurso não encontrado neste bolão.');
    }
    if (draws.length <= 1) {
      throw new BadRequestException(
        'O bolão precisa manter pelo menos 1 concurso.',
      );
    }
    if (
      Number(target.wonPrizeAmount || 0) > 0 &&
      target.prizeDestination === DrawPrizeDestination.WALLET
    ) {
      throw new BadRequestException(
        'Zere ou altere o prêmio liberado deste concurso antes de excluí-lo.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.poolGame.deleteMany({ where: { poolId, drawId } });
      await tx.poolTicket.deleteMany({ where: { poolId, drawId } });
      await tx.poolDraw.delete({ where: { id: drawId } });
    });

    await this.syncPoolPrizeFromDraws(poolId);
    return { deleted: true };
  }

  async copyDrawGames(
    poolId: string,
    targetDrawId: string,
    dto: CopyDrawGamesDto,
    actor?: AppUser,
  ) {
    await this.ensureCanManagePool(poolId, actor);
    const [draws, sourceGames] = await Promise.all([
      this.prisma.poolDraw.findMany({
        where: { poolId },
        orderBy: { sequence: 'asc' },
      }),
      this.prisma.poolGame.findMany({
        where: { poolId, drawId: dto.sourceDrawId },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const sourceDraw = draws.find((d) => d.id === dto.sourceDrawId);
    const targetDraw = draws.find((d) => d.id === targetDrawId);
    if (!sourceDraw || !targetDraw) {
      throw new NotFoundException(
        'Concurso de origem ou destino não encontrado neste bolão.',
      );
    }
    if (sourceGames.length === 0) {
      throw new BadRequestException(
        'O concurso de origem não possui jogos cadastrados para copiar.',
      );
    }

    const mode = dto.targetMode || 'SINGLE';
    const targetDraws =
      mode === 'ALL_REMAINING'
        ? draws.filter(
            (d) =>
              d.id !== sourceDraw.id &&
              d.sequence >= targetDraw.sequence &&
              d.status !== PoolDrawStatus.FINISHED,
          )
        : targetDraw.id === sourceDraw.id
          ? []
          : [targetDraw];

    if (targetDraws.length === 0) {
      throw new BadRequestException(
        'Não há concursos pendentes de destino para aplicar a Teimosinha.',
      );
    }

    let copiedCount = 0;
    for (const dest of targetDraws) {
      const existingDestGames = await this.prisma.poolGame.findMany({
        where: { poolId, drawId: dest.id },
        select: { numbers: true },
      });
      const existingNumbersSet = new Set(
        existingDestGames.map((g) => g.numbers.trim()),
      );
      const toCreate = sourceGames
        .filter((g) => !existingNumbersSet.has(g.numbers.trim()))
        .map((g) => ({
          poolId,
          drawId: dest.id,
          label: g.label,
          numbers: g.numbers,
        }));

      if (toCreate.length > 0) {
        await this.prisma.poolGame.createMany({ data: toCreate });
        copiedCount += toCreate.length;
      }
    }

    return {
      copiedCount,
      affectedDrawsCount: targetDraws.length,
      message:
        copiedCount > 0
          ? `${copiedCount} jogo(s) copiado(s) para ${targetDraws.length} concurso(s) no modo Teimosinha.`
          : 'Os jogos selecionados já estavam cadastrados no(s) concurso(s) de destino.',
    };
  }

  async addGame(poolId: string, dto: CreatePoolGameDto, actor?: AppUser) {
    await this.ensureCanManagePool(poolId, actor);
    const existing = await this.prisma.pool.findUnique({
      where: { id: poolId },
    });
    if (!existing) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    let resolvedDrawId: string | null = null;
    if (dto.drawId) {
      const draw = await this.prisma.poolDraw.findFirst({
        where: { id: dto.drawId, poolId },
        select: { id: true },
      });
      if (!draw) {
        throw new BadRequestException(
          'Concurso informado não pertence a este bolão.',
        );
      }
      resolvedDrawId = draw.id;
    }

    const normalizedNumbers = await this.validateAndNormalizeGameNumbers(
      existing.lotteryType,
      dto.numbers,
    );

    return this.prisma.poolGame.create({
      data: {
        poolId,
        drawId: resolvedDrawId,
        label: dto.label.trim(),
        numbers: normalizedNumbers,
      },
    });
  }

  async updateGame(
    poolId: string,
    gameId: string,
    dto: CreatePoolGameDto,
    actor?: AppUser,
  ) {
    await this.ensureCanManagePool(poolId, actor);
    const [pool, game] = await Promise.all([
      this.prisma.pool.findUnique({ where: { id: poolId } }),
      this.prisma.poolGame.findFirst({ where: { id: gameId, poolId } }),
    ]);
    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }
    if (!game) {
      throw new NotFoundException('Jogo não encontrado neste bolão.');
    }

    let nextDrawId = game.drawId;
    if (dto.drawId !== undefined) {
      if (dto.drawId) {
        const draw = await this.prisma.poolDraw.findFirst({
          where: { id: dto.drawId, poolId },
          select: { id: true },
        });
        if (!draw) {
          throw new BadRequestException(
            'Concurso informado não pertence a este bolão.',
          );
        }
        nextDrawId = draw.id;
      } else {
        nextDrawId = null;
      }
    }

    const normalizedNumbers = await this.validateAndNormalizeGameNumbers(
      pool.lotteryType,
      dto.numbers,
    );

    return this.prisma.poolGame.update({
      where: { id: gameId },
      data: {
        drawId: nextDrawId,
        label: dto.label.trim(),
        numbers: normalizedNumbers,
      },
    });
  }

  async removeGame(poolId: string, gameId: string, actor?: AppUser) {
    await this.ensureCanManagePool(poolId, actor);
    const game = await this.prisma.poolGame.findFirst({
      where: { id: gameId, poolId },
    });
    if (!game) {
      throw new NotFoundException('Jogo não encontrado neste bolão.');
    }
    await this.prisma.poolGame.delete({ where: { id: gameId } });
    return { deleted: true };
  }

  async addTicket(
    poolId: string,
    title: string,
    file: Express.Multer.File,
    actor?: AppUser,
    drawId?: string,
  ) {
    await this.ensureCanManagePool(poolId, actor);
    const existing = await this.prisma.pool.findUnique({
      where: { id: poolId },
    });
    if (!existing) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    let resolvedDrawId: string | null = null;
    if (drawId) {
      const draw = await this.prisma.poolDraw.findFirst({
        where: { id: drawId, poolId },
        select: { id: true },
      });
      if (!draw) {
        throw new BadRequestException(
          'Concurso informado não pertence a este bolão.',
        );
      }
      resolvedDrawId = draw.id;
    }

    return this.prisma.poolTicket.create({
      data: {
        poolId,
        drawId: resolvedDrawId,
        title: title?.trim() || file.originalname,
        fileUrl: `/uploads/tickets/${file.filename}`,
        mimeType: file.mimetype,
      },
    });
  }

  async removeTicket(poolId: string, ticketId: string, actor?: AppUser) {
    await this.ensureCanManagePool(poolId, actor);
    const ticket = await this.prisma.poolTicket.findFirst({
      where: { id: ticketId, poolId },
    });
    if (!ticket) {
      throw new NotFoundException('Bilhete não encontrado neste bolão.');
    }
    await this.prisma.poolTicket.delete({ where: { id: ticketId } });
    return { deleted: true };
  }

  async recordResult(poolId: string, dto: RecordResultDto, actor?: AppUser) {
    await this.ensureCanManagePool(poolId, actor);
    const existing = await this.prisma.pool.findUnique({
      where: { id: poolId },
    });
    if (!existing) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    const centralResult = await this.drawResultsService.findMatchingForPool(
      existing.lotteryType,
      existing.drawReference,
    );
    const effectiveDrawnNumbers =
      centralResult?.drawnNumbers || existing.drawnNumbers;

    if (!effectiveDrawnNumbers?.trim()) {
      throw new BadRequestException(
        'O resultado deste concurso ainda não foi lançado na Central de Resultados. Cadastre as dezenas na Central de Resultados primeiro.',
      );
    }

    const nextWonPrizeAmount =
      dto.wonPrizeAmount !== undefined
        ? dto.wonPrizeAmount > 0
          ? Number(dto.wonPrizeAmount.toFixed(2))
          : null
        : existing.wonPrizeAmount;

    return this.prisma.pool.update({
      where: { id: poolId },
      data: {
        drawnNumbers: effectiveDrawnNumbers,
        resultNotes:
          dto.resultNotes !== undefined
            ? dto.resultNotes.trim() || null
            : existing.resultNotes,
        wonPrizeAmount: nextWonPrizeAmount,
        resultRecordedAt: existing.resultRecordedAt || new Date(),
        status: PoolStatus.FINISHED,
      },
    });
  }

  async sendResultEmails(poolId: string, actor?: AppUser, drawId?: string) {
    await this.ensureCanManagePool(poolId, actor);
    await this.expireOverduePendingParticipations(poolId);

    const pool = await this.prisma.pool.findUnique({
      where: { id: poolId },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
            displayName: true,
            email: true,
            receiveEmails: true,
          },
        },
        draws: { orderBy: { sequence: 'asc' } },
        games: { orderBy: { createdAt: 'asc' } },
        participations: {
          where: { paymentStatus: PaymentStatus.CONFIRMED },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                displayName: true,
                email: true,
                receiveEmails: true,
              },
            },
          },
        },
      },
    });

    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    const targetDraw = drawId
      ? pool.draws.find((d) => d.id === drawId) || null
      : null;
    if (drawId && !targetDraw) {
      throw new NotFoundException('Concurso não encontrado neste bolão.');
    }

    let rawDrawnNumbers = targetDraw
      ? targetDraw.drawnNumbers
      : pool.drawnNumbers;
    if (targetDraw && !rawDrawnNumbers?.trim()) {
      const centralMatch = await this.drawResultsService.findMatchingForPool(
        pool.lotteryType,
        targetDraw.drawReference,
      );
      if (centralMatch?.drawnNumbers) {
        rawDrawnNumbers = centralMatch.drawnNumbers;
      }
    }

    const drawnNumbersList = parseNormalizedNumbers(rawDrawnNumbers);
    if (drawnNumbersList.length === 0) {
      throw new BadRequestException(
        'Registre o resultado do sorteio na Central de Resultados antes de enviar o e-mail de resultado.',
      );
    }

    const scopedGames = targetDraw
      ? pool.games.filter((g) => g.drawId === targetDraw.id)
      : pool.games;

    const drawnSet = new Set(drawnNumbersList);
    const gamesWithHits = scopedGames
      .map((g) => {
        const numbersList = parseNormalizedNumbers(g.numbers);
        const matchedNumbers = numbersList.filter((n) => drawnSet.has(n));
        return {
          label: g.label,
          numbersList,
          matchedNumbers,
          hitsCount: matchedNumbers.length,
        };
      })
      .sort((a, b) => b.numbersList.length - a.numbersList.length);
    const bestHitsCount = gamesWithHits.reduce(
      (max, g) => Math.max(max, g.hitsCount),
      0,
    );

    const confirmedUserIds = new Set(pool.participations.map((p) => p.userId));
    const totalQuotas = pool.participations.reduce(
      (sum, p) => sum + p.quotas,
      0,
    );
    const totalRaised = Number(
      (totalQuotas * Number(pool.quotaPrice)).toFixed(2),
    );

    const rawWonPrize = targetDraw
      ? Number(targetDraw.wonPrizeAmount || 0)
      : pool.wonPrizeAmount !== null && pool.wonPrizeAmount !== undefined
        ? Number(pool.wonPrizeAmount)
        : 0;
    const isReinvested = Boolean(
      targetDraw &&
        rawWonPrize > 0 &&
        targetDraw.prizeDestination === DrawPrizeDestination.REINVEST,
    );
    const wonPrizeAmount = rawWonPrize > 0 ? rawWonPrize : null;
    const hasDistributablePrize = Boolean(
      wonPrizeAmount !== null &&
        wonPrizeAmount > 0 &&
        !isReinvested &&
        totalQuotas > 0,
    );
    const prizePerQuota = hasDistributablePrize
      ? Number((wonPrizeAmount! / totalQuotas).toFixed(2))
      : null;

    const composedResultNotes = targetDraw
      ? [
          `Série de Bolões — Concurso #${targetDraw.sequence} de ${pool.draws.length} (${targetDraw.drawReference}).`,
          isReinvested && wonPrizeAmount
            ? `Prêmio de R$ ${wonPrizeAmount.toFixed(2).replace('.', ',')} reinvestido automaticamente no caixa para os próximos concursos da série.`
            : wonPrizeAmount
              ? `Prêmio de R$ ${wonPrizeAmount.toFixed(2).replace('.', ',')} liberado para a carteira / rateio dos participantes.`
              : null,
          targetDraw.resultNotes?.trim() || null,
        ]
          .filter(Boolean)
          .join(' ')
      : pool.resultNotes;

    // Destinatários: participantes confirmados + organizador (criador) do bolão que optaram por receber e-mails
    const recipients = new Map<string, { nome: string; quotas: number }>();
    for (const p of pool.participations) {
      if (!p.user?.email || p.user.receiveEmails === false) continue;
      const key = p.user.email.toLowerCase();
      const prev = recipients.get(key);
      if (prev) {
        prev.quotas += p.quotas;
      } else {
        recipients.set(key, {
          nome: p.user.displayName?.trim() || p.user.name,
          quotas: p.quotas,
        });
      }
    }
    if (pool.createdBy?.email && pool.createdBy.receiveEmails !== false) {
      const key = pool.createdBy.email.toLowerCase();
      if (!recipients.has(key)) {
        recipients.set(key, {
          nome: pool.createdBy.displayName?.trim() || pool.createdBy.name,
          quotas: 0,
        });
      }
    }

    const results = await Promise.allSettled(
      Array.from(recipients.entries()).map(([email, info]) => {
        const recipientPrizeShare =
          hasDistributablePrize && info.quotas > 0
            ? Number(((wonPrizeAmount! * info.quotas) / totalQuotas).toFixed(2))
            : null;
        return this.mailService.enviarResultadoBolao({
          para: email,
          nomeDestinatario: info.nome,
          poolId: pool.id,
          poolName: targetDraw
            ? `${pool.name} — Concurso #${targetDraw.sequence} (${targetDraw.drawReference})`
            : pool.name,
          lotteryType: pool.lotteryType,
          drawReference: targetDraw
            ? targetDraw.drawReference
            : pool.drawReference,
          drawAt: targetDraw?.drawAt || pool.drawAt,
          drawnNumbersList,
          resultNotes: composedResultNotes,
          bestHitsCount,
          totalParticipants: confirmedUserIds.size,
          totalQuotas,
          totalRaised,
          wonPrizeAmount,
          prizePerQuota,
          recipientQuotas: info.quotas,
          recipientPrizeShare,
          games: gamesWithHits,
        });
      }),
    );

    const sent = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.filter((r) => r.status === 'rejected').length;

    return { sent, failed };
  }

  async revertPrize(
    poolId: string,
    actor: AppUser,
    drawId?: string,
    reason?: string,
  ) {
    await this.ensureCanManagePool(poolId, actor);
    const pool = await this.prisma.pool.findUnique({
      where: { id: poolId },
      include: {
        draws: { orderBy: { sequence: 'asc' } },
      },
    });
    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    const targetDraw = drawId
      ? pool.draws.find((d) => d.id === drawId) || null
      : null;
    if (drawId && !targetDraw) {
      throw new NotFoundException('Concurso não encontrado neste bolão.');
    }

    const previousPrize = targetDraw
      ? Number(targetDraw.wonPrizeAmount || 0)
      : Number(pool.wonPrizeAmount || 0);

    const nextWalletPrizeTotal = targetDraw
      ? Number(
          pool.draws
            .filter(
              (d) =>
                d.id !== targetDraw.id &&
                d.prizeDestination === DrawPrizeDestination.WALLET,
            )
            .reduce((sum, d) => sum + Number(d.wonPrizeAmount || 0), 0)
            .toFixed(2),
        )
      : 0;

    // Verifica se já houve créditos utilizados em outros bolões ou saques já pagos
    const [activeCreditUsages, paidWithdrawals] = await Promise.all([
      this.prisma.prizeCreditUsage.findMany({
        where: {
          sourcePoolId: poolId,
          targetParticipation: {
            paymentStatus: {
              in: [PaymentStatus.PENDING, PaymentStatus.CONFIRMED],
            },
          },
        },
        select: { amount: true },
      }),
      this.prisma.prizeWithdrawalRequest.findMany({
        where: {
          sourcePoolId: poolId,
          status: WithdrawalStatus.PAID,
        },
        select: { amount: true },
      }),
    ]);

    const usedCreditsTotal = Number(
      activeCreditUsages
        .reduce((sum, u) => sum + Number(u.amount || 0), 0)
        .toFixed(2),
    );
    const paidWithdrawalsTotal = Number(
      paidWithdrawals
        .reduce((sum, w) => sum + Number(w.amount || 0), 0)
        .toFixed(2),
    );
    const committedTotal = Number(
      (usedCreditsTotal + paidWithdrawalsTotal).toFixed(2),
    );

    if (committedTotal > nextWalletPrizeTotal + 0.001) {
      throw new BadRequestException(
        `Não é possível estornar este prêmio porque R$ ${committedTotal.toFixed(2).replace('.', ',')} já foram utilizados em outros bolões ou pagos via saque PIX.`,
      );
    }

    // Cancela solicitações de saque ainda pendentes caso o novo saldo liberado seja menor
    const cancelledPendingRes =
      await this.prisma.prizeWithdrawalRequest.updateMany({
        where: {
          sourcePoolId: poolId,
          status: WithdrawalStatus.PENDING,
        },
        data: {
          status: WithdrawalStatus.CANCELLED,
          processedById: actor.id,
          processedAt: new Date(),
          adminNotes:
            reason?.trim() ||
            'Estornado automaticamente pelo organizador (correção de premiação).',
        },
      });

    let reopenedDraw = false;

    if (targetDraw) {
      const hasDrawnNumbers = Boolean(targetDraw.drawnNumbers?.trim());
      const nextStatus = hasDrawnNumbers
        ? PoolDrawStatus.FINISHED
        : targetDraw.drawAt && new Date() >= targetDraw.drawAt
          ? PoolDrawStatus.AWAITING_RESULT
          : PoolDrawStatus.SCHEDULED;
      reopenedDraw = !hasDrawnNumbers;

      await this.prisma.poolDraw.update({
        where: { id: targetDraw.id },
        data: {
          wonPrizeAmount: 0,
          prizeDestination: DrawPrizeDestination.WALLET,
          status: nextStatus,
          resultRecordedAt: hasDrawnNumbers
            ? targetDraw.resultRecordedAt || new Date()
            : null,
        },
      });

      await this.syncPoolPrizeFromDraws(poolId);
    } else {
      await this.prisma.$transaction(async (tx) => {
        await tx.pool.update({
          where: { id: poolId },
          data: {
            wonPrizeAmount: null,
          },
        });
        await tx.poolParticipation.updateMany({
          where: { poolId },
          data: {
            prizePaidAt: null,
            prizePaidById: null,
          },
        });
      });
    }

    await this.prisma.auditLog.create({
      data: {
        tableName: targetDraw ? 'pool_draws' : 'pools',
        recordId: targetDraw ? targetDraw.id : poolId,
        action: AuditAction.UPDATE,
        actorId: actor.id,
        actorName: actor.displayName?.trim() || actor.name,
        actorEmail: actor.email,
        previousData: {
          wonPrizeAmount: previousPrize,
          status: targetDraw ? targetDraw.status : pool.status,
        },
        newData: {
          wonPrizeAmount: 0,
          revertedByOrganizer: true,
          reopenedDraw,
          cancelledPendingWithdrawals: cancelledPendingRes.count,
          reason: reason?.trim() || null,
        },
        changedFields: ['wonPrizeAmount', ...(reopenedDraw ? ['status', 'resultRecordedAt'] : [])],
      },
    });

    return {
      reverted: true,
      reopenedDraw,
      cancelledPendingWithdrawals: cancelledPendingRes.count,
      message: targetDraw
        ? reopenedDraw
          ? `Prêmio do Concurso #${targetDraw.sequence} (${targetDraw.drawReference}) estornado e concurso reaberto como pendente.`
          : `Prêmio do Concurso #${targetDraw.sequence} (${targetDraw.drawReference}) estornado e removido da carteira dos participantes.`
        : 'Prêmio do bolão estornado e removido da carteira dos participantes.',
    };
  }

  async updatePrizePayout(
    poolId: string,
    targetUserId: string,
    paid: boolean,
    actor: AppUser,
  ) {
    await this.ensureCanManagePool(poolId, actor);
    const adminId = actor.id;
    const pool = await this.prisma.pool.findUnique({
      where: { id: poolId },
      select: { id: true, wonPrizeAmount: true },
    });

    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    if (!pool.wonPrizeAmount || Number(pool.wonPrizeAmount) <= 0) {
      throw new BadRequestException(
        'Registre o valor do prêmio recebido pelo bolão antes de controlar os pagamentos.',
      );
    }

    const confirmedEntries = await this.prisma.poolParticipation.findMany({
      where: {
        poolId,
        userId: targetUserId,
        paymentStatus: PaymentStatus.CONFIRMED,
      },
      select: { id: true },
    });

    if (confirmedEntries.length === 0) {
      throw new NotFoundException(
        'Nenhuma participação confirmada encontrada para este cotista neste bolão.',
      );
    }

    const paidAt = paid ? new Date() : null;

    for (const entry of confirmedEntries) {
      await this.prisma.poolParticipation.update({
        where: { id: entry.id },
        data: {
          prizePaidAt: paidAt,
          prizePaidById: paid ? adminId : null,
        },
      });
    }

    return {
      userId: targetUserId,
      paid,
      prizePaidAt: paidAt ? paidAt.toISOString() : null,
    };
  }

  /**
   * Permite exclusivamente ao ADMIN retroceder/ajustar o status de um bolão na linha do tempo.
   */
  async adminSetPoolStatus(
    poolId: string,
    dto: AdminRewindPoolStatusDto,
    admin: AppUser,
  ) {
    const pool = await this.prisma.pool.findUnique({ where: { id: poolId } });
    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }
    if (pool.status === PoolStatus.CANCELLED) {
      throw new BadRequestException(
        'Não é possível alterar a linha do tempo de um bolão cancelado.',
      );
    }

    const now = new Date();
    const previousEffectiveStatus = computeEffectivePoolStatus(pool, now);

    // Proteção de integridade financeira ao sair de FINISHED
    if (previousEffectiveStatus === 'FINISHED') {
      const [usedCreditsCount, withdrawalsCount] = await Promise.all([
        this.prisma.prizeCreditUsage.count({ where: { sourcePoolId: poolId } }),
        this.prisma.prizeWithdrawalRequest.count({
          where: { sourcePoolId: poolId },
        }),
      ]);
      if (usedCreditsCount > 0 || withdrawalsCount > 0) {
        throw new BadRequestException(
          'Este bolão já possui créditos de prêmio utilizados ou solicitações de saque na Carteira e não pode ser reaberto.',
        );
      }
    }

    let nextStatus: PoolStatus = pool.status;
    let nextParticipantsValidatedAt: Date | null = pool.participantsValidatedAt;
    let nextJoinDeadlineAt: Date = pool.joinDeadlineAt;
    let nextDrawnNumbers: string | null = pool.drawnNumbers;
    let nextResultRecordedAt: Date | null = pool.resultRecordedAt;

    if (dto.targetStatus === 'OPEN') {
      if (now >= pool.drawAt) {
        throw new BadRequestException(
          'O horário do sorteio já passou. Para reabrir inscrições, altere primeiro a data do sorteio do bolão.',
        );
      }

      if (dto.newJoinDeadlineAt) {
        const parsed = new Date(dto.newJoinDeadlineAt);
        if (Number.isNaN(parsed.getTime())) {
          throw new BadRequestException(
            'Informe uma data/hora válida para o novo prazo de ingresso.',
          );
        }
        nextJoinDeadlineAt = parsed;
      } else if (pool.joinDeadlineAt <= now) {
        // Padrão prático: +30 min, respeitando o limite antes do sorteio
        const plus30m = new Date(now.getTime() + 30 * 60 * 1000);
        const maxBeforeDraw = new Date(pool.drawAt.getTime() - 60 * 1000);
        nextJoinDeadlineAt =
          plus30m < maxBeforeDraw ? plus30m : maxBeforeDraw;
      }

      if (nextJoinDeadlineAt <= now) {
        throw new BadRequestException(
          'O novo prazo limite de ingresso precisa estar no futuro para manter o bolão Aberto.',
        );
      }
      if (nextJoinDeadlineAt >= pool.drawAt) {
        throw new BadRequestException(
          'O prazo limite de ingresso deve ser anterior ao horário do sorteio.',
        );
      }

      nextStatus = PoolStatus.OPEN;
      nextParticipantsValidatedAt = null;
      nextDrawnNumbers = null;
      nextResultRecordedAt = null;
    } else if (dto.targetStatus === 'VALIDATING_PARTICIPANTS') {
      if (now >= pool.drawAt) {
        throw new BadRequestException(
          'O horário do sorteio já passou; não é possível voltar para Validando Participantes.',
        );
      }

      nextStatus = PoolStatus.CLOSED;
      nextParticipantsValidatedAt = null;
      nextDrawnNumbers = null;
      nextResultRecordedAt = null;

      // Garante janela de validação PIX ativa (+1h) caso a janela anterior já tenha expirado
      const currentValidationDeadline = getPaymentConfirmationDeadline(
        pool.joinDeadlineAt,
      );
      if (now > currentValidationDeadline) {
        nextJoinDeadlineAt = now;
      }
    } else if (dto.targetStatus === 'AWAITING_DRAW') {
      if (now >= pool.drawAt) {
        throw new BadRequestException(
          'O horário do sorteio já passou; o estágio anterior disponível é Aguardando Resultado.',
        );
      }
      nextStatus = PoolStatus.CLOSED;
      nextParticipantsValidatedAt = now;
      nextDrawnNumbers = null;
      nextResultRecordedAt = null;
    } else if (dto.targetStatus === 'AWAITING_RESULT') {
      if (now <= pool.drawAt) {
        throw new BadRequestException(
          'O sorteio ainda não aconteceu; o estágio adequado é Aguardando Sorteio.',
        );
      }
      nextStatus = PoolStatus.CLOSED;
      nextDrawnNumbers = null;
      nextResultRecordedAt = null;
    }

    const updated = await this.prisma.pool.update({
      where: { id: poolId },
      data: {
        status: nextStatus,
        participantsValidatedAt: nextParticipantsValidatedAt,
        joinDeadlineAt: nextJoinDeadlineAt,
        drawnNumbers: nextDrawnNumbers,
        resultRecordedAt: nextResultRecordedAt,
      },
    });

    const newEffectiveStatus = computeEffectivePoolStatus(updated, new Date());

    await this.prisma.auditLog.create({
      data: {
        tableName: 'Pool',
        recordId: pool.id,
        action: AuditAction.UPDATE,
        actorId: admin.id,
        actorName: admin.displayName?.trim() || admin.name,
        actorEmail: admin.email,
        previousData: {
          effectiveStatus: previousEffectiveStatus,
          status: pool.status,
          joinDeadlineAt: pool.joinDeadlineAt.toISOString(),
          participantsValidatedAt:
            pool.participantsValidatedAt?.toISOString() || null,
        },
        newData: {
          effectiveStatus: newEffectiveStatus,
          status: updated.status,
          joinDeadlineAt: updated.joinDeadlineAt.toISOString(),
          participantsValidatedAt:
            updated.participantsValidatedAt?.toISOString() || null,
          adminRewindReason: dto.reason?.trim() || null,
        },
        changedFields: ['effectiveStatus', 'status', 'joinDeadlineAt'],
      },
    });

    return {
      pool: updated,
      previousEffectiveStatus,
      effectiveStatus: newEffectiveStatus,
      message: `Status do bolão "${pool.name}" atualizado com sucesso!`,
    };
  }
}
