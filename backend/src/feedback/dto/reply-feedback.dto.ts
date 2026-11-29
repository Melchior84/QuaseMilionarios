import { FeedbackStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReplyFeedbackDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000, {
    message: 'A resposta deve ter no máximo 2000 caracteres.',
  })
  adminReply?: string;

  @IsOptional()
  @IsEnum(FeedbackStatus, {
    message: 'Status inválido. Escolha OPEN, IN_REVIEW, RESOLVED ou CLOSED.',
  })
  status?: FeedbackStatus;
}
