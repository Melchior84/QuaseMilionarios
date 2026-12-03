import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export const ADMIN_REWIND_TARGET_STATUSES = [
  'OPEN',
  'VALIDATING_PARTICIPANTS',
  'AWAITING_DRAW',
  'AWAITING_RESULT',
] as const;

export type AdminRewindTargetStatus =
  (typeof ADMIN_REWIND_TARGET_STATUSES)[number];

export class AdminRewindPoolStatusDto {
  @IsIn(ADMIN_REWIND_TARGET_STATUSES, {
    message:
      'Status de destino inválido. Use OPEN, VALIDATING_PARTICIPANTS, AWAITING_DRAW ou AWAITING_RESULT.',
  })
  targetStatus: AdminRewindTargetStatus;

  @IsOptional()
  @IsDateString({}, { message: 'Informe uma data/hora válida para o novo prazo de ingresso.' })
  newJoinDeadlineAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
