import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AuditContextInterceptor } from './audit/audit-context.interceptor';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { BillingModule } from './billing/billing.module';
import { DrawResultsModule } from './draw-results/draw-results.module';
import { FeedbackModule } from './feedback/feedback.module';
import { GroupsModule } from './groups/groups.module';
import { LotteryTypesModule } from './lottery-types/lottery-types.module';
import { MailModule } from './mail/mail.module';
import { ParticipationsModule } from './participations/participations.module';
import { PoolsModule } from './pools/pools.module';
import { PrismaModule } from './prisma/prisma.module';
import { TrustedDomainsModule } from './trusted-domains/trusted-domains.module';
import { UploadsModule } from './uploads/uploads.module';
import { UsersModule } from './users/users.module';
import { WalletModule } from './wallet/wallet.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 60,
      },
    ]),
    PrismaModule,
    MailModule,
    AuthModule,
    BillingModule,
    UsersModule,
    GroupsModule,
    TrustedDomainsModule,
    LotteryTypesModule,
    DrawResultsModule,
    PoolsModule,
    ParticipationsModule,
    AuditModule,
    UploadsModule,
    FeedbackModule,
    WalletModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditContextInterceptor,
    },
  ],
})
export class AppModule {}
