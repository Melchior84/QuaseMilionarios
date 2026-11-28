import { IsString, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @IsString({ message: 'Informe a senha atual ou provisória.' })
  @MinLength(1, { message: 'Informe a senha atual ou provisória.' })
  currentPassword!: string;

  @IsString({ message: 'Informe a nova senha.' })
  @MinLength(6, { message: 'A nova senha deve ter no mínimo 6 caracteres.' })
  newPassword!: string;
}
