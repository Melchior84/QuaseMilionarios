import { IsNotEmpty, IsString } from 'class-validator';

export class MergeUsersDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe a conta duplicada (origem) a ser mesclada.' })
  sourceUserId: string;

  @IsString()
  @IsNotEmpty({ message: 'Informe a conta principal (destino) que será mantida.' })
  targetUserId: string;
}
