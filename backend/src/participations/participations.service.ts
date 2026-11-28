import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PaymentStatus, PoolStatus } from '@prisma/client';
import {
  getPaymentConfirmationDeadline,
  PAYMENT_CONFIRMATION_GRACE_MS,
} from '../pools/pools.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateParticipationDto } from './dto/create-participation.dto';

@Injectable()
export class ParticipationsService {
  constructor(private prisma: PrismaService) {}

  private async expireOverduePendingParticipations(poolId?: string) {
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

  async create(
    poolId: string,
    userId: string,
    dto: CreateParticipationDto,
    receipt?: Express.Multer.File,
  ) {
    await this.expireOverduePendingParticipations(poolId);

    const pool = await this.prisma.pool.findUnique({ where: { id: poolId } });
    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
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

    const participation = await this.prisma.poolParticipation.create({
      data: {
        poolId,
        userId,
        quotas: dto.quotas,
        totalAmount,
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

    return {
      ...participation,
      totalAmount: Number(participation.totalAmount),
      serviceFeeApplied: Number(participation.serviceFeeApplied),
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
          },
        },
      },
    });

    return list.map((item) => ({
      ...item,
      totalAmount: Number(item.totalAmount),
      pool: {
        ...item.pool,
        quotaPrice: Number(item.pool.quotaPrice),
        paymentConfirmationDeadlineAt: getPaymentConfirmationDeadline(
          item.pool.joinDeadlineAt,
        ).toISOString(),
      },
    }));
  }

  async updateStatus(
    id: string,
    status: PaymentStatus,
    adminId: string,
  ) {
    const existing = await this.prisma.poolParticipation.findUnique({
      where: { id },
      include: { pool: true },
    });
    if (!existing) {
      throw new NotFoundException('Participação não encontrada.');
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

    const updated = await this.prisma.poolParticipation.update({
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

    return {
      ...updated,
      totalAmount: Number(updated.totalAmount),
    };
  }
}
