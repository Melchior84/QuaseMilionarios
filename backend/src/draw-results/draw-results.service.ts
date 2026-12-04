import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AppUser, PaymentStatus, PoolStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  normalizeDrawKey,
  parseNormalizedDrawNumbers,
} from './draw-results.utils';
import { UpsertDrawResultDto } from './dto/upsert-draw-result.dto';

@Injectable()
export class DrawResultsService {
  constructor(private prisma: PrismaService) {}

  private async validateAndFormatNumbers(
    lotteryType: string,
    rawDrawnNumbers: string,
  ): Promise<string> {
    const rawTokens = rawDrawnNumbers
      .split(/[\s,;|-]+/)
      .map((n) => n.trim())
      .filter(Boolean);
    const drawnList = parseNormalizedDrawNumbers(rawDrawnNumbers);

    if (drawnList.length === 0) {
      throw new BadRequestException('Informe as dezenas sorteadas válidas.');
    }

    if (rawTokens.length !== drawnList.length) {
      throw new BadRequestException(
        'Existem dezenas repetidas no resultado. Informe apenas dezenas distintas.',
      );
    }

    const lotteryTypeConfig = await this.prisma.lotteryGameType.findUnique({
      where: { name: lotteryType },
    });

    if (lotteryTypeConfig) {
      if (drawnList.length !== lotteryTypeConfig.drawnNumbersCount) {
        throw new BadRequestException(
          `Para ${lotteryTypeConfig.name}, o resultado deve conter exatamente ${lotteryTypeConfig.drawnNumbersCount} dezenas distintas (você informou ${drawnList.length}).`,
        );
      }

      const invalidNumbers = drawnList.filter((token) => {
        if (!/^\d+$/.test(token)) return true;
        const val = Number(token);
        return (
          val < lotteryTypeConfig.numberRangeMin ||
          val > lotteryTypeConfig.numberRangeMax
        );
      });

      if (invalidNumbers.length > 0) {
        const minStr = String(lotteryTypeConfig.numberRangeMin).padStart(
          2,
          '0',
        );
        const maxStr = String(lotteryTypeConfig.numberRangeMax).padStart(
          2,
          '0',
        );
        throw new BadRequestException(
          `Dezena(s) sorteada(s) fora do volante de ${lotteryTypeConfig.name}: ${invalidNumbers.join(', ')}. Permitido apenas do ${minStr} ao ${maxStr}.`,
        );
      }
    }

    return drawnList.join(' - ');
  }

  async syncMatchingPools(params: {
    lotteryType: string;
    drawKey: string;
    drawnNumbers: string;
    notes?: string | null;
    recordedAt: Date;
  }) {
    const candidates = await this.prisma.pool.findMany({
      where: {
        lotteryType: params.lotteryType,
        status: { not: PoolStatus.CANCELLED },
      },
      select: {
        id: true,
        name: true,
        drawReference: true,
        resultNotes: true,
      },
    });

    const matching = candidates.filter(
      (p) => normalizeDrawKey(p.drawReference) === params.drawKey,
    );

    for (const pool of matching) {
      await this.prisma.pool.update({
        where: { id: pool.id },
        data: {
          drawnNumbers: params.drawnNumbers,
          resultRecordedAt: params.recordedAt,
          status: PoolStatus.FINISHED,
          ...(!pool.resultNotes?.trim() && params.notes?.trim()
            ? { resultNotes: params.notes.trim() }
            : {}),
        },
      });
    }

    return {
      syncedPoolsCount: matching.length,
      syncedPools: matching.map((p) => ({
        id: p.id,
        name: p.name,
        drawReference: p.drawReference,
      })),
    };
  }

