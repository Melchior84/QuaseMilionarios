import { Type } from 'class-transformer';
import {
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class RecordResultDto {
  @IsOptional()
  @IsString()
  drawnNumbers?: string;

  @IsOptional()
  @IsString()
  resultNotes?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Informe um valor numérico válido para o prêmio recebido.' })
  @Min(0, { message: 'O valor do prêmio recebido não pode ser negativo.' })
  wonPrizeAmount?: number;
}
