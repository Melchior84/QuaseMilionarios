import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class FeedbackMessageDto {
  @IsString()
  @IsNotEmpty({ message: 'Escreva uma mensagem.' })
  @MinLength(1, { message: 'Escreva uma mensagem.' })
  @MaxLength(2000, {
    message: 'A mensagem deve ter no máximo 2000 caracteres.',
  })
  content!: string;
}
