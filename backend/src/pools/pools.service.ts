import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AppUser, PaymentStatus, PoolStatus, UserRole } from '@prisma/client';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePoolGameDto } from './dto/create-pool-game.dto';
import { CreatePoolDto } from './dto/create-pool.dto';
import { UpdatePoolDto } from './dto/update-pool.dto';

export const PAYMENT_CONFIRMATION_GRACE_MS = 60 * 60 * 1000; // 1 hora após o fechamento

export function getPaymentConfirmationDeadline(joinDeadlineAt: Date): Date {
  return new Date(joinDeadlineAt.getTime() + PAYMENT_CONFIRMATION_GRACE_MS);
}

@Injectable()
export class PoolsService {
  private readonly logger = new Logger(PoolsService.name);

  constructor(
    private prisma: PrismaService,
    private mailService: MailService,
  ) {}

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

  async findAll(currentUser: AppUser, status?: PoolStatus) {
    await this.expireOverduePendingParticipations();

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

    const now = new Date();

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
      const paymentConfirmationDeadlineAt = getPaymentConfirmationDeadline(
        pool.joinDeadlineAt,
      );
      const isJoinOpen =
        pool.status === PoolStatus.OPEN && now <= pool.joinDeadlineAt;

      const { participations: _ignored, ...rest } = pool;

      return {
        ...rest,
        prizeAmount: Number(pool.prizeAmount),
        quotaPrice: Number(pool.quotaPrice),
        paymentConfirmationDeadlineAt:
          paymentConfirmationDeadlineAt.toISOString(),
        isJoinOpen,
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
    await this.expireOverduePendingParticipations(id);

    const pool = await this.prisma.pool.findUnique({
      where: { id },
      include: {
        createdBy: {
          select: { id: true, name: true, displayName: true, email: true },
        },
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
              },
            },
            confirmedBy: { select: { id: true, name: true, displayName: true } },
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
    const isJoinOpen =
      pool.status === PoolStatus.OPEN && now <= pool.joinDeadlineAt;
    const isPaymentConfirmationOpen = now <= paymentConfirmationDeadlineAt;

    const { participations: _raw, ...poolData } = pool;

    return {
      ...poolData,
      prizeAmount: Number(pool.prizeAmount),
      quotaPrice: Number(pool.quotaPrice),
      paymentConfirmationDeadlineAt:
        paymentConfirmationDeadlineAt.toISOString(),
      isJoinOpen,
      isPaymentConfirmationOpen,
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
    const drawAt = new Date(dto.drawAt);
    const joinDeadlineAt = new Date(dto.joinDeadlineAt);
    this.validateDeadlines(drawAt, joinDeadlineAt);

    return this.prisma.pool.create({
      data: {
        name: dto.name.trim(),
        lotteryType: dto.lotteryType.trim(),
        drawReference: dto.drawReference.trim(),
        drawAt,
        joinDeadlineAt,
        allowMultipleQuotas: dto.allowMultipleQuotas ?? true,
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

    const nextDrawAt = dto.drawAt ? new Date(dto.drawAt) : existing.drawAt;
    const nextJoinDeadlineAt = dto.joinDeadlineAt
      ? new Date(dto.joinDeadlineAt)
      : existing.joinDeadlineAt;
    this.validateDeadlines(nextDrawAt, nextJoinDeadlineAt);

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

    if (
      existing.status !== PoolStatus.CLOSED &&
      dto.status === PoolStatus.CLOSED
    ) {
      this.sendClosingEmails(id).catch((err) => {
        this.logger.error(
          `Erro ao enviar e-mails de fechamento do bolão ${id}: ${err?.message || err}`,
        );
      });
    }

    return updated;
  }

  async sendClosingEmails(poolId: string) {
    await this.expireOverduePendingParticipations(poolId);

    const pool = await this.prisma.pool.findUnique({
      where: { id: poolId },
      include: {
        createdBy: {
          select: { id: true, name: true, displayName: true, email: true },
        },
        games: { orderBy: { createdAt: 'asc' } },
        tickets: { select: { id: true } },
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
              },
            },
          },
        },
      },
    });

    if (!pool) {
      throw new NotFoundException('Bolão não encontrado.');
    }

    const confirmedByUser = new Map<
      string,
      {
        email: string;
        nomeExibicao: string;
        nomeCadastro: string;
        cpf?: string | null;
        whatsappPhone?: string | null;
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
    const totalRaised = participantesDetalhados.reduce(
      (sum, part) => sum + part.valorTotal,
      0,
    );

    const resumoBase = {
      poolId: pool.id,
      poolName: pool.name,
      lotteryType: pool.lotteryType,
      drawReference: pool.drawReference,
      drawAt: pool.drawAt,
      joinDeadlineAt: pool.joinDeadlineAt,
      paymentConfirmationDeadlineAt: getPaymentConfirmationDeadline(
        pool.joinDeadlineAt,
      ),
      prizeAmount: Number(pool.prizeAmount),
      quotaPrice: Number(pool.quotaPrice),
      allowMultipleQuotas: pool.allowMultipleQuotas,
      description: pool.description,
      totalParticipants: participantesDetalhados.length,
      totalQuotas,
      totalRaised,
      games: pool.games.map((g) => ({ label: g.label, numbers: g.numbers })),
      ticketsCount: pool.tickets.length,
    };

    const admins = await this.prisma.appUser.findMany({
      where: { role: UserRole.ADMIN },
      select: { email: true, name: true, displayName: true },
    });

    const organizerRecipients = new Map<string, string>();
    if (pool.createdBy?.email) {
      organizerRecipients.set(
        pool.createdBy.email.toLowerCase(),
        pool.createdBy.displayName?.trim() || pool.createdBy.name,
      );
    }
    for (const adm of admins) {
      const key = adm.email.toLowerCase();
      if (!organizerRecipients.has(key)) {
        organizerRecipients.set(key, adm.displayName?.trim() || adm.name);
      }
    }

    const participantTasks = participantesDetalhados.map((part) =>
      this.mailService.enviarFechamentoParticipante({
        ...resumoBase,
        para: part.email,
        nomeParticipante: part.nomeExibicao,
        minhasCotas: part.cotas,
        meuValorPago: part.valorTotal,
        participantesConfirmados: participantesConfirmadosPublico,
      }),
    );

    const organizerTasks = Array.from(organizerRecipients.entries()).map(
      ([email, nomeOrganizador]) =>
        this.mailService.enviarFechamentoOrganizador({
          ...resumoBase,
          para: email,
          nomeOrganizador,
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
