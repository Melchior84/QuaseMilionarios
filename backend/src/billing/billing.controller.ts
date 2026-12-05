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
import { AppUser, UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ApprovedUserGuard } from '../common/guards/approved-user.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { BillingService } from './billing.service';
import {
  GrantSubscriptionDto,
  UpdateBillingConfigDto,
  UpdatePlanDto,
} from './dto/billing.dto';

@Controller()
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('billing/plans')
  getPublicPlans() {
    return this.billingService.getPublicPlans();
  }

  @Get('billing/me')
  @UseGuards(JwtAuthGuard, ApprovedUserGuard)
  getMyBillingStatus(@CurrentUser() user: AppUser) {
    return this.billingService.getMyBillingStatus(user);
  }

  @Get('admin/billing/overview')
  @UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  getAdminOverview() {
    return this.billingService.getAdminOverview();
  }

  @Patch('admin/billing/config')
  @UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  updateConfig(@Body() dto: UpdateBillingConfigDto) {
    return this.billingService.updateConfig(dto);
  }

  @Patch('admin/billing/plans/:id')
  @UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  updatePlan(@Param('id') id: string, @Body() dto: UpdatePlanDto) {
    return this.billingService.updatePlan(id, dto);
  }

  @Post('admin/billing/users/:userId/grant')
  @UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  grantUserSubscription(
    @Param('userId') userId: string,
    @Body() dto: GrantSubscriptionDto,
    @CurrentUser() admin: AppUser,
  ) {
    return this.billingService.grantUserSubscription(userId, dto, admin);
  }

  @Delete('admin/billing/subscriptions/:id')
  @UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  revokeUserSubscription(@Param('id') id: string) {
    return this.billingService.revokeUserSubscription(id);
  }
}
