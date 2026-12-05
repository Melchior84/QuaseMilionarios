import { DrawPrizeDestination, PoolDrawStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreatePoolDrawDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe a referência do concurso (ex: 3101).' })
  drawReference: string;

  @IsOptional()
  @IsDateString({}, { message: 'Informe uma data/hora válida para o sorteio.' })
  drawAt?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Informe um valor numérico para o prêmio estimado.' })
  @Min(0)
  estimatedPrize?: number;
}

export class UpdatePoolDrawDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'A referência do concurso não pode ficar vazia.' })
  drawReference?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Informe uma data/hora válida para o sorteio.' })
  drawAt?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Informe um valor numérico para o prêmio estimado.' })
  @Min(0)
  estimatedPrize?: number | null;

  @IsOptional()
  @IsEnum(PoolDrawStatus, { message: 'Status do concurso inválido.' })
  status?: PoolDrawStatus;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Informe um valor numérico válido para o prêmio ganho.' })
  @Min(0, { message: 'O prêmio ganho não pode ser negativo.' })
  wonPrizeAmount?: number;

  @IsOptional()
  @IsEnum(DrawPrizeDestination, {
    message: 'Destino do prêmio inválido (WALLET ou REINVEST).',
  })
  prizeDestination?: DrawPrizeDestination;

  @IsOptional()
  @IsString()
  resultNotes?: string | null;
}

export class CopyDrawGamesDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o concurso de origem dos jogos.' })
  sourceDrawId: string;

  @IsOptional()
  @IsIn(['SINGLE', 'ALL_REMAINING'], {
    message: 'Modo de cópia inválido (SINGLE ou ALL_REMAINING).',
  })
  targetMode?: 'SINGLE' | 'ALL_REMAINING';
}
