import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreatePoolGameDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe um título para o jogo (ex: Jogo 01).' })
  label: string;

  @IsString()
  @IsNotEmpty({ message: 'Informe as dezenas apostadas.' })
  numbers: string;

  @IsOptional()
  @IsString()
  drawId?: string;
}
