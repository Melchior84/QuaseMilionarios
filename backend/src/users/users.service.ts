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
      where: status ? { approvalStatus: status } : undefined,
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
        approvalStatus:
          role === UserRole.ADMIN ? ApprovalStatus.APPROVED : user.approvalStatus,
      },
    });
  }
}
