import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateLotteryTypeDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome do tipo de jogo.' })
  @MaxLength(80)
  name: string;

  @Type(() => Number)
  @IsNumber({}, { message: 'Informe o valor do jogo.' })
  @Min(0.01, { message: 'O valor do jogo deve ser maior que zero.' })
  betPrice: number;

  @Type(() => Number)
  @IsInt({ message: 'A quantidade mínima de dezenas deve ser um número inteiro.' })
  @Min(1)
  @Max(100)
  minNumbers: number;

  @Type(() => Number)
  @IsInt({ message: 'A quantidade máxima de dezenas deve ser um número inteiro.' })
  @Min(1)
  @Max(100)
  maxNumbers: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'A quantidade de números sorteados deve ser um número inteiro.' })
  @Min(1)
  @Max(100)
  drawnNumbersCount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O número inicial do volante deve ser um inteiro.' })
  @Min(0)
  @Max(999)
  numberRangeMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O número final do volante deve ser um inteiro.' })
  @Min(1)
  @Max(999)
  numberRangeMax?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  active?: boolean;
}
