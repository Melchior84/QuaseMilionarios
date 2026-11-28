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

  findAll(status?: ApprovalStatus) {
    return this.prisma.appUser.findMany({
      where: {
        deletedAt: null,
        ...(status ? { approvalStatus: status } : {}),
      },
      orderBy: [{ approvalStatus: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async approve(id: string, adminId: string) {
    const user = await this.prisma.appUser.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    return this.prisma.appUser.update({
      where: { id },
      data: {
        approvalStatus: ApprovalStatus.APPROVED,
        approvedById: adminId,
        approvedAt: new Date(),
      },
    });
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
          role === UserRole.ADMIN || role === UserRole.AUDITOR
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

    if (!authUser) {
      throw new NotFoundException(
        'Conta de autenticação não encontrada para este usuário.',
      );
    }

    if (user.authUserId !== String(authUser.id)) {
      await this.prisma.appUser.update({
        where: { id: user.id },
        data: { authUserId: String(authUser.id) },
      });
    }

    const temporaryPassword = generateTemporaryPassword(10);
    const passwordHash = await argon2.hash(temporaryPassword, {
      type: argon2.argon2id,
    });

    const updatedAuth = await this.authPrisma.authUser.update({
      where: { id: authUser.id },
      data: {
        passwordHash,
        mustChangePass: true,
        emailVerified: true,
      },
      select: { id: true, email: true, passwordHash: true, mustChangePass: true },
    });

    const verifiedImmediately = await argon2
      .verify(updatedAuth.passwordHash, temporaryPassword)
      .catch(() => false);
    if (!verifiedImmediately) {
      throw new BadRequestException(
        'Falha ao validar a gravação da senha provisória no banco de autenticação (possível truncamento da coluna senha_hash).',
      );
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
          mustChangePassword: authUser.mustChangePass,
        },
        newData: {
          mustChangePassword: true,
          passwordResetByAdmin: true,
        },
        changedFields: ['passwordHash', 'mustChangePassword'],
      },
    });

    return {
      userId: user.id,
      userName: user.displayName?.trim() || user.name,
      email: user.email,
      temporaryPassword,
      message:
        'Senha provisória gerada com sucesso. O usuário será obrigado a definir uma nova senha no próximo login.',
    };
  }
}
