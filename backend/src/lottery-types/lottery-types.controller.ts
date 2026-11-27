import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { ApprovedUserGuard } from '../common/guards/approved-user.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateLotteryTypeDto } from './dto/create-lottery-type.dto';
import { UpdateLotteryTypeDto } from './dto/update-lottery-type.dto';
import { LotteryTypesService } from './lottery-types.service';

@Controller('lottery-types')
@UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
export class LotteryTypesController {
  constructor(private readonly service: LotteryTypesService) {}

  @Get()
  findActive() {
    return this.service.findActive();
  }

  @Get('all')
  @Roles(UserRole.ADMIN)
  findAll() {
    return this.service.findAll();
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreateLotteryTypeDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateLotteryTypeDto) {
    return this.service.update(id, dto);
  }

  @Patch(':id/toggle')
  @Roles(UserRole.ADMIN)
  toggleActive(@Param('id') id: string) {
    return this.service.toggleActive(id);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
