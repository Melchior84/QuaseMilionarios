import { Module } from '@nestjs/common';
import { DrawResultsController } from './draw-results.controller';
import { DrawResultsService } from './draw-results.service';

@Module({
  controllers: [DrawResultsController],
  providers: [DrawResultsService],
  exports: [DrawResultsService],
})
export class DrawResultsModule {}
