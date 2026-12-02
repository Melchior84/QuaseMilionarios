import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpsertDrawResultDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o tipo de jogo (ex.: Mega-Sena).' })
  @MaxLength(80)
  lotteryType: string;

  @IsString()
  @IsNotEmpty({ message: 'Informe o concurso / referência do sorteio.' })
  @MaxLength(80)
  drawReference: string;

  @IsOptional()
  @IsDateString({}, { message: 'Informe uma data de sorteio válida.' })
  drawDate?: string;

  @IsString()
  @IsNotEmpty({ message: 'Informe as dezenas sorteadas.' })
  @MaxLength(255)
  drawnNumbers: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
