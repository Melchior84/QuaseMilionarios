import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApprovalStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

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
}
