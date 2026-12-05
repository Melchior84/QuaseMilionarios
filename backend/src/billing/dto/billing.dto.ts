import { SubscriptionStatus, SubscriptionTier } from '@prisma/client';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateBillingConfigDto {
  @IsOptional()
  @IsBoolean()
  monetizationEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(90)
  freeTrialDays?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  freeModeNotice?: string | null;
}

export class UpdatePlanDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000_00)
  priceCents?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class GrantSubscriptionDto {
  @IsEnum(SubscriptionTier)
  tier: SubscriptionTier;

  @IsEnum(SubscriptionStatus)
  status: SubscriptionStatus;

  @IsOptional()
  @IsString()
  planId?: string | null;

  @IsOptional()
  @IsDateString()
  currentPeriodEnd?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  exemptReason?: string | null;
}
