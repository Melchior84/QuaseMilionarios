import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreatePoolDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome do bolão.' })
  name: string;

  @IsString()
  @IsNotEmpty({ message: 'Informe a loteria/sorteio.' })
  lotteryType: string;

  @IsString()
  @IsNotEmpty({ message: 'Informe a referência do sorteio (ex: Concurso 2810).' })
  drawReference: string;

  @IsDateString({}, { message: 'Informe uma data e hora válida para o sorteio.' })
  drawAt: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'A quantidade de concursos deve ser um número inteiro.' })
  @Min(1, { message: 'O bolão deve ter pelo menos 1 concurso.' })
  @Max(50, { message: 'O máximo permitido por série é 50 concursos.' })
  plannedDrawsCount?: number;

  @IsDateString(
    {},
    { message: 'Informe a data e hora limite para ingressar no bolão.' },
  )
  joinDeadlineAt: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  allowMultipleQuotas?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Informe o valor estimado do prêmio.' })
  @Min(0)
  prizeAmount?: number;

  @Type(() => Number)
  @IsNumber({}, { message: 'Informe o valor da cota por participante.' })
  @Min(0.01, { message: 'O valor da cota deve ser maior que zero.' })
  quotaPrice: number;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  hasServiceFee?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Informe um valor numérico válido para o rateio de custos.' })
  @Min(0, { message: 'O rateio de custos não pode ser negativo.' })
  serviceFee?: number;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  showServiceFeeToParticipants?: boolean;

  @IsString()
  @IsNotEmpty({ message: 'Informe o código PIX Copia e Cola.' })
  pixPayload: string;

  @IsOptional()
  @IsString()
  pixReceiverName?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  groupId?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  groupIds?: string[];
}
