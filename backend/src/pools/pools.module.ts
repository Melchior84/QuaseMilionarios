import { Module } from '@nestjs/common';
import { DrawResultsModule } from '../draw-results/draw-results.module';
import { PoolsController } from './pools.controller';
import { PoolsService } from './pools.service';
import { PublicPoolsController } from './public-pools.controller';

@Module({
  imports: [DrawResultsModule],
  controllers: [PoolsController, PublicPoolsController],
  providers: [PoolsService],
})
export class PoolsModule {}
