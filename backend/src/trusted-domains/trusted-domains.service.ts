import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTrustedDomainDto } from './dto/create-trusted-domain.dto';

@Injectable()
export class TrustedDomainsService {
  constructor(private prisma: PrismaService) {}

  private normalizeDomain(raw: string): string {
    const cleaned = raw.trim().toLowerCase().replace(/^@+/, '');
    if (!cleaned || !cleaned.includes('.') || cleaned.includes(' ')) {
      throw new BadRequestException(
        'Domínio inválido. Exemplo válido: studiosmelk.com.br',
      );
    }
    return cleaned;
  }

  findAll() {
    return this.prisma.trustedDomain.findMany({
      orderBy: [{ active: 'desc' }, { domain: 'asc' }],
    });
  }

  async create(dto: CreateTrustedDomainDto) {
    const domain = this.normalizeDomain(dto.domain);

    const existing = await this.prisma.trustedDomain.findUnique({
      where: { domain },
    });

    if (existing) {
      throw new ConflictException('Este domínio já está cadastrado.');
    }

    return this.prisma.trustedDomain.create({
      data: {
        domain,
        description: dto.description?.trim() || null,
        active: true,
      },
    });
  }

  async toggleActive(id: string) {
    const existing = await this.prisma.trustedDomain.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Domínio não encontrado.');
    }

    return this.prisma.trustedDomain.update({
      where: { id },
      data: { active: !existing.active },
    });
  }

  async remove(id: string) {
    const existing = await this.prisma.trustedDomain.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Domínio não encontrado.');
    }

    await this.prisma.trustedDomain.delete({ where: { id } });
    return { deleted: true };
  }
}
