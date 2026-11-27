import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller';
import { AuditContextInterceptor } from './audit/audit-context.interceptor';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { LotteryTypesModule } from './lottery-types/lottery-types.module';
import { MailModule } from './mail/mail.module';
import { ParticipationsModule } from './participations/participations.module';
import { PoolsModule } from './pools/pools.module';
import { PrismaModule } from './prisma/prisma.module';
import { TrustedDomainsModule } from './trusted-domains/trusted-domains.module';
import { UploadsModule } from './uploads/uploads.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    MailModule,
    AuthModule,
    UsersModule,
    TrustedDomainsModule,
    LotteryTypesModule,
    PoolsModule,
    ParticipationsModule,
    AuditModule,
    UploadsModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditContextInterceptor,
    },
  ],
})
export class AppModule {}
