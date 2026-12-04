import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApprovalStatus,
  AppUser,
  AuditAction,
  UserRole,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { randomInt } from 'crypto';
import { AuthPrismaService } from '../prisma/auth-prisma.service';
import { PrismaService } from '../prisma/prisma.service';
import { MergeUsersDto } from './dto/merge-users.dto';

function generateTemporaryPassword(length = 10): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;

  const chars = [
    upper[randomInt(upper.length)],
    lower[randomInt(lower.length)],
    digits[randomInt(digits.length)],
  ];
  while (chars.length < length) {
    chars.push(all[randomInt(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private authPrisma: AuthPrismaService,
  ) {}

  async findAll(status?: ApprovalStatus, requester?: AppUser) {
    if (requester?.role === UserRole.ORGANIZER) {
      const users = await this.prisma.appUser.findMany({
        where: {
          deletedAt: null,
          approvalStatus: ApprovalStatus.APPROVED,
        },
        select: {
          id: true,
          name: true,
          displayName: true,
          email: true,
          approvalStatus: true,
          role: true,
          groupMemberships: {
            select: {
              group: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: [{ name: 'asc' }],
      });
      return users.map(({ groupMemberships, ...u }) => ({
        ...u,
        groups: groupMemberships.map((m) => m.group),
      }));
    }

    const users = await this.prisma.appUser.findMany({
      where: {
        deletedAt: null,
        ...(status ? { approvalStatus: status } : {}),
      },
      include: {
        groupMemberships: {
          select: {
            group: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ approvalStatus: 'asc' }, { createdAt: 'desc' }],
    });
    return users.map(({ groupMemberships, ...u }) => ({
      ...u,
      groups: groupMemberships.map((m) => m.group),
    }));
  }

  async approve(id: string, adminId: string, groupIds?: string[]) {
    const user = await this.prisma.appUser.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    const cleanedGroupIds = Array.isArray(groupIds)
      ? Array.from(new Set(groupIds.filter(Boolean)))
      : undefined;

    if (cleanedGroupIds && cleanedGroupIds.length > 0) {
      const validGroups = await this.prisma.poolGroup.findMany({
        where: { id: { in: cleanedGroupIds } },
        select: { id: true },
      });
      if (validGroups.length !== cleanedGroupIds.length) {
        throw new BadRequestException('Um ou mais grupos selecionados são inválidos.');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      if (cleanedGroupIds !== undefined) {
        await tx.userGroup.deleteMany({ where: { userId: id } });
        if (cleanedGroupIds.length > 0) {
          await tx.userGroup.createMany({
            data: cleanedGroupIds.map((groupId) => ({ userId: id, groupId })),
            skipDuplicates: true,
          });
        }
      }

      return tx.appUser.update({
        where: { id },
        data: {
          approvalStatus: ApprovalStatus.APPROVED,
          approvedById: adminId,
          approvedAt: new Date(),
        },
      });
    });
  }

  async updateGroups(id: string, groupIds: string[]) {
    const user = await this.prisma.appUser.findUnique({ where: { id } });
    if (!user || user.deletedAt) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    const cleanedGroupIds = Array.from(new Set((groupIds || []).filter(Boolean)));
    if (cleanedGroupIds.length > 0) {
      const validGroups = await this.prisma.poolGroup.findMany({
        where: { id: { in: cleanedGroupIds } },
        select: { id: true },
      });
      if (validGroups.length !== cleanedGroupIds.length) {
        throw new BadRequestException('Um ou mais grupos selecionados são inválidos.');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.userGroup.deleteMany({ where: { userId: id } });
      if (cleanedGroupIds.length > 0) {
        await tx.userGroup.createMany({
          data: cleanedGroupIds.map((groupId) => ({ userId: id, groupId })),
          skipDuplicates: true,
        });
      }
    });

    const memberships = await this.prisma.userGroup.findMany({
      where: { userId: id },
      select: { group: { select: { id: true, name: true } } },
    });

    return {
      userId: id,
      groups: memberships.map((m) => m.group),
    };
  }

  async reject(id: string, adminId: string) {
    const user = await this.prisma.appUser.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('Usuário não encontrado.');
    }
    if (user.id === adminId) {
      throw new BadRequestException('Você não pode recusar seu próprio acesso.');
    }

    return this.prisma.appUser.update({
      where: { id },
      data: {
        approvalStatus: ApprovalStatus.REJECTED,
        approvedById: adminId,
        approvedAt: new Date(),
      },
    });
  }

  async updateRole(id: string, role: UserRole, currentAdminId: string) {
    const user = await this.prisma.appUser.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('Usuário não encontrado.');
    }
    if (user.id === currentAdminId && role !== UserRole.ADMIN) {
      throw new BadRequestException(
        'Você não pode remover sua própria permissão de administrador.',
      );
    }

    return this.prisma.appUser.update({
      where: { id },
      data: {
        role,
        // Se definir papel exclusivo AUDITOR, garante isAuditor = true
        ...(role === UserRole.AUDITOR ? { isAuditor: true } : {}),
        approvalStatus:
          role === UserRole.ADMIN ||
          role === UserRole.ORGANIZER ||
          role === UserRole.AUDITOR
            ? ApprovalStatus.APPROVED
            : user.approvalStatus,
      },
    });
  }

  async updateAuditor(id: string, isAuditor: boolean) {
    const user = await this.prisma.appUser.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    // Se era somente AUDITOR e está perdendo o perfil de auditor, volta para USER
    const nextRole =
      !isAuditor && user.role === UserRole.AUDITOR ? UserRole.USER : user.role;

    return this.prisma.appUser.update({
      where: { id },
      data: {
        isAuditor: Boolean(isAuditor),
        role: nextRole,
        approvalStatus: isAuditor
          ? ApprovalStatus.APPROVED
          : user.approvalStatus,
      },
    });
  }

  async resetPassword(id: string, admin: AppUser) {
    const user = await this.prisma.appUser.findUnique({ where: { id } });
    if (!user || user.deletedAt) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    if (user.id === admin.id) {
      throw new BadRequestException(
        'Você não pode gerar uma senha provisória para a sua própria conta.',
      );
    }

    const normalizedEmail = user.email.trim().toLowerCase();
    let authUser = await this.authPrisma.authUser.findUnique({
      where: { email: normalizedEmail },
    });

    if (!authUser) {
      const numericAuthId = Number(user.authUserId);
      if (Number.isInteger(numericAuthId) && numericAuthId > 0) {
        authUser = await this.authPrisma.authUser.findUnique({
          where: { id: numericAuthId },
        });
      }
    }

    const temporaryPassword = generateTemporaryPassword(10);
    const passwordHash = await argon2.hash(temporaryPassword, {
      type: argon2.argon2id,
    });

    let authAccountProvisioned = false;
    const previousMustChangePass = authUser?.mustChangePass ?? false;

    const updatedAuth = authUser
      ? await this.authPrisma.authUser.update({
          where: { id: authUser.id },
          data: {
            passwordHash,
            mustChangePass: true,
            emailVerified: true,
          },
          select: {
            id: true,
            email: true,
            passwordHash: true,
            mustChangePass: true,
          },
        })
      : ((authAccountProvisioned = true),
        await this.authPrisma.authUser.create({
          data: {
            name: (user.name?.trim() || normalizedEmail.split('@')[0]).slice(
              0,
              120,
            ),
            displayName: (
              user.displayName?.trim() ||
              user.name?.trim() ||
              normalizedEmail.split('@')[0]
            ).slice(0, 120),
            email: normalizedEmail,
            passwordHash,
            active: true,
            emailVerified: true,
            mustChangePass: true,
          },
          select: {
            id: true,
            email: true,
            passwordHash: true,
            mustChangePass: true,
          },
        }));

    if (user.authUserId !== String(updatedAuth.id)) {
      await this.prisma.appUser.update({
        where: { id: user.id },
        data: { authUserId: String(updatedAuth.id) },
      });
    }

    const verifiedImmediately = await argon2
      .verify(updatedAuth.passwordHash, temporaryPassword)
      .catch(() => false);
    if (!verifiedImmediately) {
      throw new BadRequestException(
        'Falha ao validar a gravação da senha provisória no banco de autenticação (possível truncamento da coluna senha_hash).',
      );
    }

    const changedFields = ['passwordHash', 'mustChangePassword'];
    if (user.authUserId !== String(updatedAuth.id)) {
      changedFields.push('authUserId');
    }

    await this.prisma.auditLog.create({
      data: {
        tableName: 'AppUser',
        recordId: user.id,
        action: AuditAction.UPDATE,
        actorId: admin.id,
        actorName: admin.displayName?.trim() || admin.name,
        actorEmail: admin.email,
        previousData: {
          mustChangePassword: previousMustChangePass,
          authUserId: user.authUserId,
        },
        newData: {
          mustChangePassword: true,
          passwordResetByAdmin: true,
          authAccountProvisioned,
          authUserId: String(updatedAuth.id),
        },
        changedFields,
      },
    });

    return {
      userId: user.id,
      userName: user.displayName?.trim() || user.name,
      email: user.email,
      temporaryPassword,
      authAccountProvisioned,
      message: authAccountProvisioned
        ? 'Conta de autenticação recriada automaticamente e senha provisória gerada com sucesso. O usuário será obrigado a definir uma nova senha no próximo login.'
        : 'Senha provisória gerada com sucesso. O usuário será obrigado a definir uma nova senha no próximo login.',
    };
  }

  async mergeUsers(dto: MergeUsersDto, admin: AppUser) {
    if (dto.sourceUserId === dto.targetUserId) {
      throw new BadRequestException(
        'Selecione duas contas diferentes para realizar a mesclagem.',
      );
    }

    if (dto.sourceUserId === admin.id) {
      throw new BadRequestException(
        'Você não pode encerrar a sua própria conta como conta duplicada.',
      );
    }

    const [source, target] = await Promise.all([
      this.prisma.appUser.findFirst({
        where: { id: dto.sourceUserId, deletedAt: null },
      }),
      this.prisma.appUser.findFirst({
        where: { id: dto.targetUserId, deletedAt: null },
      }),
    ]);

    if (!source) {
      throw new NotFoundException(
        'Conta duplicada (origem) não encontrada ou já encerrada.',
      );
    }
    if (!target) {
      throw new NotFoundException(
        'Conta principal (destino) não encontrada ou já encerrada.',
      );
    }

    const now = new Date();

    const transferred = await this.prisma.$transaction(async (tx) => {
      const [
        participationsRes,
        creditUsagesRes,
        withdrawalsRes,
        feedbacksRes,
        feedbackMessagesRes,
        createdPoolsRes,
      ] = await Promise.all([
        tx.poolParticipation.updateMany({
          where: { userId: source.id },
          data: { userId: target.id },
        }),
        tx.prizeCreditUsage.updateMany({
          where: { userId: source.id },
          data: { userId: target.id },
        }),
        tx.prizeWithdrawalRequest.updateMany({
          where: { userId: source.id },
          data: { userId: target.id },
        }),
        tx.userFeedback.updateMany({
          where: { userId: source.id },
          data: { userId: target.id },
        }),
        tx.feedbackMessage.updateMany({
          where: { authorId: source.id },
          data: { authorId: target.id },
        }),
        tx.pool.updateMany({
          where: { createdById: source.id },
          data: { createdById: target.id },
        }),
      ]);

      await Promise.all([
        tx.poolParticipation.updateMany({
          where: { confirmedById: source.id },
          data: { confirmedById: target.id },
        }),
        tx.poolParticipation.updateMany({
          where: { prizePaidById: source.id },
          data: { prizePaidById: target.id },
        }),
        tx.prizeCreditUsage.updateMany({
          where: { settledById: source.id },
          data: { settledById: target.id },
        }),
        tx.prizeWithdrawalRequest.updateMany({
          where: { processedById: source.id },
          data: { processedById: target.id },
        }),
        tx.userFeedback.updateMany({
          where: { repliedById: source.id },
          data: { repliedById: target.id },
        }),
        tx.drawResult.updateMany({
          where: { recordedById: source.id },
          data: { recordedById: target.id },
        }),
        tx.emailVerificationToken.updateMany({
          where: { appUserId: source.id, usedAt: null },
          data: { usedAt: now },
        }),
      ]);

      // Completa dados cadastrais na conta principal se estiverem vazios
      await tx.appUser.update({
        where: { id: target.id },
        data: {
          displayName: target.displayName || source.displayName,
          cpf: target.cpf || source.cpf,
          whatsappPhone: target.whatsappPhone || source.whatsappPhone,
          pixKey: target.pixKey || source.pixKey,
          isAdultConfirmed:
            target.isAdultConfirmed || source.isAdultConfirmed,
          adultConfirmedAt:
            target.adultConfirmedAt || source.adultConfirmedAt,
          ...(target.approvalStatus !== ApprovalStatus.APPROVED &&
          source.approvalStatus === ApprovalStatus.APPROVED
            ? {
                approvalStatus: ApprovalStatus.APPROVED,
                approvedById: admin.id,
                approvedAt: now,
              }
            : {}),
        },
      });

      // Encerra/arquiva a conta duplicada no app preservando integridade
      await tx.appUser.update({
        where: { id: source.id },
        data: {
          email: `merged+${source.id}@archived.local`,
          authUserId: `merged_${source.id}`,
          cpf: null,
          whatsappPhone: null,
          pixKey: null,
          receiveEmails: false,
          approvalStatus: ApprovalStatus.REJECTED,
          deletedAt: now,
        },
      });

      await tx.auditLog.create({
        data: {
          tableName: 'AppUser',
          recordId: target.id,
          action: AuditAction.UPDATE,
          actorId: admin.id,
          actorName: admin.displayName?.trim() || admin.name,
          actorEmail: admin.email,
          previousData: {
            mergedSourceUserId: source.id,
            mergedSourceEmail: source.email,
            mergedSourceName: source.name,
          },
          newData: {
            targetUserId: target.id,
            targetEmail: target.email,
            transferredParticipations: participationsRes.count,
            transferredPrizeCreditUsages: creditUsagesRes.count,
            transferredWithdrawalRequests: withdrawalsRes.count,
            transferredFeedbacks: feedbacksRes.count,
            transferredFeedbackMessages: feedbackMessagesRes.count,
            transferredCreatedPools: createdPoolsRes.count,
          },
          changedFields: ['mergedAccounts'],
        },
      });

      return {
        participations: participationsRes.count,
        prizeCreditUsages: creditUsagesRes.count,
        withdrawalRequests: withdrawalsRes.count,
        feedbacks: feedbacksRes.count,
        pools: createdPoolsRes.count,
      };
    });

    return {
      message: `Conta ${source.email} mesclada com sucesso em ${target.email}!`,
      targetUserId: target.id,
      sourceEmail: source.email,
      targetEmail: target.email,
      transferred,
    };
  }
}
