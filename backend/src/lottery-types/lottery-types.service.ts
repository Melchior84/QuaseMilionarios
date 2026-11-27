import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLotteryTypeDto } from './dto/create-lottery-type.dto';
import { UpdateLotteryTypeDto } from './dto/update-lottery-type.dto';

const DEFAULT_LOTTERY_TYPES = [
  { name: 'Mega-Sena', betPrice: 6.0, minNumbers: 6, maxNumbers: 20, drawnNumbersCount: 6, numberRangeMin: 1, numberRangeMax: 60, description: 'Loteria tradicional de 6 a 20 dezenas (01 a 60), com 6 números sorteados.' },
  { name: 'Mega da Virada', betPrice: 6.0, minNumbers: 6, maxNumbers: 20, drawnNumbersCount: 6, numberRangeMin: 1, numberRangeMax: 60, description: 'Concurso especial de fim de ano da Mega-Sena (01 a 60), com 6 números sorteados.' },
  { name: 'Lotofácil', betPrice: 3.5, minNumbers: 15, maxNumbers: 20, drawnNumbersCount: 15, numberRangeMin: 1, numberRangeMax: 25, description: 'Escolha de 15 a 20 dezenas (01 a 25), com 15 números sorteados.' },
  { name: 'Quina', betPrice: 3.0, minNumbers: 5, maxNumbers: 15, drawnNumbersCount: 5, numberRangeMin: 1, numberRangeMax: 80, description: 'Escolha de 5 a 15 dezenas (01 a 80), com 5 números sorteados.' },
  { name: 'Lotomania', betPrice: 3.0, minNumbers: 50, maxNumbers: 50, drawnNumbersCount: 20, numberRangeMin: 0, numberRangeMax: 99, description: 'Aposta fixa de 50 dezenas (00 a 99), com 20 números sorteados.' },
  { name: 'Dupla Sena', betPrice: 3.0, minNumbers: 6, maxNumbers: 15, drawnNumbersCount: 6, numberRangeMin: 1, numberRangeMax: 50, description: 'Dois sorteios por concurso, de 6 a 15 dezenas (01 a 50), com 6 números sorteados.' },
  { name: '+Milionária', betPrice: 6.0, minNumbers: 6, maxNumbers: 12, drawnNumbersCount: 6, numberRangeMin: 1, numberRangeMax: 50, description: 'De 6 a 12 dezenas (01 a 50) + 2 trevos, com 6 números sorteados.' },
  { name: 'Timemania', betPrice: 3.5, minNumbers: 10, maxNumbers: 10, drawnNumbersCount: 7, numberRangeMin: 1, numberRangeMax: 80, description: '10 dezenas (01 a 80) + Time do Coração, com 7 números sorteados.' },
  { name: 'Dia de Sorte', betPrice: 2.5, minNumbers: 7, maxNumbers: 15, drawnNumbersCount: 7, numberRangeMin: 1, numberRangeMax: 31, description: 'De 7 a 15 dezenas (01 a 31) + Mês da Sorte, com 7 números sorteados.' },
];

export function calculateCombinations(n: number, k: number): number {
  if (k < 0 || n < k) return 0;
  if (k === 0 || k === n) return 1;
  const r = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= r; i++) {
    result = (result * (n - r + i)) / i;
  }
  return Math.round(result);
}

