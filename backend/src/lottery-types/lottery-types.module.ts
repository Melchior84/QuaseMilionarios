import { Module } from '@nestjs/common';
import { LotteryTypesController } from './lottery-types.controller';
import { LotteryTypesService } from './lottery-types.service';

@Module({
  controllers: [LotteryTypesController],
  providers: [LotteryTypesService],
  exports: [LotteryTypesService],
})
export class LotteryTypesModule {}
