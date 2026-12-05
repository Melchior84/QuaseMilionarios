import { SetMetadata } from '@nestjs/common';
import { SubscriptionTier } from '@prisma/client';

export const REQUIRE_SUBSCRIPTION_KEY = 'require_subscription_tier';

export const RequireSubscription = (tier: SubscriptionTier) =>
  SetMetadata(REQUIRE_SUBSCRIPTION_KEY, tier);
