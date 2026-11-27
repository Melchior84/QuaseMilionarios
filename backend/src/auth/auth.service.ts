import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ApprovalStatus, AppUser, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuthPrismaService } from '../prisma/auth-prisma.service';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private authPrisma: AuthPrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private getAdminEmails(): string[] {
    const raw = this.configService.get<string>('ADMIN_EMAILS') || '';
    return raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
  }

  private async syncAppUser(authUser: {
    id: string;
    name: string;
    email: string;
  }): Promise<AppUser> {
    const normalizedEmail = this.normalizeEmail(authUser.email);

    const existing = await this.prisma.appUser.findFirst({
      where: {
        OR: [{ authUserId: authUser.id }, { email: normalizedEmail }],
      },
    });

    if (existing) {
      if (
        existing.name !== authUser.name ||
        existing.authUserId !== authUser.id
      ) {
        return this.prisma.appUser.update({
          where: { id: existing.id },
          data: {
            name: authUser.name,
            authUserId: authUser.id,
          },
        });
      }
      return existing;
    }

    const totalUsers = await this.prisma.appUser.count();
    const adminEmails = this.getAdminEmails();
    const isInitialAdmin =
      totalUsers === 0 || adminEmails.includes(normalizedEmail);

    let approvalStatus: ApprovalStatus = ApprovalStatus.PENDING;
    let role: UserRole = UserRole.USER;

    if (isInitialAdmin) {
      role = UserRole.ADMIN;
      approvalStatus = ApprovalStatus.APPROVED;
    } else {
      const domain = normalizedEmail.split('@')[1] || '';
      if (domain) {
        const trusted = await this.prisma.trustedDomain.findFirst({
          where: {
            domain: domain.toLowerCase(),
            active: true,
          },
        });
        if (trusted) {
          approvalStatus = ApprovalStatus.APPROVED;
        }
      }
    }

    return this.prisma.appUser.create({
      data: {
        authUserId: authUser.id,
        name: authUser.name,
        email: normalizedEmail,
        role,
        approvalStatus,
        approvedAt:
          approvalStatus === ApprovalStatus.APPROVED ? new Date() : null,
      },
    });
  }

  private signToken(user: AppUser): string {
    return this.jwtService.sign({
      sub: user.id,
      authUserId: user.authUserId,
      email: user.email,
    });
  }

  async register(dto: RegisterDto) {
    const email = this.normalizeEmail(dto.email);

    const existingAuthUser = await this.authPrisma.authUser.findUnique({
      where: { email },
    });

    if (existingAuthUser) {
      throw new ConflictException(
        'Este e-mail já possui conta no Studios Melk Auth. Faça login com sua senha!',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const authUser = await this.authPrisma.authUser.create({
      data: {
        name: dto.name.trim(),
        email,
        passwordHash,
      },
    });

    const appUser = await this.syncAppUser(authUser);
    const accessToken = this.signToken(appUser);

    return {
      accessToken,
      user: appUser,
    };
  }

  async login(dto: LoginDto) {
    const email = this.normalizeEmail(dto.email);

    const authUser = await this.authPrisma.authUser.findUnique({
      where: { email },
    });

    if (!authUser) {
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      authUser.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }

    const appUser = await this.syncAppUser(authUser);
    const accessToken = this.signToken(appUser);

    return {
      accessToken,
      user: appUser,
    };
  }

  async me(userId: string) {
    return this.prisma.appUser.findUniqueOrThrow({
      where: { id: userId },
    });
  }
}
