import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SettleCreditDto {
  @IsOptional()
  @IsBoolean()
  settled?: boolean;
}

export class SettleOrganizerPairDto {
  @IsString()
  @IsNotEmpty()
  fromOrganizerId: string;

  @IsString()
  @IsNotEmpty()
  toOrganizerId: string;
}
