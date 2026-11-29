import { FeedbackCategory } from '@prisma/client';
import {
  IsEnum,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateFeedbackDto {
  @IsEnum(FeedbackCategory, {
    message:
      'Categoria inválida. Escolha FEEDBACK, BUG, IMPROVEMENT, REQUEST ou OTHER.',
  })
  category!: FeedbackCategory;

  @IsString()
  @IsNotEmpty({ message: 'Informe um assunto.' })
  @MinLength(3, { message: 'O assunto deve ter no mínimo 3 caracteres.' })
  @MaxLength(140, { message: 'O assunto deve ter no máximo 140 caracteres.' })
  subject!: string;

  @IsString()
  @IsNotEmpty({ message: 'Descreva sua mensagem.' })
  @MinLength(5, { message: 'A mensagem deve ter no mínimo 5 caracteres.' })
  @MaxLength(2000, { message: 'A mensagem deve ter no máximo 2000 caracteres.' })
  message!: string;
}
