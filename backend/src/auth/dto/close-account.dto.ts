import { IsNotEmpty, IsString } from 'class-validator';

export class CloseAccountDto {
  @IsString({ message: 'Informe a palavra de confirmação.' })
  @IsNotEmpty({ message: 'Digite ENCERRAR para confirmar o encerramento da conta.' })
  confirmation: string;
}
