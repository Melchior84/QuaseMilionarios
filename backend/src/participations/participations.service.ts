import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApprovalStatus,
  AppUser,
  PaymentStatus,
  PoolStatus,
  Prisma,
  UserRole,
  WithdrawalStatus,
} from '@prisma/client';
import {
  getPaymentConfirmationDeadline,
  PAYMENT_CONFIRMATION_GRACE_MS,
} from '../pools/pools.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminCreateParticipationDto } from './dto/admin-create-participation.dto';
import { CreateParticipationDto } from './dto/create-participation.dto';

export const REGRET_WINDOW_MS = 72 * 60 * 60 * 1000;
export const REGRET_CLOSING_BUFFER_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class ParticipationsService {
  constructor(private prisma: PrismaService) {}

  private async expireOverduePendingParticipations(
    poolId?: string,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    const cutoff = new Date(Date.now() - PAYMENT_CONFIRMATION_GRACE_MS);
    await db.poolParticipation.updateMany({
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

  async lockUserForBalanceMutation(
    tx: Prisma.TransactionClient,
    userId: string,
  ) {
    await tx.$queryRaw`SELECT id FROM app_users WHERE id = ${userId} FOR UPDATE`;
  }

  async getAvailablePrizeCredits(
    userId: string,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    await this.expireOverduePendingParticipations(undefined, db);

    const [wonPools, refundedParticipations] = await Promise.all([
      db.pool.findMany({
        where: {
          wonPrizeAmount: { gt: 0 },
          participations: {
            some: {
              userId,
              paymentStatus: PaymentStatus.CONFIRMED,
            },
          },
        },
        orderBy: [{ drawAt: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          name: true,
          lotteryType: true,
          drawReference: true,
          drawAt: true,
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
      db.poolParticipation.findMany({
        where: {
          userId,
          paymentStatus: PaymentStatus.REFUNDED,
          refundCreditAmount: { gt: 0 },
          refundCreditPaidAt: null,
        },
        orderBy: [{ refundedAt: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          poolId: true,
          refundCreditAmount: true,
          refundedAt: true,
          pool: {
            select: {
              id: true,
              name: true,
              lotteryType: true,
              drawReference: true,
              drawAt: true,
            },
          },
        },
      }),
    ]);

    const poolMetaMap = new Map<
      string,
      {
        sourcePoolId: string;
        poolName: string;
        lotteryType: string;
        drawReference: string;
        sortDate: Date;
        prizeShare: number;
        refundCreditAmount: number;
      }
    >();

    for (const pool of wonPools) {
      const wonPrizeAmount = Number(pool.wonPrizeAmount || 0);
      if (wonPrizeAmount <= 0) continue;

      const totalConfirmedQuotas = pool.participations.reduce(
        (sum, p) => sum + p.quotas,
        0,
      );
      if (totalConfirmedQuotas <= 0) continue;

      const userEntries = pool.participations.filter(
        (p) => p.userId === userId,
      );
      if (userEntries.length === 0) continue;

      const alreadyPaidViaPix = userEntries.every((p) => Boolean(p.prizePaidAt));
      if (alreadyPaidViaPix) continue;

      const userQuotas = userEntries.reduce((sum, p) => sum + p.quotas, 0);
      const prizeShare = Number(
        ((wonPrizeAmount * userQuotas) / totalConfirmedQuotas).toFixed(2),
      );
      if (prizeShare <= 0) continue;

      poolMetaMap.set(pool.id, {
        sourcePoolId: pool.id,
        poolName: pool.name,
        lotteryType: pool.lotteryType,
        drawReference: pool.drawReference,
        sortDate: pool.drawAt,
        prizeShare,
        refundCreditAmount: 0,
      });
    }

    for (const refund of refundedParticipations) {
      const amount = Number(refund.refundCreditAmount || 0);
      if (amount <= 0) continue;
      const existing = poolMetaMap.get(refund.poolId);
      if (existing) {
        existing.refundCreditAmount = Number(
          (existing.refundCreditAmount + amount).toFixed(2),
        );
      } else {
        poolMetaMap.set(refund.poolId, {
          sourcePoolId: refund.pool.id,
          poolName: refund.pool.name,
          lotteryType: refund.pool.lotteryType,
          drawReference: refund.pool.drawReference,
          sortDate: refund.refundedAt || refund.pool.drawAt,
          prizeShare: 0,
          refundCreditAmount: amount,
        });
      }
    }

    const sourcePoolIds = Array.from(poolMetaMap.keys());
    if (sourcePoolIds.length === 0) {
      return { totalAvailable: 0, sources: [] };
    }

    const [activeUsages, pendingWithdrawals] = await Promise.all([
      db.prizeCreditUsage.findMany({
        where: {
          userId,
          sourcePoolId: { in: sourcePoolIds },
          targetParticipation: {
            paymentStatus: {
              in: [PaymentStatus.PENDING, PaymentStatus.CONFIRMED],
            },
          },
        },
        select: {
          sourcePoolId: true,
          amount: true,
        },
      }),
      db.prizeWithdrawalRequest.findMany({
        where: {
          userId,
          sourcePoolId: { in: sourcePoolIds },
          status: WithdrawalStatus.PENDING,
        },
        select: {
          sourcePoolId: true,
          amount: true,
        },
      }),
    ]);

    const usedBySourcePool = new Map<string, number>();
    for (const usage of activeUsages) {
      const prev = usedBySourcePool.get(usage.sourcePoolId) || 0;
      usedBySourcePool.set(
        usage.sourcePoolId,
        Number((prev + Number(usage.amount)).toFixed(2)),
      );
    }
    const pendingWithdrawalBySourcePool = new Map<string, number>();
    for (const req of pendingWithdrawals) {
      const prev = pendingWithdrawalBySourcePool.get(req.sourcePoolId) || 0;
      pendingWithdrawalBySourcePool.set(
        req.sourcePoolId,
        Number((prev + Number(req.amount)).toFixed(2)),
      );
    }

    const sources: Array<{
      sourcePoolId: string;
      poolName: string;
      lotteryType: string;
      drawReference: string;
      creditKind: 'PRIZE' | 'REFUND' | 'MIXED';
      prizeShare: number;
      refundCreditAmount: number;
      usedAmount: number;
      pendingWithdrawalAmount: number;
      availableAmount: number;
    }> = [];

    const orderedPools = Array.from(poolMetaMap.values()).sort(
      (a, b) => a.sortDate.getTime() - b.sortDate.getTime(),
    );

    for (const item of orderedPools) {
      const totalGross = Number(
        (item.prizeShare + item.refundCreditAmount).toFixed(2),
      );
      const usedAmount = usedBySourcePool.get(item.sourcePoolId) || 0;
      const pendingWithdrawalAmount =
        pendingWithdrawalBySourcePool.get(item.sourcePoolId) || 0;
      const availableAmount = Math.max(
        0,
        Number(
          (totalGross - usedAmount - pendingWithdrawalAmount).toFixed(2),
        ),
      );

      if (availableAmount > 0) {
        const creditKind: 'PRIZE' | 'REFUND' | 'MIXED' =
          item.prizeShare > 0 && item.refundCreditAmount > 0
            ? 'MIXED'
            : item.refundCreditAmount > 0
              ? 'REFUND'
              : 'PRIZE';
        sources.push({
          sourcePoolId: item.sourcePoolId,
          poolName: item.poolName,
          lotteryType: item.lotteryType,
          drawReference: item.drawReference,
          creditKind,
          prizeShare: item.prizeShare,
          refundCreditAmount: item.refundCreditAmount,
          usedAmount,
          pendingWithdrawalAmount,
          availableAmount,
        });
      }
    }

    const totalAvailable = Number(
      sources.reduce((sum, s) => sum + s.availableAmount, 0).toFixed(2),
    );

    return {
      totalAvailable,
      sources,
    };
  }

  async create(
    poolId: string,
    userId: string,
    dto: CreateParticipationDto,
    receipt?: Express.Multer.File,
  ) {
    await this.expireOverduePendingParticipations(poolId);

    const pool = await this.prisma.pool.findUnique({
      where: { id: poolId },
      include: {
        allowedGroups: { select: { groupId: true } },
      },
    });
    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    // Valida pertencimento ao grupo caso o bolão seja restrito a um ou mais grupos específicos
    const poolAllowedGroupIds =
      pool.allowedGroups.length > 0
        ? pool.allowedGroups.map((g) => g.groupId)
        : pool.groupId
          ? [pool.groupId]
          : [];

    if (poolAllowedGroupIds.length > 0 && pool.createdById !== userId) {
      const requester = await this.prisma.appUser.findUnique({
        where: { id: userId },
        select: { role: true },
      });
      if (requester?.role !== UserRole.ADMIN) {
        const membership = await this.prisma.userGroup.findFirst({
          where: {
            userId,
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
    if (pool.status !== PoolStatus.OPEN) {
      throw new BadRequestException(
        'Este bolão não está mais aberto para novas participações.',
      );
    }

    const now = new Date();
    if (now > pool.joinDeadlineAt) {
      throw new BadRequestException(
        'O prazo limite para ingressar neste bolão já foi encerrado.',
      );
    }

    if (!pool.allowMultipleQuotas) {
      if (dto.quotas > 1) {
        throw new BadRequestException(
          'Este bolão permite apenas 1 cota única por participante.',
        );
      }

      const existingActive = await this.prisma.poolParticipation.findFirst({
        where: {
          poolId,
          userId,
          paymentStatus: {
            in: [PaymentStatus.PENDING, PaymentStatus.CONFIRMED],
          },
        },
      });

      if (existingActive) {
        throw new BadRequestException(
          'Este bolão é de cota única e você já possui uma participação ativa ou pendente nele.',
        );
      }
    }

    const unitFee = pool.hasServiceFee ? Number(pool.serviceFee) : 0;
    const requiresFeeAck = Boolean(
      pool.hasServiceFee && pool.showServiceFeeToParticipants && unitFee > 0,
    );
    if (requiresFeeAck && !dto.serviceFeeAcknowledged) {
      throw new BadRequestException(
        'É obrigatório confirmar ciência do rateio de custos operacionais antes de registrar sua participação.',
      );
    }

    const unitPrice = Number((Number(pool.quotaPrice) + unitFee).toFixed(2));
    const totalAmount = Number((unitPrice * dto.quotas).toFixed(2));
    const serviceFeeApplied = Number((unitFee * dto.quotas).toFixed(2));
    const feeAcknowledged = requiresFeeAck
      ? true
      : Boolean(dto.serviceFeeAcknowledged);

    const participation = await this.prisma.$transaction(async (tx) => {
      await this.lockUserForBalanceMutation(tx, userId);

      const regretCountInPool = await tx.poolParticipation.count({
        where: {
          poolId,
          userId,
          paymentStatus: PaymentStatus.REFUNDED,
        },
      });
      if (regretCountInPool >= 2) {
        throw new BadRequestException(
          'Você já solicitou arrependimento 2 vezes neste bolão e não pode mais retornar a ele (nem via PIX, nem usando créditos da carteira).',
        );
      }

      if (!pool.allowMultipleQuotas) {
        const existingActive = await tx.poolParticipation.findFirst({
          where: {
            poolId,
            userId,
            paymentStatus: {
              in: [PaymentStatus.PENDING, PaymentStatus.CONFIRMED],
            },
          },
        });

        if (existingActive) {
          throw new BadRequestException(
            'Este bolão é de cota única e você já possui uma participação ativa ou pendente nele.',
          );
        }
      }

      const creditAllocations: Array<{ sourcePoolId: string; amount: number }> =
        [];
      let prizeCreditUsed = 0;

      if (dto.usePrizeCredit) {
        const availableCredits = await this.getAvailablePrizeCredits(
          userId,
          tx,
        );
        if (availableCredits.totalAvailable <= 0) {
          throw new BadRequestException(
            'Você não possui créditos de prêmios disponíveis para utilizar no momento.',
          );
        }

        let remainingToCover = totalAmount;
        for (const source of availableCredits.sources) {
          if (remainingToCover <= 0) break;
          const take = Number(
            Math.min(source.availableAmount, remainingToCover).toFixed(2),
          );
          if (take > 0) {
            creditAllocations.push({
              sourcePoolId: source.sourcePoolId,
              amount: take,
            });
            remainingToCover = Number((remainingToCover - take).toFixed(2));
          }
        }

        prizeCreditUsed = Number(
          creditAllocations
            .reduce((sum, item) => sum + item.amount, 0)
            .toFixed(2),
        );
      }

      const createdParticipation = await tx.poolParticipation.create({
        data: {
          poolId,
          userId,
          quotas: dto.quotas,
          totalAmount,
          prizeCreditUsed,
          serviceFeeApplied,
          serviceFeeAcknowledged: feeAcknowledged,
          serviceFeeAcknowledgedAt: feeAcknowledged ? now : null,
          notes: dto.notes?.trim() || null,
          receiptUrl: receipt ? `/uploads/receipts/${receipt.filename}` : null,
          paymentStatus: PaymentStatus.PENDING,
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      });

      const createdUsages: Array<{
        id: string;
        sourcePoolId: string;
        amount: Prisma.Decimal;
        sourcePool: {
          id: string;
          name: string;
          lotteryType: string;
          drawReference: string;
        };
      }> = [];

      for (const alloc of creditAllocations) {
        const usage = await tx.prizeCreditUsage.create({
          data: {
            userId,
            sourcePoolId: alloc.sourcePoolId,
            targetParticipationId: createdParticipation.id,
            amount: alloc.amount,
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
        createdUsages.push(usage);
      }

      return {
        ...createdParticipation,
        prizeCreditUsages: createdUsages,
      };
    });

    const mappedCreditUsed = Number(participation.prizeCreditUsed);
    const mappedTotal = Number(participation.totalAmount);

    return {
      ...participation,
      totalAmount: mappedTotal,
      prizeCreditUsed: mappedCreditUsed,
      pixAmountDue: Math.max(
        0,
        Number((mappedTotal - mappedCreditUsed).toFixed(2)),
      ),
      serviceFeeApplied: Number(participation.serviceFeeApplied),
      prizeCreditUsages: participation.prizeCreditUsages.map((u) => ({
        id: u.id,
        sourcePoolId: u.sourcePoolId,
        amount: Number(u.amount),
        sourcePool: u.sourcePool,
      })),
    };
  }

  async findPending() {
    await this.expireOverduePendingParticipations();

    const list = await this.prisma.poolParticipation.findMany({
      where: { paymentStatus: PaymentStatus.PENDING },
      orderBy: { createdAt: 'asc' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            displayName: true,
            email: true,
            whatsappPhone: true,
          },
        },
        pool: {
          select: {
            id: true,
            name: true,
            lotteryType: true,
            drawReference: true,
            quotaPrice: true,
            joinDeadlineAt: true,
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
    });

    return list.map((item) => {
      const totalAmount = Number(item.totalAmount);
      const prizeCreditUsed = Number(item.prizeCreditUsed);
      return {
        ...item,
        totalAmount,
        prizeCreditUsed,
        pixAmountDue: Math.max(
          0,
          Number((totalAmount - prizeCreditUsed).toFixed(2)),
        ),
        prizeCreditUsages: item.prizeCreditUsages.map((u) => ({
          id: u.id,
          sourcePoolId: u.sourcePoolId,
          amount: Number(u.amount),
          isCrossOrganizer: u.sourcePool.createdById !== item.pool.createdById,
          settledAt: u.settledAt ? u.settledAt.toISOString() : null,
          sourcePool: {
            id: u.sourcePool.id,
            name: u.sourcePool.name,
            lotteryType: u.sourcePool.lotteryType,
            drawReference: u.sourcePool.drawReference,
            createdBy: u.sourcePool.createdBy,
          },
        })),
        pool: {
          ...item.pool,
          quotaPrice: Number(item.pool.quotaPrice),
          paymentConfirmationDeadlineAt: getPaymentConfirmationDeadline(
            item.pool.joinDeadlineAt,
          ).toISOString(),
        },
      };
    });
  }

  async updateStatus(
    id: string,
    status: PaymentStatus,
    actor: AppUser,
  ) {
    const adminId = actor.id;
    const existing = await this.prisma.poolParticipation.findUnique({
      where: { id },
      include: {
        pool: true,
        prizeCreditUsages: true,
      },
    });
    if (!existing) {
      throw new NotFoundException('Participação não encontrada.');
    }
    if (
      actor.role !== UserRole.ADMIN &&
      existing.pool.createdById !== actor.id
    ) {
      throw new ForbiddenException(
        'Apenas o organizador deste bolão ou um administrador pode alterar o status deste pagamento.',
      );
    }

    if (existing.paymentStatus === PaymentStatus.REFUNDED) {
      throw new BadRequestException(
        'Participações estornadas por direito ao arrependimento não podem ter seu status alterado.',
      );
    }

    const confirmationDeadline = getPaymentConfirmationDeadline(
      existing.pool.joinDeadlineAt,
    );
    const now = new Date();

    if (
      (status === PaymentStatus.CONFIRMED || status === PaymentStatus.PENDING) &&
      now > confirmationDeadline
    ) {
      if (existing.paymentStatus === PaymentStatus.PENDING) {
        await this.prisma.poolParticipation.update({
          where: { id },
          data: { paymentStatus: PaymentStatus.EXPIRED },
        });
      }
      throw new BadRequestException(
        'O prazo limite de 1 hora após o fechamento do bolão para confirmar pagamentos já expirou.',
      );
    }

    const wasInactive =
      existing.paymentStatus === PaymentStatus.REJECTED ||
      existing.paymentStatus === PaymentStatus.EXPIRED;
    const becomingActive =
      status === PaymentStatus.PENDING || status === PaymentStatus.CONFIRMED;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (
        wasInactive &&
        becomingActive &&
        existing.prizeCreditUsages.length > 0
      ) {
        await this.lockUserForBalanceMutation(tx, existing.userId);
        const currentCredits = await this.getAvailablePrizeCredits(
          existing.userId,
          tx,
        );
        const availByPool = new Map(
          currentCredits.sources.map((s) => [s.sourcePoolId, s.availableAmount]),
        );
        for (const usage of existing.prizeCreditUsages) {
          const needed = Number(usage.amount);
          const available = availByPool.get(usage.sourcePoolId) || 0;
          if (available + 0.001 < needed) {
            throw new BadRequestException(
              'Não é possível reativar esta participação porque o crédito de prêmio originalmente usado já foi consumido em outro bolão ou marcado como pago.',
            );
          }
        }
      }

      return tx.poolParticipation.update({
        where: { id },
        data: {
          paymentStatus: status,
          confirmedById: status === PaymentStatus.PENDING ? null : adminId,
          confirmedAt: status === PaymentStatus.PENDING ? null : new Date(),
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
          confirmedBy: { select: { id: true, name: true } },
        },
      });
    });

    const totalAmount = Number(updated.totalAmount);
    const prizeCreditUsed = Number(updated.prizeCreditUsed);

    return {
      ...updated,
      totalAmount,
      prizeCreditUsed,
      pixAmountDue: Math.max(
        0,
        Number((totalAmount - prizeCreditUsed).toFixed(2)),
      ),
    };
  }

  async withdrawByRegret(id: string, userId: string, reason?: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockUserForBalanceMutation(tx, userId);

      const existing = await tx.poolParticipation.findUnique({
        where: { id },
        include: {
          pool: {
            select: {
              id: true,
              name: true,
              status: true,
              joinDeadlineAt: true,
            },
          },
        },
      });

      if (!existing) {
        throw new NotFoundException('Participação não encontrada.');
      }

      if (existing.userId !== userId) {
        throw new ForbiddenException(
          'Você só pode exercer o direito ao arrependimento para suas próprias participações.',
        );
      }

      if (existing.paymentStatus !== PaymentStatus.CONFIRMED) {
        throw new BadRequestException(
          'O direito ao arrependimento só pode ser exercido em participações com pagamento confirmado.',
        );
      }

      if (existing.pool.status !== PoolStatus.OPEN) {
        throw new BadRequestException(
          'Este bolão não está mais aberto para desistências.',
        );
      }

      const now = new Date();
      const regretDeadline = new Date(
        existing.createdAt.getTime() + REGRET_WINDOW_MS,
      );
      if (now > regretDeadline) {
        throw new BadRequestException(
          'O prazo de 72 horas a partir do registro do pagamento para exercer o direito ao arrependimento já expirou.',
        );
      }

      const closingCutoff = new Date(
        existing.pool.joinDeadlineAt.getTime() - REGRET_CLOSING_BUFFER_MS,
      );
      if (now >= closingCutoff) {
        throw new BadRequestException(
          'O direito ao arrependimento deve ser solicitado com mais de 24 horas de antecedência do fechamento do bolão.',
        );
      }

      const totalAmount = Number(existing.totalAmount);
      const prizeCreditUsed = Number(existing.prizeCreditUsed || 0);
      const pixPaidAmount = Math.max(
        0,
        Number((totalAmount - prizeCreditUsed).toFixed(2)),
      );

      const updated = await tx.poolParticipation.update({
        where: { id },
        data: {
          paymentStatus: PaymentStatus.REFUNDED,
          refundedAt: now,
          refundReason: reason?.trim() || null,
          refundCreditAmount: pixPaidAmount,
        },
      });

      return {
        id: updated.id,
        poolId: updated.poolId,
        poolName: existing.pool.name,
        paymentStatus: updated.paymentStatus,
        refundedAt: now.toISOString(),
        refundedTotalAmount: totalAmount,
        returnedPreviousCredits: prizeCreditUsed,
        newWalletCreditAmount: pixPaidAmount,
      };
    });
  }

  async attachReceipt(
    id: string,
    userId: string,
    receipt: Express.Multer.File,
  ) {
    const existing = await this.prisma.poolParticipation.findUnique({
      where: { id },
      select: { id: true, userId: true, paymentStatus: true },
    });

    if (!existing) {
      throw new NotFoundException('Participação não encontrada.');
    }

    if (existing.userId !== userId) {
      throw new ForbiddenException(
        'Você só pode anexar comprovantes às suas próprias participações.',
      );
    }

    if (existing.paymentStatus !== PaymentStatus.PENDING) {
      throw new BadRequestException(
        'Só é possível anexar comprovante enquanto o pagamento estiver aguardando confirmação.',
      );
    }

    const updated = await this.prisma.poolParticipation.update({
      where: { id },
      data: {
        receiptUrl: `/uploads/receipts/${receipt.filename}`,
      },
    });

    return {
      id: updated.id,
      receiptUrl: updated.receiptUrl,
    };
  }

  async createManualByAdmin(
    poolId: string,
    actor: AppUser,
    dto: AdminCreateParticipationDto,
  ) {
    const adminId = actor.id;
    const pool = await this.prisma.pool.findUnique({ where: { id: poolId } });
    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }
    if (actor.role !== UserRole.ADMIN && pool.createdById !== actor.id) {
      throw new ForbiddenException(
        'Apenas o organizador deste bolão ou um administrador pode incluir participantes manualmente.',
      );
    }
    if (
      pool.status === PoolStatus.FINISHED ||
      pool.status === PoolStatus.CANCELLED
    ) {
      throw new BadRequestException(
        'Não é possível incluir participantes em um bolão encerrado ou cancelado.',
      );
    }

    const targetUser = await this.prisma.appUser.findUnique({
      where: { id: dto.userId },
      select: {
        id: true,
        name: true,
        displayName: true,
        email: true,
        approvalStatus: true,
        deletedAt: true,
      },
    });
    if (!targetUser || targetUser.deletedAt) {
      throw new NotFoundException('Participante selecionado não encontrado.');
    }
    if (targetUser.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new BadRequestException(
        'Este usuário ainda não está aprovado no sistema. Aprove o cadastro dele antes de incluí-lo no bolão.',
      );
    }

    const effectiveQuotas = pool.allowMultipleQuotas ? dto.quotas : 1;
    if (!pool.allowMultipleQuotas && dto.quotas > 1) {
      throw new BadRequestException(
        'Este bolão permite apenas 1 cota única por participante.',
      );
    }

    const unitFee = pool.hasServiceFee ? Number(pool.serviceFee) : 0;
    const unitPrice = Number((Number(pool.quotaPrice) + unitFee).toFixed(2));
    const totalAmount = Number((unitPrice * effectiveQuotas).toFixed(2));
    const serviceFeeApplied = Number((unitFee * effectiveQuotas).toFixed(2));
    const desiredStatus =
      dto.paymentStatus === 'PENDING'
        ? PaymentStatus.PENDING
        : PaymentStatus.CONFIRMED;
    const now = new Date();

    const created = await this.prisma.$transaction(async (tx) => {
      if (!pool.allowMultipleQuotas) {
        const existingActive = await tx.poolParticipation.findFirst({
          where: {
            poolId,
            userId: targetUser.id,
            paymentStatus: {
              in: [PaymentStatus.PENDING, PaymentStatus.CONFIRMED],
            },
          },
        });
        if (existingActive) {
          throw new BadRequestException(
            'Este bolão é de cota única e o participante selecionado já possui uma cota ativa ou pendente nele.',
          );
        }
      }

      return tx.poolParticipation.create({
        data: {
          poolId,
          userId: targetUser.id,
          quotas: effectiveQuotas,
          totalAmount,
          prizeCreditUsed: 0,
          serviceFeeApplied,
          serviceFeeAcknowledged: Boolean(pool.hasServiceFee && unitFee > 0),
          serviceFeeAcknowledgedAt:
            pool.hasServiceFee && unitFee > 0 ? now : null,
          notes:
            dto.notes?.trim() || 'Incluído manualmente pelo organizador.',
          paymentStatus: desiredStatus,
          confirmedById:
            desiredStatus === PaymentStatus.CONFIRMED ? adminId : null,
          confirmedAt: desiredStatus === PaymentStatus.CONFIRMED ? now : null,
        },
        include: {
          user: {
            select: { id: true, name: true, displayName: true, email: true },
          },
        },
      });
    });

    return {
      ...created,
      totalAmount: Number(created.totalAmount),
      prizeCreditUsed: Number(created.prizeCreditUsed),
      pixAmountDue: Number(created.totalAmount),
      serviceFeeApplied: Number(created.serviceFeeApplied),
    };
  }
}
