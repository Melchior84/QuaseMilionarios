import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateWithdrawalDto {
  @IsOptional()
  @IsString()
  sourcePoolId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(180, { message: 'A chave PIX deve ter no máximo 180 caracteres.' })
  pixKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400, { message: 'A observação deve ter no máximo 400 caracteres.' })
  notes?: string;
}
