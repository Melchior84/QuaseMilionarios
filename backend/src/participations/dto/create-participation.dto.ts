import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateParticipationDto {
  @Type(() => Number)
  @IsInt({ message: 'A quantidade de cotas deve ser um número inteiro.' })
  @Min(1, { message: 'Escolha pelo menos 1 cota.' })
  @Max(100, { message: 'Máximo de 100 cotas por solicitação.' })
  quotas: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  serviceFeeAcknowledged?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  usePrizeCredit?: boolean;
}
