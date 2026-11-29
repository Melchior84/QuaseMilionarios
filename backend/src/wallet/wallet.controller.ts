import {
  Body,
  Controller,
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
import { CreateWithdrawalDto } from './dto/create-withdrawal.dto';
import { ProcessWithdrawalDto } from './dto/process-withdrawal.dto';
import {
  SettleCreditDto,
  SettleOrganizerPairDto,
} from './dto/settle-credit.dto';
import { WalletService } from './wallet.service';

@Controller('wallet')
@UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('me')
  getMyWallet(@CurrentUser() user: AppUser) {
    return this.walletService.getMyWallet(user);
  }

  @Post('withdrawals')
  createWithdrawal(
    @CurrentUser() user: AppUser,
    @Body() dto: CreateWithdrawalDto,
  ) {
    return this.walletService.createWithdrawalRequest(user, dto);
  }

  @Patch('withdrawals/:id/cancel')
  cancelMyWithdrawal(@Param('id') id: string, @CurrentUser() user: AppUser) {
    return this.walletService.cancelMyWithdrawal(id, user.id);
  }

  @Get('admin/withdrawals')
  @Roles(UserRole.ADMIN)
  findAllAdminWithdrawals() {
    return this.walletService.findAllAdminWithdrawals();
  }

  @Patch('admin/withdrawals/:id/pay')
  @Roles(UserRole.ADMIN)
  markPaid(
    @Param('id') id: string,
    @CurrentUser() admin: AppUser,
    @Body() dto: ProcessWithdrawalDto,
  ) {
    return this.walletService.markWithdrawalPaid(id, admin.id, dto.adminNotes);
  }

  @Patch('admin/withdrawals/:id/cancel')
  @Roles(UserRole.ADMIN)
  cancelByAdmin(
    @Param('id') id: string,
    @CurrentUser() admin: AppUser,
    @Body() dto: ProcessWithdrawalDto,
  ) {
    return this.walletService.cancelWithdrawalByAdmin(
      id,
      admin.id,
      dto.adminNotes,
    );
  }

  @Get('admin/settlements')
  @Roles(UserRole.ADMIN)
  findOrganizerSettlements() {
    return this.walletService.findOrganizerSettlements();
  }

  @Patch('admin/settlements/settle-pair')
  @Roles(UserRole.ADMIN)
  settleOrganizerPair(
    @Body() dto: SettleOrganizerPairDto,
    @CurrentUser() admin: AppUser,
  ) {
    return this.walletService.settleOrganizerPair(
      dto.fromOrganizerId,
      dto.toOrganizerId,
      admin.id,
    );
  }

  @Patch('admin/settlements/:id/settle')
  @Roles(UserRole.ADMIN)
  settleCreditUsage(
    @Param('id') id: string,
    @Body() dto: SettleCreditDto,
    @CurrentUser() admin: AppUser,
  ) {
    return this.walletService.settleCreditUsage(
      id,
      dto.settled ?? true,
      admin.id,
    );
  }
}
