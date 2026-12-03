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
import { Throttle } from '@nestjs/throttler';
import {
  AppUser,
  FeedbackCategory,
  FeedbackStatus,
  UserRole,
} from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ApprovedUserGuard } from '../common/guards/approved-user.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { FeedbackMessageDto } from './dto/feedback-message.dto';
import { ReplyFeedbackDto } from './dto/reply-feedback.dto';
import { FeedbackService } from './feedback.service';

@Controller('feedback')
@UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
export class FeedbackController {
  constructor(private readonly feedbackService: FeedbackService) {}

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post()
  create(@CurrentUser() user: AppUser, @Body() dto: CreateFeedbackDto) {
    return this.feedbackService.create(user, dto);
  }

  @Get('my')
  findMine(@CurrentUser() user: AppUser) {
    return this.feedbackService.findMine(user.id);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  findAll(
    @Query('status') status?: FeedbackStatus,
    @Query('category') category?: FeedbackCategory,
  ) {
    return this.feedbackService.findAll(status, category);
  }

  @Patch(':id/reply')
  @Roles(UserRole.ADMIN)
  reply(
    @Param('id') id: string,
    @Body() dto: ReplyFeedbackDto,
    @CurrentUser() admin: AppUser,
  ) {
    return this.feedbackService.reply(id, dto, admin);
  }

  @Delete('user/:userId/open')
  @Roles(UserRole.ADMIN)
  removeOpenByUser(@Param('userId') userId: string) {
    return this.feedbackService.removeOpenByUser(userId);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: AppUser) {
    return this.feedbackService.remove(id, user);
  }

  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @Post(':id/messages')
  addMessage(
    @Param('id') id: string,
    @Body() dto: FeedbackMessageDto,
    @CurrentUser() user: AppUser,
  ) {
    return this.feedbackService.addMessage(id, dto.content, user);
  }

  @Patch(':id/messages/:messageId')
  updateMessage(
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @Body() dto: FeedbackMessageDto,
    @CurrentUser() user: AppUser,
  ) {
    return this.feedbackService.updateMessage(id, messageId, dto.content, user);
  }

  @Delete(':id/messages/:messageId')
  deleteMessage(
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @CurrentUser() user: AppUser,
  ) {
    return this.feedbackService.deleteMessage(id, messageId, user);
  }
}
