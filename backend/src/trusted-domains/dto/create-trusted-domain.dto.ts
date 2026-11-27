import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateTrustedDomainDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o domínio (ex: empresa.com.br).' })
  domain: string;

  @IsOptional()
  @IsString()
  description?: string;
}
