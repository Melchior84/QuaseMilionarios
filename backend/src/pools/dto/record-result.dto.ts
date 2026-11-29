import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class RecordResultDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe as dezenas sorteadas.' })
  drawnNumbers: string;

  @IsOptional()
  @IsString()
  resultNotes?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Informe um valor numérico válido para o prêmio recebido.' })
  @Min(0, { message: 'O valor do prêmio recebido não pode ser negativo.' })
  wonPrizeAmount?: number;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  markAsFinished?: boolean;
}