  async findAll(lotteryType?: string, currentUser?: AppUser) {
    const currentUserId = currentUser?.id;
    const canSeeAllGroups = Boolean(
      currentUser &&
        (currentUser.role === UserRole.ADMIN ||
          currentUser.role === UserRole.AUDITOR ||
          currentUser.isAuditor),
    );

    const [results, pools, memberships] = await Promise.all([
      this.prisma.drawResult.findMany({
        where: lotteryType?.trim()
          ? { lotteryType: lotteryType.trim() }
          : undefined,
        include: {
          recordedBy: {
            select: { id: true, name: true, displayName: true },
          },
        },
        orderBy: [{ drawDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.pool.findMany({
        where: {
          status: { not: PoolStatus.CANCELLED },
          ...(lotteryType?.trim()
            ? { lotteryType: lotteryType.trim() }
            : {}),
        },
        select: {
          id: true,
          name: true,
          lotteryType: true,
          drawReference: true,
          status: true,
          groupId: true,
          allowedGroups: { select: { groupId: true } },
          createdById: true,
          wonPrizeAmount: true,
          createdBy: {
            select: { id: true, name: true, displayName: true },
          },
          games: {
            select: { id: true, numbers: true },
          },
          participations: currentUserId
            ? {
                where: {
                  userId: currentUserId,
                  paymentStatus: {
                    in: [PaymentStatus.CONFIRMED, PaymentStatus.PENDING],
                  },
                },
                select: {
                  paymentStatus: true,
                  quotas: true,
                },
              }
            : false,
        },
        orderBy: { drawAt: 'desc' },
      }),
      currentUserId && !canSeeAllGroups
        ? this.prisma.userGroup.findMany({
            where: { userId: currentUserId },
            select: { groupId: true },
          })
        : Promise.resolve([] as Array<{ groupId: string }>),
    ]);

    const userGroupIds = new Set(memberships.map((m) => m.groupId));
    const visiblePools = canSeeAllGroups
      ? pools
      : pools.filter((p) => {
          const allowedIds =
            p.allowedGroups.length > 0
              ? p.allowedGroups.map((g) => g.groupId)
              : p.groupId
                ? [p.groupId]
                : [];
          return (
            allowedIds.length === 0 ||
            allowedIds.some((gid) => userGroupIds.has(gid)) ||
            (currentUserId && p.createdById === currentUserId) ||
            (Array.isArray(p.participations) && p.participations.length > 0)
          );
        });

    return results.map((r) => {
      const drawnNumbersList = parseNormalizedDrawNumbers(r.drawnNumbers);
      const drawnSet = new Set(drawnNumbersList);

      const linkedPools = visiblePools
        .filter(
          (p) =>
            p.lotteryType === r.lotteryType &&
            normalizeDrawKey(p.drawReference) === r.drawKey,
        )
        .map((p) => {
          let bestHitsCount = 0;
          for (const g of p.games) {
            const gameNums = parseNormalizedDrawNumbers(g.numbers);
            const hits = gameNums.filter((n) => drawnSet.has(n)).length;
            if (hits > bestHitsCount) bestHitsCount = hits;
          }
          const myParts = Array.isArray(p.participations)
            ? p.participations
            : [];
          const myConfirmedQuotas = myParts
            .filter((part) => part.paymentStatus === PaymentStatus.CONFIRMED)
            .reduce((sum, part) => sum + part.quotas, 0);
          const userParticipates = myParts.length > 0;

          return {
            id: p.id,
            name: p.name,
            drawReference: p.drawReference,
            status: p.status,
            wonPrizeAmount: p.wonPrizeAmount ? Number(p.wonPrizeAmount) : null,
            gamesCount: p.games.length,
            bestHitsCount,
            organizer: p.createdBy,
            userParticipates,
            myConfirmedQuotas,
          };
        });

      return {
        ...r,
        drawnNumbersList,
        linkedPools,
        userParticipatesInAnyPool: linkedPools.some((p) => p.userParticipates),
      };
    });
  }

  async findMatchingForPool(lotteryType: string, drawReference: string) {
    const drawKey = normalizeDrawKey(drawReference);
    if (!drawKey) return null;
    return this.prisma.drawResult.findUnique({
      where: {
        lotteryType_drawKey: {
          lotteryType: lotteryType.trim(),
          drawKey,
        },
      },
    });
  }

  async create(dto: UpsertDrawResultDto, admin: AppUser) {
    const lotteryType = dto.lotteryType.trim();
    const drawReference = dto.drawReference.trim();
    const drawKey = normalizeDrawKey(drawReference);

    if (!drawKey) {
      throw new BadRequestException(
        'Informe um concurso / referência válido para o sorteio.',
      );
    }

    const formattedNumbers = await this.validateAndFormatNumbers(
      lotteryType,
      dto.drawnNumbers,
    );

    const existing = await this.prisma.drawResult.findUnique({
      where: {
        lotteryType_drawKey: { lotteryType, drawKey },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Já existe um resultado cadastrado na Central para ${lotteryType} (${existing.drawReference}). Edite o registro existente.`,
      );
    }

    const now = new Date();
    const created = await this.prisma.drawResult.create({
      data: {
        lotteryType,
        drawReference,
        drawKey,
        drawDate: dto.drawDate ? new Date(dto.drawDate) : null,
        drawnNumbers: formattedNumbers,
        notes: dto.notes?.trim() || null,
        recordedById: admin.id,
      },
    });

    const sync = await this.syncMatchingPools({
      lotteryType,
      drawKey,
      drawnNumbers: formattedNumbers,
      notes: created.notes,
      recordedAt: now,
    });

    return {
      result: {
        ...created,
        drawnNumbersList: parseNormalizedDrawNumbers(created.drawnNumbers),
      },
      ...sync,
    };
  }

  async update(id: string, dto: UpsertDrawResultDto, admin: AppUser) {
    const existing = await this.prisma.drawResult.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Resultado não encontrado na Central.');
    }

    const lotteryType = dto.lotteryType.trim();
    const drawReference = dto.drawReference.trim();
    const drawKey = normalizeDrawKey(drawReference);

    if (!drawKey) {
      throw new BadRequestException(
        'Informe um concurso / referência válido para o sorteio.',
      );
    }

    const formattedNumbers = await this.validateAndFormatNumbers(
      lotteryType,
      dto.drawnNumbers,
    );

    const duplicate = await this.prisma.drawResult.findFirst({
      where: {
        lotteryType,
        drawKey,
        id: { not: id },
      },
    });
    if (duplicate) {
      throw new ConflictException(
        `Já existe outro resultado na Central para ${lotteryType} (${duplicate.drawReference}).`,
      );
    }

    const now = new Date();
    const updated = await this.prisma.drawResult.update({
      where: { id },
      data: {
        lotteryType,
        drawReference,
        drawKey,
        drawDate: dto.drawDate ? new Date(dto.drawDate) : null,
        drawnNumbers: formattedNumbers,
        notes: dto.notes?.trim() || null,
        recordedById: admin.id,
      },
    });

    const sync = await this.syncMatchingPools({
      lotteryType,
      drawKey,
      drawnNumbers: formattedNumbers,
      notes: updated.notes,
      recordedAt: now,
    });

    return {
      result: {
        ...updated,
        drawnNumbersList: parseNormalizedDrawNumbers(updated.drawnNumbers),
      },
      ...sync,
    };
  }

  async remove(id: string) {
    const existing = await this.prisma.drawResult.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Resultado não encontrado na Central.');
    }
    await this.prisma.drawResult.delete({ where: { id } });
    return { deleted: true };
  }

  /**
   * Chamado quando um organizador registra o resultado diretamente na tela do bolão:
   * grava/atualiza automaticamente na Central de Resultados e sincroniza demais bolões do mesmo concurso.
   */
  async upsertFromPool(params: {
    lotteryType: string;
    drawReference: string;
    drawDate?: Date | null;
    drawnNumbers: string;
    notes?: string | null;
    recordedById?: string | null;
  }) {
    const lotteryType = params.lotteryType.trim();
    const drawReference = params.drawReference.trim();
    const drawKey = normalizeDrawKey(drawReference);
    if (!drawKey) return null;

    const existing = await this.prisma.drawResult.findUnique({
      where: { lotteryType_drawKey: { lotteryType, drawKey } },
    });

    const record = existing
      ? await this.prisma.drawResult.update({
          where: { id: existing.id },
          data: {
            drawnNumbers: params.drawnNumbers,
            ...(params.notes?.trim() ? { notes: params.notes.trim() } : {}),
            ...(params.recordedById
              ? { recordedById: params.recordedById }
              : {}),
          },
        })
      : await this.prisma.drawResult.create({
          data: {
            lotteryType,
            drawReference,
            drawKey,
            drawDate: params.drawDate || null,
            drawnNumbers: params.drawnNumbers,
            notes: params.notes?.trim() || null,
            recordedById: params.recordedById || null,
          },
        });

    await this.syncMatchingPools({
      lotteryType,
      drawKey,
      drawnNumbers: params.drawnNumbers,
      notes: record.notes,
      recordedAt: new Date(),
    });

    return record;
  }
}
