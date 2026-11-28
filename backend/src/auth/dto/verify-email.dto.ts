import { IsNotEmpty, IsString } from 'class-validator';

export class VerifyEmailDto {
  @IsString({ message: 'Token de confirmação inválido.' })
  @IsNotEmpty({ message: 'Informe o token de confirmação.' })
  token: string;
}
