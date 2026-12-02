import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AdminCreateParticipationDto {
  @IsString()
  @IsNotEmpty({ message: 'Selecione o participante.' })
  userId: string;

  @Type(() => Number)
  @IsInt({ message: 'A quantidade de cotas deve ser um número inteiro.' })
  @Min(1, { message: 'Informe pelo menos 1 cota.' })
  @Max(100, { message: 'Máximo de 100 cotas por inclusão.' })
  quotas: number;

  @IsOptional()
  @IsIn(['CONFIRMED', 'PENDING'], {
    message: 'Status inicial inválido (use CONFIRMED ou PENDING).',
  })
  paymentStatus?: 'CONFIRMED' | 'PENDING';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
