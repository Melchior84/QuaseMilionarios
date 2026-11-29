import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ProcessWithdrawalDto {
  @IsOptional()
  @IsString()
  @MaxLength(400, { message: 'A observação deve ter no máximo 400 caracteres.' })
  adminNotes?: string;
}
