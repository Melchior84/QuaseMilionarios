import { Injectable } from '@nestjs/common';
import { AuditAction } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface ListAuditLogsQuery {
  tableName?: string;
  action?: AuditAction;
  search?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async findAll(query: ListAuditLogsQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(10, Number(query.limit) || 30));
    const skip = (page - 1) * limit;

    const where: any = {};

    if (query.tableName?.trim()) {
      where.tableName = query.tableName.trim();
    }

    if (query.action) {
      where.action = query.action;
    }

    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { actorName: { contains: term } },
        { actorEmail: { contains: term } },
        { recordId: { contains: term } },
        { tableName: { contains: term } },
      ];
    }

    const [items, total, distinctTables] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        distinct: ['tableName'],
        select: { tableName: true },
        orderBy: { tableName: 'asc' },
      }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      tables: distinctTables.map((t) => t.tableName),
    };
  }
}
