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
import {
  ApproveUserDto,
  UpdateUserGroupsDto,
} from './dto/update-user-groups.dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.ORGANIZER)
  findAll(
    @CurrentUser() user: AppUser,
    @Query('status') status?: ApprovalStatus,
  ) {
    return this.usersService.findAll(status, user);
  }

  @Patch(':id/approve')
  @Roles(UserRole.ADMIN)
  approve(
    @Param('id') id: string,
    @Body() dto: ApproveUserDto,
    @CurrentUser() admin: AppUser,
  ) {
    return this.usersService.approve(id, admin.id, dto?.groupIds);
  }

  @Patch(':id/groups')
  @Roles(UserRole.ADMIN)
  updateGroups(@Param('id') id: string, @Body() dto: UpdateUserGroupsDto) {
    return this.usersService.updateGroups(id, dto.groupIds);
  }

  @Patch(':id/reject')
  @Roles(UserRole.ADMIN)
  reject(@Param('id') id: string, @CurrentUser() admin: AppUser) {
    return this.usersService.reject(id, admin.id);
  }

  @Patch(':id/role')
  @Roles(UserRole.ADMIN)
  updateRole(
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
    @CurrentUser() admin: AppUser,
  ) {
    return this.usersService.updateRole(id, dto.role, admin.id);
  }

  @Patch(':id/auditor')
  @Roles(UserRole.ADMIN)
  updateAuditor(@Param('id') id: string, @Body() dto: UpdateUserAuditorDto) {
    return this.usersService.updateAuditor(id, dto.isAuditor);
  }

  @HttpCode(200)
  @Post('merge')
  @Roles(UserRole.ADMIN)
  mergeUsers(@Body() dto: MergeUsersDto, @CurrentUser() admin: AppUser) {
    return this.usersService.mergeUsers(dto, admin);
  }

  @HttpCode(200)
  @Post(':id/reset-password')
  @Roles(UserRole.ADMIN)
  resetPassword(@Param('id') id: string, @CurrentUser() admin: AppUser) {
    return this.usersService.resetPassword(id, admin);
  }
}
