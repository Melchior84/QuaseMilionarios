import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AppUser, PaymentStatus, UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ApprovedUserGuard } from '../common/guards/approved-user.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { createMulterOptions } from '../common/multer.config';
import { CreateParticipationDto } from './dto/create-participation.dto';
import { ParticipationsService } from './participations.service';

@Controller()
@UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
export class ParticipationsController {
  constructor(private readonly service: ParticipationsService) {}

  @Post('pools/:poolId/participations')
  @UseInterceptors(FileInterceptor('receipt', createMulterOptions('receipts')))
  create(
    @Param('poolId') poolId: string,
    @CurrentUser() user: AppUser,
    @Body() dto: CreateParticipationDto,
    @UploadedFile() receipt?: Express.Multer.File,
  ) {
    return this.service.create(poolId, user.id, dto, receipt);
  }

  @Get('participations/pending')
  @Roles(UserRole.ADMIN)
  findPending() {
    return this.service.findPending();
  }

  @Patch('participations/:id/confirm')
  @Roles(UserRole.ADMIN)
  confirm(@Param('id') id: string, @CurrentUser() admin: AppUser) {
    return this.service.updateStatus(id, PaymentStatus.CONFIRMED, admin.id);
  }

  @Patch('participations/:id/reject')
  @Roles(UserRole.ADMIN)
  reject(@Param('id') id: string, @CurrentUser() admin: AppUser) {
    return this.service.updateStatus(id, PaymentStatus.REJECTED, admin.id);
  }

  @Patch('participations/:id/revert')
  @Roles(UserRole.ADMIN)
  revert(@Param('id') id: string, @CurrentUser() admin: AppUser) {
    return this.service.updateStatus(id, PaymentStatus.PENDING, admin.id);
  }
}
