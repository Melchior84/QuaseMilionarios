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
import { AppUser, PoolStatus, UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ApprovedUserGuard } from '../common/guards/approved-user.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import {
  createMulterOptions,
  validateUploadedFileSignature,
} from '../common/multer.config';
import { CreatePoolGameDto } from './dto/create-pool-game.dto';
import { CreatePoolDto } from './dto/create-pool.dto';
import { RecordResultDto } from './dto/record-result.dto';
import { UpdatePoolDto } from './dto/update-pool.dto';
import { UpdatePrizePayoutDto } from './dto/update-prize-payout.dto';
import { PoolsService } from './pools.service';

@Controller('pools')
@UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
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
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreatePoolDto, @CurrentUser() admin: AppUser) {
    return this.poolsService.create(dto, admin.id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdatePoolDto) {
    return this.poolsService.update(id, dto);
  }

  @Post(':id/send-closing-emails')
  @Roles(UserRole.ADMIN)
  sendClosingEmails(@Param('id') id: string) {
    return this.poolsService.sendClosingEmails(id);
  }

  @Post(':id/validate-participants')
  @Roles(UserRole.ADMIN)
  validateParticipants(@Param('id') id: string) {
    return this.poolsService.validateParticipants(id);
  }

  @Patch(':id/result')
  @Roles(UserRole.ADMIN)
  recordResult(
    @Param('id') id: string,
    @Body() dto: RecordResultDto,
    @CurrentUser() admin: AppUser,
  ) {
    return this.poolsService.recordResult(id, dto, admin.id);
  }

  @Post(':id/send-result-emails')
  @Roles(UserRole.ADMIN)
  sendResultEmails(@Param('id') id: string) {
    return this.poolsService.sendResultEmails(id);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.poolsService.remove(id);
  }

  @Post(':id/games')
  @Roles(UserRole.ADMIN)
  addGame(@Param('id') id: string, @Body() dto: CreatePoolGameDto) {
    return this.poolsService.addGame(id, dto);
  }

  @Patch(':id/games/:gameId')
  @Roles(UserRole.ADMIN)
  updateGame(
    @Param('id') id: string,
    @Param('gameId') gameId: string,
    @Body() dto: CreatePoolGameDto,
  ) {
    return this.poolsService.updateGame(id, gameId, dto);
  }

  @Delete(':id/games/:gameId')
  @Roles(UserRole.ADMIN)
  removeGame(@Param('id') id: string, @Param('gameId') gameId: string) {
    return this.poolsService.removeGame(id, gameId);
  }

  @Throttle({ default: { ttl: 60_000, limit: 15 } })
  @Post(':id/tickets')
  @Roles(UserRole.ADMIN)
  @UseInterceptors(FileInterceptor('file', createMulterOptions('tickets')))
  addTicket(
    @Param('id') id: string,
    @Body('title') title: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Anexe a imagem ou PDF do bilhete.');
    }
    validateUploadedFileSignature(file);
    return this.poolsService.addTicket(id, title, file);
  }

  @Delete(':id/tickets/:ticketId')
  @Roles(UserRole.ADMIN)
  removeTicket(@Param('id') id: string, @Param('ticketId') ticketId: string) {
    return this.poolsService.removeTicket(id, ticketId);
  }

  @Patch(':id/prize-payout/:userId')
  @Roles(UserRole.ADMIN)
  updatePrizePayout(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Body() dto: UpdatePrizePayoutDto,
    @CurrentUser() admin: AppUser,
  ) {
    return this.poolsService.updatePrizePayout(id, userId, dto.paid, admin.id);
  }
}
