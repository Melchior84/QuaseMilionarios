import { Module } from '@nestjs/common';
import { TrustedDomainsController } from './trusted-domains.controller';
import { TrustedDomainsService } from './trusted-domains.service';

@Module({
  controllers: [TrustedDomainsController],
  providers: [TrustedDomainsService],
})
export class TrustedDomainsModule {}
