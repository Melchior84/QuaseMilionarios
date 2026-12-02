import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApprovalStatus, AppUser, UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ApprovedUserGuard } from '../common/guards/approved-user.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { MergeUsersDto } from './dto/merge-users.dto';
import {
  UpdateUserAuditorDto,
  UpdateUserRoleDto,
} from './dto/update-user-access.dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  findAll(@Query('status') status?: ApprovalStatus) {
    return this.usersService.findAll(status);
  }

  @Patch(':id/approve')
  approve(@Param('id') id: string, @CurrentUser() admin: AppUser) {
    return this.usersService.approve(id, admin.id);
  }

  @Patch(':id/reject')
  reject(@Param('id') id: string, @CurrentUser() admin: AppUser) {
    return this.usersService.reject(id, admin.id);
  }

  @Patch(':id/role')
  updateRole(
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
    @CurrentUser() admin: AppUser,
  ) {
    return this.usersService.updateRole(id, dto.role, admin.id);
  }

  @Patch(':id/auditor')
  updateAuditor(@Param('id') id: string, @Body() dto: UpdateUserAuditorDto) {
    return this.usersService.updateAuditor(id, dto.isAuditor);
  }

  @HttpCode(200)
  @Post('merge')
  mergeUsers(@Body() dto: MergeUsersDto, @CurrentUser() admin: AppUser) {
    return this.usersService.mergeUsers(dto, admin);
  }

  @HttpCode(200)
  @Post(':id/reset-password')
  resetPassword(@Param('id') id: string, @CurrentUser() admin: AppUser) {
    return this.usersService.resetPassword(id, admin);
  }
}
