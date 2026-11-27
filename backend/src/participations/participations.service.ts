import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PaymentStatus, PoolStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateParticipationDto } from './dto/create-participation.dto';

@Injectable()
export class ParticipationsService {
  constructor(private prisma: PrismaService) {}

  async create(
    poolId: string,
    userId: string,
    dto: CreateParticipationDto,
    receipt?: Express.Multer.File,
  ) {
    const pool = await this.prisma.pool.findUnique({ where: { id: poolId } });
    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }
    if (pool.status !== PoolStatus.OPEN) {
      throw new BadRequestException(
        'Este bolão não está mais aberto para novas participações.',
      );
    }

    const totalAmount = Number(pool.quotaPrice) * dto.quotas;

    const participation = await this.prisma.poolParticipation.create({
      data: {
        poolId,
        userId,
        quotas: dto.quotas,
        totalAmount,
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
    };
  }

  async findPending() {
    const list = await this.prisma.poolParticipation.findMany({
      where: { paymentStatus: PaymentStatus.PENDING },
      orderBy: { createdAt: 'asc' },
      include: {
        user: { select: { id: true, name: true, email: true } },
        pool: {
          select: {
            id: true,
            name: true,
            lotteryType: true,
            drawReference: true,
            quotaPrice: true,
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
    });
    if (!existing) {
      throw new NotFoundException('Participação não encontrada.');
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
