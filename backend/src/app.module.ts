import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { ParticipationsModule } from './participations/participations.module';
import { PoolsModule } from './pools/pools.module';
import { PrismaModule } from './prisma/prisma.module';
import { TrustedDomainsModule } from './trusted-domains/trusted-domains.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    TrustedDomainsModule,
    PoolsModule,
    ParticipationsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
