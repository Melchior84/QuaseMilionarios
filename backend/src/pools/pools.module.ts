import { Module } from '@nestjs/common';
import { PoolsController } from './pools.controller';
import { PoolsService } from './pools.service';
import { PublicPoolsController } from './public-pools.controller';

@Module({
  controllers: [PoolsController, PublicPoolsController],
  providers: [PoolsService],
})
export class PoolsModule {}
