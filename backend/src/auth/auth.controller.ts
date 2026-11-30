import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AppUser } from '@prisma/client';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { clearAuthCookie, setAuthCookie } from './auth-cookie.util';
import { AuthService } from './auth.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CloseAccountDto } from './dto/close-account.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('config')
  config() {
    return this.authService.getPublicConfig();
  }

  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  @Get('check-domain')
  checkDomain(@Query('email') email?: string) {
    return this.authService.checkDomainTrusted(email);
  }

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(200)
  @Post('google')
  async google(
    @Body() dto: GoogleAuthDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, ...safeResult } =
      await this.authService.loginWithGoogle(dto.credential);
    if (accessToken) {
      setAuthCookie(res, accessToken);
    }
    return safeResult;
  }

  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.register(dto);
    if ('accessToken' in result && result.accessToken) {
      setAuthCookie(res, result.accessToken);
      const { accessToken: _omitted, ...safeResult } = result;
      return safeResult;
    }
    return result;
  }

  @Throttle({ default: { ttl: 60_000, limit: 8 } })
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, ...safeResult } = await this.authService.login(dto);
    if (accessToken) {
      setAuthCookie(res, accessToken);
    }
    return safeResult;
  }

  @HttpCode(200)
  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    clearAuthCookie(res);
    return { loggedOut: true };
  }

  @Throttle({ default: { ttl: 60_000, limit: 15 } })
  @HttpCode(200)
  @Post('verify-email')
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, ...safeResult } = await this.authService.verifyEmail(
      dto.token,
    );
    if (accessToken) {
      setAuthCookie(res, accessToken);
    }
    return safeResult;
  }

  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  @HttpCode(200)
  @Post('resend-verification')
  resendVerification(@Body() dto: ResendVerificationDto) {
    return this.authService.resendVerification(dto.email);
  }

  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  @HttpCode(200)
  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(200)
  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.newPassword);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser() user: AppUser) {
    return this.authService.me(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('preferences')
  updatePreferences(
    @CurrentUser() user: AppUser,
    @Body() dto: UpdatePreferencesDto,
  ) {
    return this.authService.updateThemePreference(user.id, dto.themePreference);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('profile')
  updateProfile(
    @CurrentUser() user: AppUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @HttpCode(200)
  @Post('change-password')
  changePassword(
    @CurrentUser() user: AppUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Get('export-data')
  exportMyData(@CurrentUser() user: AppUser) {
    return this.authService.exportMyData(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  @HttpCode(200)
  @Post('close-account')
  async closeAccount(
    @CurrentUser() user: AppUser,
    @Body() dto: CloseAccountDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.closeAccount(
      user.id,
      dto.confirmation,
    );
    clearAuthCookie(res);
    return result;
  }
}
