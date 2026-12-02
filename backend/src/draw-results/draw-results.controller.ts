import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AppUser, UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ApprovedUserGuard } from '../common/guards/approved-user.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { DrawResultsService } from './draw-results.service';
import { UpsertDrawResultDto } from './dto/upsert-draw-result.dto';

@Controller('results')
@UseGuards(JwtAuthGuard, ApprovedUserGuard)
export class DrawResultsController {
  constructor(private readonly drawResultsService: DrawResultsService) {}

  @Get()
  findAll(
    @Query('lotteryType') lotteryType: string | undefined,
    @CurrentUser() user: AppUser,
  ) {
    return this.drawResultsService.findAll(lotteryType, user.id);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  create(@Body() dto: UpsertDrawResultDto, @CurrentUser() admin: AppUser) {
    return this.drawResultsService.create(dto, admin);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  update(
    @Param('id') id: string,
    @Body() dto: UpsertDrawResultDto,
    @CurrentUser() admin: AppUser,
  ) {
    return this.drawResultsService.update(id, dto, admin);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.drawResultsService.remove(id);
  }
}
