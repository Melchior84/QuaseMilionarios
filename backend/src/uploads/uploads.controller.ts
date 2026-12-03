import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Res,
  UseGuards,
} from '@nestjs/common';
import { AppUser, PoolStatus, UserRole } from '@prisma/client';
import type { Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ApprovedUserGuard } from '../common/guards/approved-user.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { getUploadsRoot } from '../common/multer.config';
import { PrismaService } from '../prisma/prisma.service';

@Controller('uploads')
@UseGuards(JwtAuthGuard, ApprovedUserGuard)
export class UploadsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get(':type/:filename')
  async serveFile(
    @Param('type') type: string,
    @Param('filename') filename: string,
    @CurrentUser() user: AppUser,
    @Res() res: Response,
  ) {
    if (type !== 'receipts' && type !== 'tickets') {
      throw new BadRequestException('Tipo de arquivo inválido.');
    }

    const safeName = path.basename(filename);
    if (
      !safeName ||
      safeName !== filename ||
      safeName.includes('..') ||
      safeName.includes('/') ||
      safeName.includes('\\')
    ) {
      throw new BadRequestException('Nome de arquivo inválido.');
    }

    const dbPath = `/uploads/${type}/${safeName}`;

    if (type === 'receipts') {
      const participation = await this.prisma.poolParticipation.findFirst({
        where: { receiptUrl: dbPath },
        select: {
          id: true,
          userId: true,
          pool: { select: { createdById: true } },
        },
      });

      if (!participation) {
        throw new NotFoundException('Comprovante não encontrado.');
      }

      const isAdminOrAuditor =
        user.role === UserRole.ADMIN ||
        user.isAuditor ||
        user.role === UserRole.AUDITOR;
      const isPoolOrganizer =
        user.role === UserRole.ORGANIZER &&
        participation.pool.createdById === user.id;

      if (
        !isAdminOrAuditor &&
        !isPoolOrganizer &&
        participation.userId !== user.id
      ) {
        throw new ForbiddenException(
          'Você não tem permissão para acessar este comprovante.',
        );
      }
    } else {
      const ticket = await this.prisma.poolTicket.findFirst({
        where: { fileUrl: dbPath },
        select: {
          id: true,
          pool: { select: { status: true, createdById: true } },
        },
      });

      if (!ticket) {
        throw new NotFoundException('Bilhete não encontrado.');
      }

      const isAdminOrAuditor =
        user.role === UserRole.ADMIN ||
        user.isAuditor ||
        user.role === UserRole.AUDITOR;
      const isPoolOrganizer =
        user.role === UserRole.ORGANIZER &&
        ticket.pool.createdById === user.id;

      if (
        !isAdminOrAuditor &&
        !isPoolOrganizer &&
        ticket.pool.status === PoolStatus.OPEN
      ) {
        throw new ForbiddenException(
          'Os bilhetes ficam disponíveis aos participantes após o fechamento do bolão.',
        );
      }
    }

    const uploadsDir = path.resolve(getUploadsRoot(), type);
    const fullPath = path.resolve(uploadsDir, safeName);

    if (!fullPath.startsWith(uploadsDir + path.sep)) {
      throw new BadRequestException('Caminho de arquivo inválido.');
    }

    if (!fs.existsSync(fullPath)) {
      throw new NotFoundException('Arquivo não encontrado no servidor.');
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    return res.sendFile(fullPath);
  }
}
