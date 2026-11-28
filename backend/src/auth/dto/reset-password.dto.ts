import { IsString, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @IsString({ message: 'Token de redefinição inválido.' })
  @MinLength(10, { message: 'Token de redefinição inválido.' })
  token!: string;

  @IsString({ message: 'Informe a nova senha.' })
  @MinLength(6, { message: 'A nova senha deve ter no mínimo 6 caracteres.' })
  newPassword!: string;
}
