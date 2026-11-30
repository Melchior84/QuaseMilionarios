import { IsOptional, IsString, MaxLength } from 'class-validator';

export class WithdrawRegretDto {
  @IsOptional()
  @IsString()
  @MaxLength(400, {
    message: 'O motivo deve ter no máximo 400 caracteres.',
  })
  reason?: string;
}
