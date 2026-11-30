import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AppUser, PaymentStatus, WithdrawalStatus } from '@prisma/client';
import { ParticipationsService } from '../participations/participations.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWithdrawalDto } from './dto/create-withdrawal.dto';

export type WalletStatementType =
  | 'PRIZE_EARNED'
  | 'REFUND_CREDIT'
  | 'CREDIT_USED'
  | 'CREDIT_REFUNDED'
  | 'WITHDRAWAL_REQUESTED'
  | 'PRIZE_PAID';

export interface WalletStatementEntry {
  id: string;
  type: WalletStatementType;
  amount: number;
  direction: 'CREDIT' | 'DEBIT' | 'NEUTRAL';
  title: string;
  subtitle: string;
  statusLabel?: string;
  poolId?: string;
  poolName?: string;
  createdAt: string;
}

@Injectable()
export class WalletService {
  constructor(
    private prisma: PrismaService,
    private participationsService: ParticipationsService,
  ) {}

  async getMyWallet(user: AppUser) {
    const available = await this.participationsService.getAvailablePrizeCredits(
      user.id,
    );

    const [
      wonPools,
      refundedParticipations,
      allCreditUsages,
      withdrawalRequests,
      freshUser,
    ] = await Promise.all([
      this.prisma.pool.findMany({
        where: {
          wonPrizeAmount: { gt: 0 },
          participations: {
            some: {
              userId: user.id,
              paymentStatus: PaymentStatus.CONFIRMED,
            },
          },
        },
        orderBy: [{ resultRecordedAt: 'desc' }, { drawAt: 'desc' }],
        select: {
          id: true,
          name: true,
          lotteryType: true,
          drawReference: true,
          drawAt: true,
          resultRecordedAt: true,
          wonPrizeAmount: true,
          participations: {
            where: { paymentStatus: PaymentStatus.CONFIRMED },
            select: {
              userId: true,
              quotas: true,
              prizePaidAt: true,
            },
          },
        },
      }),
      this.prisma.poolParticipation.findMany({
        where: {
          userId: user.id,
          paymentStatus: PaymentStatus.REFUNDED,
          refundCreditAmount: { gt: 0 },
        },
        orderBy: [{ refundedAt: 'desc' }, { updatedAt: 'desc' }],
        select: {
          id: true,
          poolId: true,
          quotas: true,
          refundCreditAmount: true,
          refundedAt: true,
          refundCreditPaidAt: true,
          refundReason: true,
          updatedAt: true,
          pool: {
            select: {
              id: true,
              name: true,
              lotteryType: true,
              drawReference: true,
            },
          },
        },
      }),
      this.prisma.prizeCreditUsage.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: 'desc' },
          include: {
            sourcePool: {
              select: {
                id: true,
                name: true,
                lotteryType: true,
                drawReference: true,
              },
            },
            targetParticipation: {
              select: {
                id: true,
                paymentStatus: true,
                createdAt: true,
                updatedAt: true,
                pool: {
                  select: {
                    id: true,
                    name: true,
                    lotteryType: true,
                    drawReference: true,
                  },
                },
              },
            },
          },
        }),
        this.prisma.prizeWithdrawalRequest.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: 'desc' },
          include: {
            sourcePool: {
              select: {
                id: true,
                name: true,
                lotteryType: true,
                drawReference: true,
              },
            },
            processedBy: {
              select: {
                id: true,
                name: true,
                displayName: true,
              },
            },
          },
        }),
        this.prisma.appUser.findUnique({
          where: { id: user.id },
          select: { pixKey: true },
        }),
      ]);

    const statement: WalletStatementEntry[] = [];
    let totalEarned = 0;
    let totalWithdrawn = 0;

    // Map active credit usages per sourcePool to know net PIX transferred when marked paid
    const activeUsedBySourcePool = new Map<string, number>();
    for (const usage of allCreditUsages) {
      const st = usage.targetParticipation.paymentStatus;
      if (st === PaymentStatus.PENDING || st === PaymentStatus.CONFIRMED) {
        const prev = activeUsedBySourcePool.get(usage.sourcePoolId) || 0;
        activeUsedBySourcePool.set(
          usage.sourcePoolId,
          Number((prev + Number(usage.amount)).toFixed(2)),
        );
      }
    }

    for (const pool of wonPools) {
      const wonPrizeAmount = Number(pool.wonPrizeAmount || 0);
      if (wonPrizeAmount <= 0) continue;
      const totalConfirmedQuotas = pool.participations.reduce(
        (sum, p) => sum + p.quotas,
        0,
      );
      if (totalConfirmedQuotas <= 0) continue;
      const userEntries = pool.participations.filter(
        (p) => p.userId === user.id,
      );
      if (userEntries.length === 0) continue;

      const userQuotas = userEntries.reduce((sum, p) => sum + p.quotas, 0);
      const prizeShare = Number(
        ((wonPrizeAmount * userQuotas) / totalConfirmedQuotas).toFixed(2),
      );
      totalEarned = Number((totalEarned + prizeShare).toFixed(2));

      statement.push({
        id: `earned-${pool.id}`,
        type: 'PRIZE_EARNED',
        amount: prizeShare,
        direction: 'CREDIT',
        title: `Prêmio ganho — ${pool.name}`,
        subtitle: `${pool.lotteryType} • ${pool.drawReference} (${userQuotas} ${userQuotas === 1 ? 'cota' : 'cotas'})`,
        poolId: pool.id,
        poolName: pool.name,
        createdAt: (pool.resultRecordedAt || pool.drawAt).toISOString(),
      });

      const paidEntries = userEntries.filter((p) => Boolean(p.prizePaidAt));
      if (paidEntries.length === userEntries.length) {
        const latestPaidAt = paidEntries.reduce<Date>(
          (max, p) => (p.prizePaidAt! > max ? p.prizePaidAt! : max),
          paidEntries[0].prizePaidAt!,
        );
        const creditUsedFromPool = activeUsedBySourcePool.get(pool.id) || 0;
        const paidViaPixAmount = Math.max(
          0,
          Number((prizeShare - creditUsedFromPool).toFixed(2)),
        );
        if (paidViaPixAmount > 0) {
          totalWithdrawn = Number(
            (totalWithdrawn + paidViaPixAmount).toFixed(2),
          );
          statement.push({
            id: `paid-${pool.id}`,
            type: 'PRIZE_PAID',
            amount: paidViaPixAmount,
            direction: 'DEBIT',
            title: `Transferência PIX recebida — ${pool.name}`,
            subtitle: `${pool.lotteryType} • ${pool.drawReference}`,
            statusLabel: 'Transferido',
            poolId: pool.id,
            poolName: pool.name,
            createdAt: latestPaidAt.toISOString(),
          });
        }
      }
    }

    let totalUsedInCredits = 0;
    for (const usage of allCreditUsages) {
      const amount = Number(usage.amount);
      const st = usage.targetParticipation.paymentStatus;
      const targetPool = usage.targetParticipation.pool;

      if (st === PaymentStatus.PENDING || st === PaymentStatus.CONFIRMED) {
        totalUsedInCredits = Number((totalUsedInCredits + amount).toFixed(2));
        statement.push({
          id: `usage-${usage.id}`,
          type: 'CREDIT_USED',
          amount,
          direction: 'DEBIT',
          title: `Crédito usado em ${targetPool.name}`,
          subtitle: `Origem: ${usage.sourcePool.name} (${usage.sourcePool.drawReference})`,
          statusLabel:
            st === PaymentStatus.CONFIRMED
              ? 'Confirmado'
              : 'Aguardando confirmação',
          poolId: targetPool.id,
          poolName: targetPool.name,
          createdAt: usage.createdAt.toISOString(),
        });
      } else {
        statement.push({
          id: `refund-${usage.id}`,
          type: 'CREDIT_REFUNDED',
          amount,
          direction: 'NEUTRAL',
          title: `Crédito devolvido — ${targetPool.name}`,
          subtitle: `Participação ${
            st === PaymentStatus.REJECTED
              ? 'recusada'
              : st === PaymentStatus.REFUNDED
                ? 'estornada por arrependimento'
                : 'expirada'
          } • Origem: ${usage.sourcePool.name}`,
          statusLabel: 'Estornado',
          poolId: targetPool.id,
          poolName: targetPool.name,
          createdAt: usage.targetParticipation.updatedAt.toISOString(),
        });
      }
    }

    let totalRefundedCredits = 0;
    for (const refund of refundedParticipations) {
      const amount = Number(refund.refundCreditAmount || 0);
      if (amount <= 0) continue;
      totalRefundedCredits = Number((totalRefundedCredits + amount).toFixed(2));
      statement.push({
        id: `regret-refund-${refund.id}`,
        type: 'REFUND_CREDIT',
        amount,
        direction: 'CREDIT',
        title: `Estorno por arrependimento — ${refund.pool.name}`,
        subtitle: `${refund.pool.lotteryType} • ${refund.pool.drawReference} (${refund.quotas} ${refund.quotas === 1 ? 'cota' : 'cotas'})`,
        statusLabel: 'Crédito em carteira',
        poolId: refund.poolId,
        poolName: refund.pool.name,
        createdAt: (refund.refundedAt || refund.updatedAt).toISOString(),
      });

      if (refund.refundCreditPaidAt) {
        totalWithdrawn = Number((totalWithdrawn + amount).toFixed(2));
        statement.push({
          id: `regret-paid-${refund.id}`,
          type: 'PRIZE_PAID',
          amount,
          direction: 'DEBIT',
          title: `Saque PIX (arrependimento) — ${refund.pool.name}`,
          subtitle: `${refund.pool.lotteryType} • ${refund.pool.drawReference}`,
          statusLabel: 'Transferido',
          poolId: refund.poolId,
          poolName: refund.pool.name,
          createdAt: refund.refundCreditPaidAt.toISOString(),
        });
      }
    }

    let totalPendingWithdrawal = 0;
    for (const req of withdrawalRequests) {
      const amount = Number(req.amount);
      if (req.status === WithdrawalStatus.PENDING) {
        totalPendingWithdrawal = Number(
          (totalPendingWithdrawal + amount).toFixed(2),
        );
        statement.push({
          id: `withdraw-req-${req.id}`,
          type: 'WITHDRAWAL_REQUESTED',
          amount,
          direction: 'DEBIT',
          title: `Saque PIX solicitado — ${req.sourcePool.name}`,
          subtitle: `Chave PIX: ${req.pixKey}`,
          statusLabel: 'Aguardando PIX',
          poolId: req.sourcePoolId,
          poolName: req.sourcePool.name,
          createdAt: req.createdAt.toISOString(),
        });
      }
    }

    statement.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    return {
      pixKey: freshUser?.pixKey || null,
      summary: {
        totalAvailable: available.totalAvailable,
        totalEarned,
        totalRefundedCredits,
        totalUsedInCredits,
        totalPendingWithdrawal,
        totalWithdrawn,
      },
      availableSources: available.sources,
      withdrawalRequests: withdrawalRequests.map((r) => ({
        id: r.id,
        sourcePoolId: r.sourcePoolId,
        amount: Number(r.amount),
        pixKey: r.pixKey,
        notes: r.notes,
        adminNotes: r.adminNotes,
        status: r.status,
        processedAt: r.processedAt ? r.processedAt.toISOString() : null,
        processedBy: r.processedBy,
        sourcePool: r.sourcePool,
        createdAt: r.createdAt.toISOString(),
      })),
      statement,
    };
  }

  async createWithdrawalRequest(user: AppUser, dto: CreateWithdrawalDto) {
    return this.prisma.$transaction(async (tx) => {
      await this.participationsService.lockUserForBalanceMutation(tx, user.id);

      const freshUser = await tx.appUser.findUnique({
        where: { id: user.id },
        select: { id: true, pixKey: true },
      });

      const pixKey = (
        dto.pixKey?.trim() ||
        freshUser?.pixKey?.trim() ||
        ''
      ).trim();
      if (!pixKey) {
        throw new BadRequestException(
          'Informe sua chave PIX (ou cadastre em Meu Perfil) para solicitar o saque.',
        );
      }

      const available =
        await this.participationsService.getAvailablePrizeCredits(user.id, tx);
      if (available.totalAvailable <= 0 || available.sources.length === 0) {
        throw new BadRequestException(
          'Você não possui saldo de prêmios disponível para saque no momento.',
        );
      }

      const targetSources = dto.sourcePoolId
        ? available.sources.filter((s) => s.sourcePoolId === dto.sourcePoolId)
        : available.sources;

      if (targetSources.length === 0) {
        throw new BadRequestException(
          'Nenhum saldo disponível encontrado para o bolão selecionado.',
        );
      }

      // If user didn't have a pixKey saved on their profile yet, save it automatically for convenience
      if (!freshUser?.pixKey && pixKey) {
        await tx.appUser.update({
          where: { id: user.id },
          data: { pixKey },
        });
      }

      const created: Array<{
        id: string;
        userId: string;
        sourcePoolId: string;
        amount: number;
        pixKey: string;
        notes: string | null;
        status: WithdrawalStatus;
        createdAt: Date;
        sourcePool: {
          id: string;
          name: string;
          lotteryType: string;
          drawReference: string;
        };
      }> = [];
      for (const src of targetSources) {
        if (src.availableAmount <= 0) continue;
        const req = await tx.prizeWithdrawalRequest.create({
          data: {
            userId: user.id,
            sourcePoolId: src.sourcePoolId,
            amount: src.availableAmount,
            pixKey,
            notes: dto.notes?.trim() || null,
            status: WithdrawalStatus.PENDING,
          },
          include: {
            sourcePool: {
              select: {
                id: true,
                name: true,
                lotteryType: true,
                drawReference: true,
              },
            },
          },
        });
        created.push({
          ...req,
          amount: Number(req.amount),
        });
      }

      return {
        count: created.length,
        totalRequested: Number(
          created.reduce((s, r) => s + r.amount, 0).toFixed(2),
        ),
        requests: created,
      };
    });
  }

  async cancelMyWithdrawal(id: string, userId: string) {
    const existing = await this.prisma.prizeWithdrawalRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Solicitação de saque não encontrada.');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException(
        'Você não tem permissão para cancelar esta solicitação.',
      );
    }
    if (existing.status !== WithdrawalStatus.PENDING) {
      throw new BadRequestException(
        'Apenas solicitações pendentes podem ser canceladas.',
      );
    }

    const updated = await this.prisma.prizeWithdrawalRequest.update({
      where: { id },
      data: {
        status: WithdrawalStatus.CANCELLED,
        processedAt: new Date(),
      },
    });

    return {
      ...updated,
      amount: Number(updated.amount),
    };
  }

  async findAllAdminWithdrawals() {
    const list = await this.prisma.prizeWithdrawalRequest.findMany({
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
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
        sourcePool: {
          select: {
            id: true,
            name: true,
            lotteryType: true,
            drawReference: true,
            createdBy: {
              select: {
                id: true,
                name: true,
                displayName: true,
              },
            },
          },
        },
        processedBy: {
          select: {
            id: true,
            name: true,
            displayName: true,
          },
        },
      },
    });

    // Ensure PENDING always comes first
    const orderWeight: Record<WithdrawalStatus, number> = {
      PENDING: 0,
      PAID: 1,
      CANCELLED: 2,
    };

    return list
      .sort((a, b) => {
        const diff = orderWeight[a.status] - orderWeight[b.status];
        if (diff !== 0) return diff;
        return b.createdAt.getTime() - a.createdAt.getTime();
      })
      .map((item) => ({
        id: item.id,
        userId: item.userId,
        sourcePoolId: item.sourcePoolId,
        amount: Number(item.amount),
        pixKey: item.pixKey,
        notes: item.notes,
        adminNotes: item.adminNotes,
        status: item.status,
        processedAt: item.processedAt ? item.processedAt.toISOString() : null,
        createdAt: item.createdAt.toISOString(),
        user: item.user,
        sourcePool: item.sourcePool,
        processedBy: item.processedBy,
      }));
  }

  async markWithdrawalPaid(id: string, adminId: string, adminNotes?: string) {
    const existing = await this.prisma.prizeWithdrawalRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Solicitação de saque não encontrada.');
    }
    if (existing.status !== WithdrawalStatus.PENDING) {
      throw new BadRequestException(
        'Esta solicitação já foi processada anteriormente.',
      );
    }

    const now = new Date();

    const updated = await this.prisma.prizeWithdrawalRequest.update({
      where: { id },
      data: {
        status: WithdrawalStatus.PAID,
        processedById: adminId,
        processedAt: now,
        adminNotes: adminNotes?.trim() || null,
      },
    });

    // Also mark the user's confirmed participations in the source pool as prizePaid
    const confirmedEntries = await this.prisma.poolParticipation.findMany({
      where: {
        poolId: existing.sourcePoolId,
        userId: existing.userId,
        paymentStatus: PaymentStatus.CONFIRMED,
      },
      select: { id: true },
    });

    for (const entry of confirmedEntries) {
      await this.prisma.poolParticipation.update({
        where: { id: entry.id },
        data: {
          prizePaidAt: now,
          prizePaidById: adminId,
        },
      });
    }

    // Also mark any regret-refund credits from this source pool as paid via PIX
    const refundedEntries = await this.prisma.poolParticipation.findMany({
      where: {
        poolId: existing.sourcePoolId,
        userId: existing.userId,
        paymentStatus: PaymentStatus.REFUNDED,
        refundCreditAmount: { gt: 0 },
        refundCreditPaidAt: null,
      },
      select: { id: true },
    });

    for (const entry of refundedEntries) {
      await this.prisma.poolParticipation.update({
        where: { id: entry.id },
        data: {
          refundCreditPaidAt: now,
        },
      });
    }

    return {
      ...updated,
      amount: Number(updated.amount),
    };
  }

  async cancelWithdrawalByAdmin(
    id: string,
    adminId: string,
    adminNotes?: string,
  ) {
    const existing = await this.prisma.prizeWithdrawalRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Solicitação de saque não encontrada.');
    }
    if (existing.status !== WithdrawalStatus.PENDING) {
      throw new BadRequestException(
        'Apenas solicitações pendentes podem ser recusadas/canceladas.',
      );
    }

    const updated = await this.prisma.prizeWithdrawalRequest.update({
      where: { id },
      data: {
        status: WithdrawalStatus.CANCELLED,
        processedById: adminId,
        processedAt: new Date(),
        adminNotes: adminNotes?.trim() || null,
      },
    });

    return {
      ...updated,
      amount: Number(updated.amount),
    };
  }

  async findOrganizerSettlements() {
    const usages = await this.prisma.prizeCreditUsage.findMany({
      where: {
        targetParticipation: {
          paymentStatus: {
            in: [PaymentStatus.PENDING, PaymentStatus.CONFIRMED],
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            displayName: true,
            email: true,
          },
        },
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
                email: true,
                whatsappPhone: true,
                pixKey: true,
              },
            },
          },
        },
        targetParticipation: {
          select: {
            id: true,
            paymentStatus: true,
            pool: {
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
                    email: true,
                    whatsappPhone: true,
                    pixKey: true,
                  },
                },
              },
            },
          },
        },
        settledBy: {
          select: {
            id: true,
            name: true,
            displayName: true,
          },
        },
      },
    });

    const crossUsages = usages.filter(
      (u) => u.sourcePool.createdById !== u.targetParticipation.pool.createdById,
    );

    // Pending first, then settled (most recent first within each group)
    crossUsages.sort((a, b) => {
      const aPending = a.settledAt ? 1 : 0;
      const bPending = b.settledAt ? 1 : 0;
      if (aPending !== bPending) return aPending - bPending;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    const items = crossUsages.map((u) => ({
      id: u.id,
      amount: Number(u.amount),
      createdAt: u.createdAt.toISOString(),
      settledAt: u.settledAt ? u.settledAt.toISOString() : null,
      settledBy: u.settledBy,
      participationStatus: u.targetParticipation.paymentStatus,
      participant: u.user,
      fromOrganizer: u.sourcePool.createdBy,
      toOrganizer: u.targetParticipation.pool.createdBy,
      sourcePool: {
        id: u.sourcePool.id,
        name: u.sourcePool.name,
        lotteryType: u.sourcePool.lotteryType,
        drawReference: u.sourcePool.drawReference,
      },
      targetPool: {
        id: u.targetParticipation.pool.id,
        name: u.targetParticipation.pool.name,
        lotteryType: u.targetParticipation.pool.lotteryType,
        drawReference: u.targetParticipation.pool.drawReference,
      },
    }));

    const pairMap = new Map<
      string,
      {
        fromOrganizer: (typeof items)[number]['fromOrganizer'];
        toOrganizer: (typeof items)[number]['toOrganizer'];
        totalPendingAmount: number;
        itemsCount: number;
      }
    >();

    for (const item of items) {
      if (item.settledAt) continue;
      const key = `${item.fromOrganizer.id}__${item.toOrganizer.id}`;
      const existing = pairMap.get(key);
      if (existing) {
        existing.totalPendingAmount = Number(
          (existing.totalPendingAmount + item.amount).toFixed(2),
        );
        existing.itemsCount += 1;
      } else {
        pairMap.set(key, {
          fromOrganizer: item.fromOrganizer,
          toOrganizer: item.toOrganizer,
          totalPendingAmount: item.amount,
          itemsCount: 1,
        });
      }
    }

    const pendingPairs = Array.from(pairMap.values()).sort(
      (a, b) => b.totalPendingAmount - a.totalPendingAmount,
    );

    const totalPendingCount = items.filter((i) => !i.settledAt).length;
    const totalPendingAmount = Number(
      items
        .filter((i) => !i.settledAt)
        .reduce((sum, i) => sum + i.amount, 0)
        .toFixed(2),
    );

    return {
      totalPendingCount,
      totalPendingAmount,
      pendingPairs,
      items,
    };
  }

  async settleCreditUsage(id: string, settled: boolean, adminId: string) {
    const existing = await this.prisma.prizeCreditUsage.findUnique({
      where: { id },
      include: {
        sourcePool: { select: { createdById: true } },
        targetParticipation: {
          select: {
            pool: { select: { createdById: true } },
          },
        },
      },
    });
    if (!existing) {
      throw new NotFoundException('Registro de crédito não encontrado.');
    }
    if (
      existing.sourcePool.createdById ===
      existing.targetParticipation.pool.createdById
    ) {
      throw new BadRequestException(
        'Este crédito foi usado no mesmo organizador e não requer repasse entre organizadores.',
      );
    }

    const updated = await this.prisma.prizeCreditUsage.update({
      where: { id },
      data: {
        settledAt: settled ? new Date() : null,
        settledById: settled ? adminId : null,
      },
    });

    return {
      id: updated.id,
      settled: Boolean(updated.settledAt),
      settledAt: updated.settledAt ? updated.settledAt.toISOString() : null,
    };
  }

  async settleOrganizerPair(
    fromOrganizerId: string,
    toOrganizerId: string,
    adminId: string,
  ) {
    if (fromOrganizerId === toOrganizerId) {
      throw new BadRequestException(
        'Os organizadores de origem e destino devem ser diferentes.',
      );
    }

    const pendingUsages = await this.prisma.prizeCreditUsage.findMany({
      where: {
        settledAt: null,
        sourcePool: { createdById: fromOrganizerId },
        targetParticipation: {
          paymentStatus: {
            in: [PaymentStatus.PENDING, PaymentStatus.CONFIRMED],
          },
          pool: { createdById: toOrganizerId },
        },
      },
      select: { id: true, amount: true },
    });

    if (pendingUsages.length === 0) {
      throw new BadRequestException(
        'Não há repasses pendentes entre estes organizadores.',
      );
    }

    const now = new Date();
    for (const usage of pendingUsages) {
      await this.prisma.prizeCreditUsage.update({
        where: { id: usage.id },
        data: {
          settledAt: now,
          settledById: adminId,
        },
      });
    }

    return {
      settledCount: pendingUsages.length,
      settledAmount: Number(
        pendingUsages
          .reduce((sum, u) => sum + Number(u.amount), 0)
          .toFixed(2),
      ),
      settledAt: now.toISOString(),
    };
  }
}
