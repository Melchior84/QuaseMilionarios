import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthPrismaService } from '../prisma/auth-prisma.service';
import { PrismaService } from '../prisma/prisma.service';
import { AUTH_COOKIE_NAME } from './auth-cookie.util';
import { getRequiredJwtSecret } from './jwt.config';

export interface JwtPayload {
  sub: string;
  authUserId: string;
  email: string;
}

function extractJwtFromCookieOrHeader(req: Request): string | null {
  const cookieToken = req?.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }
  return ExtractJwt.fromAuthHeaderAsBearerToken()(req);
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private prisma: PrismaService,
    private authPrisma: AuthPrismaService,
  ) {
    super({
      jwtFromRequest: extractJwtFromCookieOrHeader,
      ignoreExpiration: false,
      secretOrKey: getRequiredJwtSecret(
        configService.get<string>('JWT_SECRET'),
      ),
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.appUser.findUnique({
      where: { id: payload.sub },
    });

    if (!user || user.deletedAt) {
      throw new UnauthorizedException('Sessão inválida ou conta encerrada.');
    }

    let mustChangePassword = false;
    try {
      let authAccount = await this.authPrisma.authUser.findUnique({
        where: { email: user.email },
        select: { mustChangePass: true },
      });
      if (!authAccount) {
        const numericId = Number(user.authUserId);
        if (Number.isInteger(numericId) && numericId > 0) {
          authAccount = await this.authPrisma.authUser.findUnique({
            where: { id: numericId },
            select: { mustChangePass: true },
          });
        }
      }
      mustChangePassword = Boolean(authAccount?.mustChangePass);
    } catch {
      mustChangePassword = false;
    }

    return {
      ...user,
      mustChangePassword,
    };
  }
}
