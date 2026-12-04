import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { ApprovedUserGuard } from '../common/guards/approved-user.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { UpdateSiteConfigDto } from './dto/update-site-config.dto';
import { PoolsService } from './pools.service';

@Controller('public')
export class PublicPoolsController {
  constructor(private readonly poolsService: PoolsService) {}

  @Get('overview')
  getOverview() {
    return this.poolsService.getPublicOverview();
  }

  @Get('lottery-news')
  getLotteryNews() {
    return this.poolsService.getLotteryNews(3);
  }

  @Get('site-config')
  getSiteConfig() {
    return this.poolsService.getSiteConfig();
  }

  @Patch('site-config')
  @UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  updateSiteConfig(@Body() dto: UpdateSiteConfigDto) {
    return this.poolsService.updateSiteConfig(dto.homePageVariant);
  }
}
