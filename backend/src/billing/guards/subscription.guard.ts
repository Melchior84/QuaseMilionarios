import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppUser, SubscriptionTier } from '@prisma/client';
import { BillingService } from '../billing.service';
import { REQUIRE_SUBSCRIPTION_KEY } from '../decorators/require-subscription.decorator';

@Injectable()
export class SubscriptionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly billingService: BillingService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredTier = this.reflector.getAllAndOverride<
      SubscriptionTier | undefined
    >(REQUIRE_SUBSCRIPTION_KEY, [context.getHandler(), context.getClass()]);

    if (!requiredTier) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{ user?: AppUser }>();
    const user = request.user;
    if (!user) {
      return false;
    }

    const allowed = await this.billingService.checkUserAccess(
      user,
      requiredTier,
    );

    if (!allowed) {
      const message =
        requiredTier === SubscriptionTier.ORGANIZER
          ? 'É necessária uma assinatura ativa do plano Organizador para criar novos bolões ou séries.'
          : 'É necessária uma assinatura ativa (Participante ou Organizador) para garantir cota em novos bolões.';

      throw new HttpException(
        {
          statusCode: HttpStatus.PAYMENT_REQUIRED,
          code: 'SUBSCRIPTION_REQUIRED',
          requiredTier,
          message,
        },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    return true;
  }
}
