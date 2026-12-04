import { PoolStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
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
  @IsDateString()
  joinDeadlineAt?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  allowMultipleQuotas?: boolean;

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
  @Type(() => Boolean)
  @IsBoolean()
  hasServiceFee?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  serviceFee?: number;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  showServiceFeeToParticipants?: boolean;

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
  @IsString()
  closingNotes?: string;

  @IsOptional()
  @IsEnum(PoolStatus)
  status?: PoolStatus;

  @IsOptional()
  @IsString()
  groupId?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  groupIds?: string[];
}