@Injectable()
export class LotteryTypesService implements OnModuleInit {
  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    await this.ensureDefaultTypes().catch(() => undefined);
  }

  private async ensureDefaultTypes() {
    const count = await this.prisma.lotteryGameType.count();
    if (count === 0) {
      await this.prisma.lotteryGameType.createMany({
        data: DEFAULT_LOTTERY_TYPES,
        skipDuplicates: true,
      });
      return;
    }

    // Corrige automaticamente a quantidade de números sorteados em bancos pré-existentes
    // onde a nova coluna drawn_numbers_count nasceu com o default 6.
    const nonSixDefaults = DEFAULT_LOTTERY_TYPES.filter(
      (t) => t.drawnNumbersCount !== 6,
    );
    await Promise.all(
      nonSixDefaults.map((t) =>
        this.prisma.lotteryGameType.updateMany({
          where: { name: t.name, drawnNumbersCount: 6 },
          data: { drawnNumbersCount: t.drawnNumbersCount },
        }),
      ),
    );
  }

  private mapType(item: {
    id: string;
    name: string;
    betPrice: unknown;
    minNumbers: number;
    maxNumbers: number;
    drawnNumbersCount: number;
    numberRangeMin: number;
    numberRangeMax: number;
    description: string | null;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      ...item,
      betPrice: Number(item.betPrice),
    };
  }

  private validateRanges(
    minNumbers: number,
    maxNumbers: number,
    drawnNumbersCount: number,
    rangeMin: number,
    rangeMax: number,
  ) {
    if (minNumbers > maxNumbers) {
      throw new BadRequestException(
        'A quantidade mínima de dezenas não pode ser maior que a máxima.',
      );
    }
    if (rangeMin >= rangeMax) {
      throw new BadRequestException(
        'O número inicial do volante deve ser menor que o número final.',
      );
    }
    const availableCount = rangeMax - rangeMin + 1;
    if (availableCount < maxNumbers) {
      throw new BadRequestException(
        `O intervalo de números (${rangeMin} a ${rangeMax}) não comporta a quantidade máxima de ${maxNumbers} dezenas.`,
      );
    }
    if (drawnNumbersCount < 1 || availableCount < drawnNumbersCount) {
      throw new BadRequestException(
        `A quantidade de números sorteados (${drawnNumbersCount}) deve estar entre 1 e ${availableCount}.`,
      );
    }
  }

  async findActive() {
    await this.ensureDefaultTypes();
    const list = await this.prisma.lotteryGameType.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
    });
    return list.map((item) => this.mapType(item));
  }

  async findAll() {
    await this.ensureDefaultTypes();
    const list = await this.prisma.lotteryGameType.findMany({
      orderBy: [{ active: 'desc' }, { name: 'asc' }],
    });
    return list.map((item) => this.mapType(item));
  }

  async create(dto: CreateLotteryTypeDto) {
    const numberRangeMin = dto.numberRangeMin ?? 1;
    const numberRangeMax = dto.numberRangeMax ?? 60;
    const drawnNumbersCount = dto.drawnNumbersCount ?? dto.minNumbers;
    this.validateRanges(
      dto.minNumbers,
      dto.maxNumbers,
      drawnNumbersCount,
      numberRangeMin,
      numberRangeMax,
    );

    const name = dto.name.trim();
    const existing = await this.prisma.lotteryGameType.findUnique({
      where: { name },
    });
    if (existing) {
      throw new ConflictException('Já existe um tipo de jogo com este nome.');
    }

    const created = await this.prisma.lotteryGameType.create({
      data: {
        name,
        betPrice: dto.betPrice,
        minNumbers: dto.minNumbers,
        maxNumbers: dto.maxNumbers,
        drawnNumbersCount,
        numberRangeMin,
        numberRangeMax,
        description: dto.description?.trim() || null,
        active: dto.active ?? true,
      },
    });
    return this.mapType(created);
  }

  async update(id: string, dto: UpdateLotteryTypeDto) {
    const existing = await this.prisma.lotteryGameType.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Tipo de jogo não encontrado.');
    }

    const nextMin = dto.minNumbers ?? existing.minNumbers;
    const nextMax = dto.maxNumbers ?? existing.maxNumbers;
    const nextDrawnCount = dto.drawnNumbersCount ?? existing.drawnNumbersCount;
    const nextRangeMin = dto.numberRangeMin ?? existing.numberRangeMin;
    const nextRangeMax = dto.numberRangeMax ?? existing.numberRangeMax;
    this.validateRanges(
      nextMin,
      nextMax,
      nextDrawnCount,
      nextRangeMin,
      nextRangeMax,
    );

    if (dto.name && dto.name.trim() !== existing.name) {
      const conflict = await this.prisma.lotteryGameType.findUnique({
        where: { name: dto.name.trim() },
      });
      if (conflict) {
        throw new ConflictException('Já existe um tipo de jogo com este nome.');
      }
    }

    const updated = await this.prisma.lotteryGameType.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.betPrice !== undefined ? { betPrice: dto.betPrice } : {}),
        ...(dto.minNumbers !== undefined ? { minNumbers: dto.minNumbers } : {}),
        ...(dto.maxNumbers !== undefined ? { maxNumbers: dto.maxNumbers } : {}),
        ...(dto.drawnNumbersCount !== undefined
          ? { drawnNumbersCount: dto.drawnNumbersCount }
          : {}),
        ...(dto.numberRangeMin !== undefined
          ? { numberRangeMin: dto.numberRangeMin }
          : {}),
        ...(dto.numberRangeMax !== undefined
          ? { numberRangeMax: dto.numberRangeMax }
          : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() || null }
          : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
      },
    });
    return this.mapType(updated);
  }

  async toggleActive(id: string) {
    const existing = await this.prisma.lotteryGameType.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Tipo de jogo não encontrado.');
    }

    const updated = await this.prisma.lotteryGameType.update({
      where: { id },
      data: { active: !existing.active },
    });
    return this.mapType(updated);
  }

  async remove(id: string) {
    const existing = await this.prisma.lotteryGameType.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Tipo de jogo não encontrado.');
    }

    await this.prisma.lotteryGameType.delete({ where: { id } });
    return { deleted: true };
  }
}
