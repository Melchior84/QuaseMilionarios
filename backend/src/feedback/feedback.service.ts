import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AppUser,
  FeedbackCategory,
  FeedbackStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { ReplyFeedbackDto } from './dto/reply-feedback.dto';

const FEEDBACK_INCLUDE = {
  user: {
    select: {
      id: true,
      name: true,
      displayName: true,
      email: true,
    },
  },
  repliedBy: {
    select: {
      id: true,
      name: true,
      displayName: true,
    },
  },
  messages: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          displayName: true,
          role: true,
        },
      },
    },
  },
} as const;

const MAX_OPEN_FEEDBACKS_PER_USER = 2;
const FEEDBACK_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutos

@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  async create(user: AppUser, dto: CreateFeedbackDto) {
    if (user.role !== UserRole.ADMIN) {
      const [openCount, lastFeedback] = await Promise.all([
        this.prisma.userFeedback.count({
          where: {
            userId: user.id,
            status: { in: [FeedbackStatus.OPEN, FeedbackStatus.IN_REVIEW] },
          },
        }),
        this.prisma.userFeedback.findFirst({
          where: { userId: user.id },
          orderBy: { createdAt: 'desc' },
          select: { createdAt: true },
        }),
      ]);

      if (openCount >= MAX_OPEN_FEEDBACKS_PER_USER) {
        throw new BadRequestException(
          `Você já possui ${openCount} chamados em aberto. Aguarde a resposta do administrador ou utilize o chat de um chamado existente antes de abrir outro.`,
        );
      }

      if (lastFeedback) {
        const elapsedMs = Date.now() - lastFeedback.createdAt.getTime();
        if (elapsedMs < FEEDBACK_COOLDOWN_MS) {
          const remainingMin = Math.max(
            1,
            Math.ceil((FEEDBACK_COOLDOWN_MS - elapsedMs) / 60_000),
          );
          throw new BadRequestException(
            `Aguarde ${remainingMin} ${remainingMin === 1 ? 'minuto' : 'minutos'} antes de abrir um novo chamado (ou continue a conversa em um chamado já aberto).`,
          );
        }
      }
    }

    return this.prisma.userFeedback.create({
      data: {
        userId: user.id,
        category: dto.category,
        subject: dto.subject.trim(),
        message: dto.message.trim(),
        status: FeedbackStatus.OPEN,
      },
      include: FEEDBACK_INCLUDE,
    });
  }

  async removeOpenByUser(targetUserId: string) {
    const result = await this.prisma.userFeedback.deleteMany({
      where: {
        userId: targetUserId,
        status: { in: [FeedbackStatus.OPEN, FeedbackStatus.IN_REVIEW] },
      },
    });
    return { deletedCount: result.count };
  }

  async findMine(userId: string) {
    return this.prisma.userFeedback.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: FEEDBACK_INCLUDE,
    });
  }

  async findAll(status?: FeedbackStatus, category?: FeedbackCategory) {
    return this.prisma.userFeedback.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(category ? { category } : {}),
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: FEEDBACK_INCLUDE,
    });
  }

  async reply(id: string, dto: ReplyFeedbackDto, admin: AppUser) {
    const existing = await this.prisma.userFeedback.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Registro de feedback não encontrado.');
    }

    const trimmedReply =
      dto.adminReply !== undefined ? dto.adminReply.trim() : undefined;
    const nextStatus =
      dto.status ??
      (trimmedReply ? FeedbackStatus.RESOLVED : existing.status);

    if (
      trimmedReply === undefined &&
      dto.status === undefined
    ) {
      throw new BadRequestException(
        'Informe uma resposta ou um novo status para atualizar.',
      );
    }

    return this.prisma.userFeedback.update({
      where: { id },
      data: {
        ...(trimmedReply !== undefined
          ? {
              adminReply: trimmedReply || null,
              repliedById: trimmedReply ? admin.id : null,
              repliedAt: trimmedReply ? new Date() : null,
            }
          : {}),
        status: nextStatus,
      },
      include: FEEDBACK_INCLUDE,
    });
  }

  async remove(id: string, currentUser: AppUser) {
    const existing = await this.prisma.userFeedback.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Registro de feedback não encontrado.');
    }

    const isAdmin = currentUser.role === UserRole.ADMIN;
    const isOwnerUnreplied =
      existing.userId === currentUser.id &&
      existing.status === FeedbackStatus.OPEN &&
      !existing.adminReply;

    if (!isAdmin && !isOwnerUnreplied) {
      throw new ForbiddenException(
        'Você não tem permissão para remover este registro.',
      );
    }

    await this.prisma.userFeedback.delete({ where: { id } });
    return { deleted: true };
  }

  async addMessage(feedbackId: string, content: string, currentUser: AppUser) {
    const existing = await this.prisma.userFeedback.findUnique({
      where: { id: feedbackId },
    });
    if (!existing) {
      throw new NotFoundException('Chamado não encontrado.');
    }

    const isAdmin = currentUser.role === UserRole.ADMIN;
    if (!isAdmin && existing.userId !== currentUser.id) {
      throw new ForbiddenException(
        'Você não tem permissão para interagir neste chamado.',
      );
    }

    if (!isAdmin && existing.status === FeedbackStatus.CLOSED) {
      throw new BadRequestException(
        'Este chamado está encerrado e não aceita novas mensagens.',
      );
    }

    const message = await this.prisma.feedbackMessage.create({
      data: {
        feedbackId,
        authorId: currentUser.id,
        content: content.trim(),
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            displayName: true,
            role: true,
          },
        },
      },
    });

    if (isAdmin && existing.status === FeedbackStatus.OPEN) {
      await this.prisma.userFeedback.update({
        where: { id: feedbackId },
        data: {
          status: FeedbackStatus.IN_REVIEW,
          repliedById: currentUser.id,
          repliedAt: new Date(),
        },
      });
    } else if (isAdmin) {
      await this.prisma.userFeedback.update({
        where: { id: feedbackId },
        data: {
          repliedById: currentUser.id,
          repliedAt: new Date(),
        },
      });
    }

    return message;
  }

  async updateMessage(
    feedbackId: string,
    messageId: string,
    content: string,
    currentUser: AppUser,
  ) {
    const message = await this.prisma.feedbackMessage.findFirst({
      where: { id: messageId, feedbackId },
    });
    if (!message) {
      throw new NotFoundException('Mensagem não encontrada neste chamado.');
    }

    const isAdmin = currentUser.role === UserRole.ADMIN;
    if (!isAdmin && message.authorId !== currentUser.id) {
      throw new ForbiddenException(
        'Você só pode editar suas próprias mensagens.',
      );
    }

    return this.prisma.feedbackMessage.update({
      where: { id: messageId },
      data: {
        content: content.trim(),
        editedAt: new Date(),
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            displayName: true,
            role: true,
          },
        },
      },
    });
  }

  async deleteMessage(
    feedbackId: string,
    messageId: string,
    currentUser: AppUser,
  ) {
    const message = await this.prisma.feedbackMessage.findFirst({
      where: { id: messageId, feedbackId },
    });
    if (!message) {
      throw new NotFoundException('Mensagem não encontrada neste chamado.');
    }

    const isAdmin = currentUser.role === UserRole.ADMIN;
    if (!isAdmin && message.authorId !== currentUser.id) {
      throw new ForbiddenException(
        'Você só pode excluir suas próprias mensagens.',
      );
    }

    await this.prisma.feedbackMessage.delete({ where: { id: messageId } });
    return { deleted: true };
  }
}
