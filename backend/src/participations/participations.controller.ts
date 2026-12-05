import {
  BadRequestException,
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
import { Throttle } from '@nestjs/throttler';
import {
  AppUser,
  PaymentStatus,
  SubscriptionTier,
  UserRole,
} from '@prisma/client';
import { RequireSubscription } from '../billing/decorators/require-subscription.decorator';
import { SubscriptionGuard } from '../billing/guards/subscription.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ApprovedUserGuard } from '../common/guards/approved-user.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import {
  createMulterOptions,
  validateUploadedFileSignature,
} from '../common/multer.config';
import { AdminCreateParticipationDto } from './dto/admin-create-participation.dto';
import { CreateParticipationDto } from './dto/create-participation.dto';
import { WithdrawRegretDto } from './dto/withdraw-regret.dto';
import { ParticipationsService } from './participations.service';

@Controller()
@UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard, SubscriptionGuard)
export class ParticipationsController {
  constructor(private readonly service: ParticipationsService) {}

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('pools/:poolId/participations')
  @RequireSubscription(SubscriptionTier.PARTICIPANT)
  @UseInterceptors(FileInterceptor('receipt', createMulterOptions('receipts')))
  create(
    @Param('poolId') poolId: string,
    @CurrentUser() user: AppUser,
    @Body() dto: CreateParticipationDto,
    @UploadedFile() receipt?: Express.Multer.File,
  ) {
    validateUploadedFileSignature(receipt);
    return this.service.create(poolId, user.id, dto, receipt);
  }

  @Post('pools/:poolId/participations/manual')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  createManual(
    @Param('poolId') poolId: string,
    @CurrentUser() actor: AppUser,
    @Body() dto: AdminCreateParticipationDto,
  ) {
    return this.service.createManualByAdmin(poolId, actor, dto);
  }

  @Throttle({ default: { ttl: 60_000, limit: 15 } })
  @Patch('participations/:id/receipt')
  @UseInterceptors(FileInterceptor('receipt', createMulterOptions('receipts')))
  attachReceipt(
    @Param('id') id: string,
    @CurrentUser() user: AppUser,
    @UploadedFile() receipt?: Express.Multer.File,
  ) {
    if (!receipt) {
      throw new BadRequestException('Selecione o arquivo do comprovante.');
    }
    validateUploadedFileSignature(receipt);
    return this.service.attachReceipt(id, user.id, receipt);
  }

  @Get('participations/my-prize-credits')
  getMyPrizeCredits(@CurrentUser() user: AppUser) {
    return this.service.getAvailablePrizeCredits(user.id);
  }

  @Get('participations/pending')
  @Roles(UserRole.ADMIN)
  findPending() {
    return this.service.findPending();
  }

  @Patch('participations/:id/confirm')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  confirm(@Param('id') id: string, @CurrentUser() actor: AppUser) {
    return this.service.updateStatus(id, PaymentStatus.CONFIRMED, actor);
  }

  @Patch('participations/:id/reject')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  reject(@Param('id') id: string, @CurrentUser() actor: AppUser) {
    return this.service.updateStatus(id, PaymentStatus.REJECTED, actor);
  }

  @Patch('participations/:id/revert')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  revert(@Param('id') id: string, @CurrentUser() actor: AppUser) {
    return this.service.updateStatus(id, PaymentStatus.PENDING, actor);
  }

  @Post('participations/:id/withdraw-regret')
  withdrawByRegret(
    @Param('id') id: string,
    @CurrentUser() user: AppUser,
    @Body() dto: WithdrawRegretDto,
  ) {
    return this.service.withdrawByRegret(id, user.id, dto.reason);
  }
}
