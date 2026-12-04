import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpsertGroupDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome do grupo.' })
  @MaxLength(80)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}
