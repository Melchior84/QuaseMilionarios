import { Controller, Get } from '@nestjs/common';
import { PoolsService } from './pools.service';

@Controller('public')
export class PublicPoolsController {
  constructor(private readonly poolsService: PoolsService) {}

  @Get('overview')
  getOverview() {
    return this.poolsService.getPublicOverview();
  }
}
