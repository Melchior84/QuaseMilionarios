import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertGroupDto } from './dto/upsert-group.dto';

const DEFAULT_GROUPS = [
  { name: 'Infor', description: 'Grupo / Setor Infor' },
  { name: 'Intec', description: 'Grupo / Setor Intec' },
  { name: 'Colaboradores', description: 'Grupo geral de Colaboradores' },
];

@Injectable()
export class GroupsService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    const count = await this.prisma.poolGroup.count().catch(() => -1);
    if (count === 0) {
      for (const g of DEFAULT_GROUPS) {
        await this.prisma.poolGroup
          .upsert({
            where: { name: g.name },
            update: {},
            create: { name: g.name, description: g.description, active: true },
          })
          .catch(() => undefined);
      }
    }
  }

  findActive() {
    return this.prisma.poolGroup.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        active: true,
      },
    });
  }

  async findAll() {
    const groups = await this.prisma.poolGroup.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            members: true,
            pools: true,
            allowedPools: true,
          },
        },
      },
    });
    return groups.map((g) => ({
      ...g,
      _count: {
        members: g._count.members,
        pools: Math.max(g._count.pools, g._count.allowedPools),
      },
    }));
  }

  async create(dto: UpsertGroupDto) {
    const name = dto.name.trim();
    const existing = await this.prisma.poolGroup.findUnique({
      where: { name },
    });
    if (existing) {
      throw new ConflictException(`O grupo "${name}" já está cadastrado.`);
    }
    return this.prisma.poolGroup.create({
      data: {
        name,
        description: dto.description?.trim() || null,
        active: true,
      },
    });
  }

  async update(id: string, dto: UpsertGroupDto) {
    const existing = await this.prisma.poolGroup.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Grupo não encontrado.');
    }
    const name = dto.name.trim();
    const duplicate = await this.prisma.poolGroup.findFirst({
      where: { name, id: { not: id } },
    });
    if (duplicate) {
      throw new ConflictException(`Já existe outro grupo chamado "${name}".`);
    }
    return this.prisma.poolGroup.update({
      where: { id },
      data: {
        name,
        description: dto.description?.trim() || null,
      },
    });
  }

  async toggle(id: string) {
    const existing = await this.prisma.poolGroup.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Grupo não encontrado.');
    }
    return this.prisma.poolGroup.update({
      where: { id },
      data: { active: !existing.active },
    });
  }

  async remove(id: string) {
    const existing = await this.prisma.poolGroup.findUnique({
      where: { id },
      include: {
        _count: { select: { pools: true, allowedPools: true } },
      },
    });
    if (!existing) {
      throw new NotFoundException('Grupo não encontrado.');
    }
    const linkedPoolsCount = Math.max(
      existing._count.pools,
      existing._count.allowedPools,
    );
    if (linkedPoolsCount > 0) {
      throw new BadRequestException(
        `Este grupo possui ${linkedPoolsCount} bolão(ões) vinculado(s). Pause o grupo em vez de excluí-lo.`,
      );
    }
    await this.prisma.poolGroup.delete({ where: { id } });
    return { deleted: true };
  }
}
