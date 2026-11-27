import { IsNotEmpty, IsString } from 'class-validator';

export class GoogleAuthDto {
  @IsString({ message: 'Credencial do Google inválida.' })
  @IsNotEmpty({ message: 'Informe a credencial do Google.' })
  credential: string;
}
