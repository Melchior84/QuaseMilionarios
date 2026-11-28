import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(80, { message: 'O nome de exibição deve ter no máximo 80 caracteres.' })
  displayName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(18)
  cpf?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  whatsappPhone?: string;

  @IsOptional()
  @IsBoolean({ message: 'A preferência de recebimento de e-mails deve ser verdadeira ou falsa.' })
  receiveEmails?: boolean;
}
