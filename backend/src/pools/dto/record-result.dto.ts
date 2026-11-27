import { Type } from 'class-transformer';
import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class RecordResultDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe as dezenas sorteadas.' })
  drawnNumbers: string;

  @IsOptional()
  @IsString()
  resultNotes?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  markAsFinished?: boolean;
}
