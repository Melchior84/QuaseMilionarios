import { Injectable, NotFoundException } from '@nestjs/common';
import { AppUser, PaymentStatus, PoolStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePoolGameDto } from './dto/create-pool-game.dto';
import { CreatePoolDto } from './dto/create-pool.dto';
import { UpdatePoolDto } from './dto/update-pool.dto';

@Injectable()
export class PoolsService {
  constructor(private prisma: PrismaService) {}

  async findAll(currentUser: AppUser, status?: PoolStatus) {
    const pools = await this.prisma.pool.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ status: 'asc' }, { drawAt: 'asc' }],
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        participations: {
          select: {
            id: true,
            userId: true,
            quotas: true,
            totalAmount: true,
            paymentStatus: true,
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

    return pools.map((pool) => {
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

      const { participations: _ignored, ...rest } = pool;

      return {
        ...rest,
        prizeAmount: Number(pool.prizeAmount),
        quotaPrice: Number(pool.quotaPrice),
        stats: {
          confirmedParticipantsCount: confirmedUserIds.size,
          confirmedEntriesCount: confirmed.length,
          confirmedQuotas,
          totalRaised,
          pendingPaymentsCount:
            currentUser.role === UserRole.ADMIN ? pendingCount : undefined,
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
    const pool = await this.prisma.pool.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        games: { orderBy: { createdAt: 'asc' } },
        tickets: { orderBy: { createdAt: 'desc' } },
        participations: {
          orderBy: { createdAt: 'desc' },
          include: {
            user: { select: { id: true, name: true, email: true } },
            confirmedBy: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    const mappedParticipations = pool.participations.map((p) => ({
      ...p,
      totalAmount: Number(p.totalAmount),
    }));

    const confirmedParticipants = mappedParticipations.filter(
      (p) => p.paymentStatus === PaymentStatus.CONFIRMED,
    );
    const myParticipations = mappedParticipations.filter(
      (p) => p.userId === currentUser.id,
    );
    const confirmedUserIds = new Set(confirmedParticipants.map((p) => p.userId));
    const confirmedQuotas = confirmedParticipants.reduce(
      (sum, p) => sum + p.quotas,
      0,
    );
    const totalRaised = confirmedParticipants.reduce(
      (sum, p) => sum + p.totalAmount,
      0,
    );

    const { participations: _raw, ...poolData } = pool;

    return {
      ...poolData,
      prizeAmount: Number(pool.prizeAmount),
      quotaPrice: Number(pool.quotaPrice),
      stats: {
        confirmedParticipantsCount: confirmedUserIds.size,
        confirmedEntriesCount: confirmedParticipants.length,
        confirmedQuotas,
        totalRaised,
        pendingPaymentsCount:
          currentUser.role === UserRole.ADMIN
            ? mappedParticipations.filter(
                (p) => p.paymentStatus === PaymentStatus.PENDING,
              ).length
            : undefined,
      },
      confirmedParticipants,
      myParticipations,
      allParticipations:
        currentUser.role === UserRole.ADMIN ? mappedParticipations : undefined,
    };
  }

  async create(dto: CreatePoolDto, adminId: string) {
    return this.prisma.pool.create({
      data: {
        name: dto.name.trim(),
        lotteryType: dto.lotteryType.trim(),
        drawReference: dto.drawReference.trim(),
        drawAt: new Date(dto.drawAt),
        prizeAmount: dto.prizeAmount,
        quotaPrice: dto.quotaPrice,
        pixPayload: dto.pixPayload.trim(),
        pixReceiverName: dto.pixReceiverName?.trim() || null,
        description: dto.description?.trim() || null,
        createdById: adminId,
      },
    });
  }

  async update(id: string, dto: UpdatePoolDto) {
    const existing = await this.prisma.pool.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    return this.prisma.pool.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.lotteryType !== undefined
          ? { lotteryType: dto.lotteryType.trim() }
          : {}),
        ...(dto.drawReference !== undefined
          ? { drawReference: dto.drawReference.trim() }
          : {}),
        ...(dto.drawAt !== undefined ? { drawAt: new Date(dto.drawAt) } : {}),
        ...(dto.prizeAmount !== undefined
          ? { prizeAmount: dto.prizeAmount }
          : {}),
        ...(dto.quotaPrice !== undefined ? { quotaPrice: dto.quotaPrice } : {}),
        ...(dto.pixPayload !== undefined
          ? { pixPayload: dto.pixPayload.trim() }
          : {}),
        ...(dto.pixReceiverName !== undefined
          ? { pixReceiverName: dto.pixReceiverName.trim() || null }
          : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() || null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
  }

  async remove(id: string) {
    const existing = await this.prisma.pool.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Bolão não encontrado.');
    }
    await this.prisma.pool.delete({ where: { id } });
    return { deleted: true };
  }

  async addGame(poolId: string, dto: CreatePoolGameDto) {
    const existing = await this.prisma.pool.findUnique({
      where: { id: poolId },
    });
    if (!existing) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    const normalizedNumbers = dto.numbers
      .split(/[\s,;|-]+/)
      .map((n) => n.trim())
      .filter(Boolean)
      .map((n) => (n.length === 1 && /^\d$/.test(n) ? `0${n}` : n))
      .join(' - ');

    return this.prisma.poolGame.create({
      data: {
        poolId,
        label: dto.label.trim(),
        numbers: normalizedNumbers || dto.numbers.trim(),
      },
    });
  }

  async removeGame(poolId: string, gameId: string) {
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
  ) {
    const existing = await this.prisma.pool.findUnique({
      where: { id: poolId },
    });
    if (!existing) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    return this.prisma.poolTicket.create({
      data: {
        poolId,
        title: title?.trim() || file.originalname,
        fileUrl: `/uploads/tickets/${file.filename}`,
        mimeType: file.mimetype,
      },
    });
  }

  async removeTicket(poolId: string, ticketId: string) {
    const ticket = await this.prisma.poolTicket.findFirst({
      where: { id: ticketId, poolId },
    });
    if (!ticket) {
      throw new NotFoundException('Bilhete não encontrado neste bolão.');
    }
    await this.prisma.poolTicket.delete({ where: { id: ticketId } });
    return { deleted: true };
  }
}
