import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { AppUser, PoolStatus, SubscriptionTier, UserRole } from '@prisma/client';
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
import { AdminRewindPoolStatusDto } from './dto/admin-rewind-pool-status.dto';
import { CreatePoolGameDto } from './dto/create-pool-game.dto';
import { CreatePoolDto } from './dto/create-pool.dto';
import {
  CopyDrawGamesDto,
  CreatePoolDrawDto,
  UpdatePoolDrawDto,
} from './dto/manage-pool-draw.dto';
import { RecordResultDto } from './dto/record-result.dto';
import { UpdatePoolDto } from './dto/update-pool.dto';
import { UpdatePrizePayoutDto } from './dto/update-prize-payout.dto';
import { PoolsService } from './pools.service';

@Controller('pools')
@UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard, SubscriptionGuard)
export class PoolsController {
  constructor(private readonly poolsService: PoolsService) {}

  @Get()
  findAll(
    @CurrentUser() user: AppUser,
    @Query('status') status?: PoolStatus,
    @Query('mine') mine?: string,
  ) {
    return this.poolsService.findAll(user, status, mine === 'true');
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AppUser) {
    return this.poolsService.findOne(id, user);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  @RequireSubscription(SubscriptionTier.ORGANIZER)
  create(@Body() dto: CreatePoolDto, @CurrentUser() actor: AppUser) {
    return this.poolsService.create(dto, actor.id);
  }

  @Patch(':id/admin-status')
  @Roles(UserRole.ADMIN)
  adminSetPoolStatus(
    @Param('id') id: string,
    @Body() dto: AdminRewindPoolStatusDto,
    @CurrentUser() admin: AppUser,
  ) {
    return this.poolsService.adminSetPoolStatus(id, dto, admin);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePoolDto,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.update(id, dto, actor);
  }

  @Post(':id/send-closing-emails')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  sendClosingEmails(
    @Param('id') id: string,
    @Body('drawId') drawId: string | undefined,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.sendClosingEmails(id, actor, drawId);
  }

  @Post(':id/validate-participants')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  validateParticipants(@Param('id') id: string, @CurrentUser() actor: AppUser) {
    return this.poolsService.validateParticipants(id, actor);
  }

  @Patch(':id/result')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  recordResult(
    @Param('id') id: string,
    @Body() dto: RecordResultDto,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.recordResult(id, dto, actor);
  }

  @Post(':id/send-result-emails')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  sendResultEmails(
    @Param('id') id: string,
    @Body('drawId') drawId: string | undefined,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.sendResultEmails(id, actor, drawId);
  }

  @Post(':id/revert-prize')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  revertPrize(
    @Param('id') id: string,
    @Body('drawId') drawId: string | undefined,
    @Body('reason') reason: string | undefined,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.revertPrize(id, actor, drawId, reason);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  remove(@Param('id') id: string, @CurrentUser() actor: AppUser) {
    return this.poolsService.remove(id, actor);
  }

  @Post(':id/draws')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  addDraw(
    @Param('id') id: string,
    @Body() dto: CreatePoolDrawDto,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.addDraw(id, dto, actor);
  }

  @Patch(':id/draws/:drawId')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  updateDraw(
    @Param('id') id: string,
    @Param('drawId') drawId: string,
    @Body() dto: UpdatePoolDrawDto,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.updateDraw(id, drawId, dto, actor);
  }

  @Delete(':id/draws/:drawId')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  removeDraw(
    @Param('id') id: string,
    @Param('drawId') drawId: string,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.removeDraw(id, drawId, actor);
  }

  @Post(':id/draws/:drawId/copy-games')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  copyDrawGames(
    @Param('id') id: string,
    @Param('drawId') drawId: string,
    @Body() dto: CopyDrawGamesDto,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.copyDrawGames(id, drawId, dto, actor);
  }

  @Post(':id/games')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  addGame(
    @Param('id') id: string,
    @Body() dto: CreatePoolGameDto,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.addGame(id, dto, actor);
  }

  @Patch(':id/games/:gameId')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  updateGame(
    @Param('id') id: string,
    @Param('gameId') gameId: string,
    @Body() dto: CreatePoolGameDto,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.updateGame(id, gameId, dto, actor);
  }

  @Delete(':id/games/:gameId')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  removeGame(
    @Param('id') id: string,
    @Param('gameId') gameId: string,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.removeGame(id, gameId, actor);
  }

  @Throttle({ default: { ttl: 60_000, limit: 15 } })
  @Post(':id/tickets')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  @UseInterceptors(FileInterceptor('file', createMulterOptions('tickets')))
  addTicket(
    @Param('id') id: string,
    @Body('title') title: string,
    @Body('drawId') drawId: string | undefined,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() actor: AppUser,
  ) {
    if (!file) {
      throw new BadRequestException('Anexe a imagem ou PDF do bilhete.');
    }
    validateUploadedFileSignature(file);
    return this.poolsService.addTicket(id, title, file, actor, drawId);
  }

  @Delete(':id/tickets/:ticketId')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  removeTicket(
    @Param('id') id: string,
    @Param('ticketId') ticketId: string,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.removeTicket(id, ticketId, actor);
  }

  @Patch(':id/prize-payout/:userId')
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  updatePrizePayout(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Body() dto: UpdatePrizePayoutDto,
    @CurrentUser() actor: AppUser,
  ) {
    return this.poolsService.updatePrizePayout(id, userId, dto.paid, actor);
  }
}
