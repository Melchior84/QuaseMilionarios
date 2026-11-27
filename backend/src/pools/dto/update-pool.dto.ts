import { PoolStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class UpdatePoolDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  lotteryType?: string;

  @IsOptional()
  @IsString()
  drawReference?: string;

  @IsOptional()
  @IsDateString()
  drawAt?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prizeAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  quotaPrice?: number;

  @IsOptional()
  @IsString()
  pixPayload?: string;

  @IsOptional()
  @IsString()
  pixReceiverName?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(PoolStatus)
  status?: PoolStatus;
}
