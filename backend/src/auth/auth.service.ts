import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ApprovalStatus,
  AppUser,
  AuditAction,
  ThemePreference,
  UserRole,
} from '@prisma/client';
import * as argon2 from 'argon2';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { MailService } from '../mail/mail.service';
import { AuthPrismaService } from '../prisma/auth-prisma.service';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 hora

function hashVerificationToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly googleClientId: string | null;
  private readonly googleClient: OAuth2Client | null;

  constructor(
    private prisma: PrismaService,
    private authPrisma: AuthPrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private mailService: MailService,
  ) {
    const clientId =
      this.configService.get<string>('GOOGLE_CLIENT_ID')?.trim() || null;
    this.googleClientId = clientId;
    this.googleClient = clientId ? new OAuth2Client(clientId) : null;
  }

  getPublicConfig() {
    return { googleClientId: this.googleClientId };
  }

  async isEmailDomainTrusted(rawEmail: string): Promise<boolean> {
    const email = this.normalizeEmail(rawEmail);
    const adminEmails = this.getAdminEmails();
    if (adminEmails.includes(email)) return true;

    const domain = email.split('@')[1] || '';
    if (!domain) return false;

    const trusted = await this.prisma.trustedDomain.findFirst({
      where: {
        domain: domain.toLowerCase(),
        active: true,
      },
    });
    return Boolean(trusted);
  }

  async checkDomainTrusted(rawEmail?: string) {
    if (!rawEmail || !rawEmail.includes('@')) {
      return { trusted: false };
    }
    const trusted = await this.isEmailDomainTrusted(rawEmail);
    return { trusted };
  }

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
    id: number;
    name: string;
    displayName?: string | null;
    email: string;
    theme?: 'claro' | 'escuro';
  }): Promise<AppUser> {
    const normalizedEmail = this.normalizeEmail(authUser.email);
    const authUserId = String(authUser.id);
    const mappedTheme =
      authUser.theme === 'claro'
        ? ThemePreference.LIGHT
        : ThemePreference.DARK;

    const existing = await this.prisma.appUser.findFirst({
      where: {
        OR: [{ authUserId }, { email: normalizedEmail }],
      },
    });

    if (existing) {
      if (
        existing.name !== authUser.name ||
        existing.authUserId !== authUserId
      ) {
        return this.prisma.appUser.update({
          where: { id: existing.id },
          data: {
            name: authUser.name,
            authUserId,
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
        authUserId,
        name: authUser.name,
        displayName: authUser.displayName || null,
        email: normalizedEmail,
        role,
        approvalStatus,
        themePreference: mappedTheme,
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

  private async createAndSendEmailVerification(
    appUser: AppUser,
    email: string,
  ): Promise<void> {
    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = hashVerificationToken(rawToken);
    const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);

    await this.prisma.emailVerificationToken.updateMany({
      where: { email, usedAt: null },
      data: { usedAt: new Date() },
    });

    await this.prisma.emailVerificationToken.create({
      data: {
        appUserId: appUser.id,
        email,
        tokenHash,
        expiresAt,
      },
    });

    await this.mailService.enviarConfirmacaoEmail({
      para: email,
      nome: appUser.displayName?.trim() || appUser.name,
      token: rawToken,
    });
  }

  async register(dto: RegisterDto) {
    const email = this.normalizeEmail(dto.email);

    const isTrustedDomain = await this.isEmailDomainTrusted(email);
    if (!isTrustedDomain && !dto.confirmAdult) {
      throw new BadRequestException({
        code: 'ADULT_CONFIRMATION_REQUIRED',
        message:
          'Para cadastros com e-mail fora dos domínios autorizados, é obrigatório declarar expressamente que você possui 18 anos ou mais.',
      });
    }

    const existingAuthUser = await this.authPrisma.authUser.findUnique({
      where: { email },
    });

    if (existingAuthUser) {
      const activeAppUser = await this.prisma.appUser.findFirst({
        where: {
          deletedAt: null,
          OR: [{ email }, { authUserId: String(existingAuthUser.id) }],
        },
      });

      if (activeAppUser) {
        throw new ConflictException(
          'Este e-mail já está cadastrado. Faça login com sua senha!',
        );
      }

      if (!existingAuthUser.active) {
        throw new UnauthorizedException('Esta conta está desativada.');
      }

      // Conta existe na base de autenticação (ex.: usuário encerrou vínculo antes ou veio de outro app).
      // Só permite reativar via "Criar Conta" se a senha informada conferir com a senha da conta,
      // evitando que terceiros sobrescrevam a senha de uma conta existente.
      let isSamePassword = false;
      if (existingAuthUser.passwordHash.startsWith('$argon2')) {
        isSamePassword = await argon2
          .verify(existingAuthUser.passwordHash, dto.password)
          .catch(() => false);
      } else if (existingAuthUser.passwordHash.startsWith('$2')) {
        isSamePassword = await bcrypt.compare(
          dto.password,
          existingAuthUser.passwordHash,
        );
      }

      if (!isSamePassword) {
        throw new ConflictException(
          'Este e-mail já possui um cadastro de acesso anterior. Clique em "Entrar" usando sua senha anterior (ou entre com Google) para voltar ao Quase Milionários.',
        );
      }

      const updatedAuthUser = await this.authPrisma.authUser.update({
        where: { id: existingAuthUser.id },
        data: {
          name: dto.name.trim(),
        },
      });

      let appUser = await this.syncAppUser(updatedAuthUser);
      if (dto.confirmAdult) {
        appUser = await this.prisma.appUser.update({
          where: { id: appUser.id },
          data: {
            isAdultConfirmed: true,
            adultConfirmedAt: new Date(),
          },
        });
      }

      if (!updatedAuthUser.emailVerified) {
        try {
          await this.createAndSendEmailVerification(appUser, email);
        } catch (err) {
          this.logger.error(
            `Falha ao enviar e-mail de confirmação para ${email}`,
            err,
          );
        }

        return {
          requiresEmailVerification: true,
          requiresAdminApproval:
            appUser.approvalStatus === ApprovalStatus.PENDING,
          email,
          message:
            'Cadastro reativado! Enviamos um link de confirmação para o seu e-mail. Confirme para liberar o acesso.',
        };
      }

      const accessToken = this.signToken(appUser);
      return {
        requiresEmailVerification: false,
        requiresAdminApproval:
          appUser.approvalStatus === ApprovalStatus.PENDING,
        email,
        accessToken,
        user: {
          ...appUser,
          mustChangePassword: Boolean(updatedAuthUser.mustChangePass),
        },
        message: 'Bem-vindo de volta! Seu cadastro foi recriado com sucesso.',
      };
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    const authUser = await this.authPrisma.authUser.create({
      data: {
        name: dto.name.trim(),
        email,
        passwordHash,
        emailVerified: false,
      },
    });

    let appUser = await this.syncAppUser(authUser);
    if (dto.confirmAdult) {
      appUser = await this.prisma.appUser.update({
        where: { id: appUser.id },
        data: {
          isAdultConfirmed: true,
          adultConfirmedAt: new Date(),
        },
      });
    }

    try {
      await this.createAndSendEmailVerification(appUser, email);
    } catch (err) {
      this.logger.error(
        `Falha ao enviar e-mail de confirmação para ${email}`,
        err,
      );
    }

    return {
      requiresEmailVerification: true,
      requiresAdminApproval: appUser.approvalStatus === ApprovalStatus.PENDING,
      email,
      message:
        'Cadastro realizado! Enviamos um link de confirmação para o seu e-mail. Confirme para liberar o acesso.',
    };
  }

  async login(dto: LoginDto) {
    const email = this.normalizeEmail(dto.email);

    const authUser = await this.authPrisma.authUser.findUnique({
      where: { email },
    });

    if (!authUser) {
      this.logger.warn(`Login falhou: conta não encontrada para ${email}.`);
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }

    if (!authUser.active) {
      throw new UnauthorizedException('Esta conta está desativada.');
    }

    let isPasswordValid = false;
    if (authUser.passwordHash.startsWith('$argon2')) {
      isPasswordValid = await argon2
        .verify(authUser.passwordHash, dto.password)
        .catch((err) => {
          this.logger.error(
            `Erro em argon2.verify para ${email} (hashLen=${authUser.passwordHash.length}): ${err instanceof Error ? err.message : String(err)}`,
          );
          return false;
        });
    } else if (authUser.passwordHash.startsWith('$2')) {
      isPasswordValid = await bcrypt.compare(
        dto.password,
        authUser.passwordHash,
      );
    } else {
      this.logger.warn(
        `Login falhou para ${email}: formato de passwordHash desconhecido (len=${authUser.passwordHash.length}).`,
      );
    }

    if (!isPasswordValid) {
      this.logger.warn(
        `Login falhou (senha incorreta) para ${email} (authId=${authUser.id}, hashPrefix=${authUser.passwordHash.slice(0, 7)}, hashLen=${authUser.passwordHash.length}, mustChangePass=${authUser.mustChangePass}).`,
      );
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }

    if (!authUser.emailVerified) {
      throw new ForbiddenException({
        code: 'EMAIL_NOT_VERIFIED',
        email,
        message:
          'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada (ou spam) e clique no link de confirmação.',
      });
    }

    const appUser = await this.syncAppUser(authUser);
    const accessToken = this.signToken(appUser);

    return {
      accessToken,
      user: {
        ...appUser,
        mustChangePassword: Boolean(authUser.mustChangePass),
      },
    };
  }

  async verifyEmail(rawToken: string) {
    const token = rawToken.trim();
    if (!token) {
      throw new BadRequestException('Token de confirmação inválido.');
    }

    const tokenHash = hashVerificationToken(token);
    const record = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException(
        'Link de confirmação inválido ou expirado. Solicite um novo e-mail de confirmação.',
      );
    }

    const authUser = await this.authPrisma.authUser.findUnique({
      where: { email: record.email },
    });

    if (!authUser) {
      throw new BadRequestException('Conta não encontrada para confirmação.');
    }

    if (!authUser.active) {
      throw new UnauthorizedException('Esta conta está desativada.');
    }

    await this.prisma.emailVerificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });

    const updatedAuthUser = authUser.emailVerified
      ? authUser
      : await this.authPrisma.authUser.update({
          where: { id: authUser.id },
          data: { emailVerified: true },
        });

    const appUser = await this.syncAppUser(updatedAuthUser);
    const accessToken = this.signToken(appUser);

    return {
      verified: true,
      accessToken,
      user: {
        ...appUser,
        mustChangePassword: Boolean(updatedAuthUser.mustChangePass),
      },
      message: 'E-mail confirmado com sucesso!',
    };
  }

  async resendVerification(rawEmail: string) {
    const email = this.normalizeEmail(rawEmail);
    const genericResponse = {
      message:
        'Se o e-mail estiver cadastrado e aguardando confirmação, enviamos um novo link para a sua caixa de entrada.',
    };

    const authUser = await this.authPrisma.authUser.findUnique({
      where: { email },
    });

    if (!authUser || !authUser.active || authUser.emailVerified) {
      return genericResponse;
    }

    const appUser = await this.syncAppUser(authUser);
    try {
      await this.createAndSendEmailVerification(appUser, email);
    } catch (err) {
      this.logger.error(
        `Falha ao reenviar e-mail de confirmação para ${email}`,
        err,
      );
    }

    return genericResponse;
  }

  async loginWithGoogle(credential: string) {
    if (!this.googleClientId || !this.googleClient) {
      throw new BadRequestException('Login com Google não está configurado.');
    }

    let payload:
      | { email?: string; email_verified?: boolean; name?: string }
      | undefined;

    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: credential,
        audience: this.googleClientId,
      });
      payload = ticket.getPayload();
    } catch {
      throw new UnauthorizedException('Token do Google inválido ou expirado.');
    }

    if (!payload?.email || !payload.email_verified) {
      throw new UnauthorizedException('Conta Google sem e-mail verificado.');
    }

    const email = this.normalizeEmail(payload.email);
    const name = (payload.name?.trim() || email.split('@')[0]).slice(0, 120);

    let authUser = await this.authPrisma.authUser.findUnique({
      where: { email },
    });

    if (authUser) {
      if (!authUser.active) {
        throw new UnauthorizedException('Esta conta está desativada.');
      }
      if (!authUser.emailVerified) {
        authUser = await this.authPrisma.authUser.update({
          where: { id: authUser.id },
          data: { emailVerified: true },
        });
      }
    } else {
      const randomPassword = randomBytes(32).toString('hex');
      const passwordHash = await argon2.hash(randomPassword, {
        type: argon2.argon2id,
      });

      try {
        authUser = await this.authPrisma.authUser.create({
          data: {
            name,
            displayName: name,
            email,
            passwordHash,
            emailVerified: true,
          },
        });
      } catch {
        authUser = await this.authPrisma.authUser.findUnique({
          where: { email },
        });
        if (!authUser) {
          throw new ConflictException(
            'Este e-mail acabou de ser cadastrado. Tente entrar novamente.',
          );
        }
      }
    }

    const appUser = await this.syncAppUser(authUser);
    const accessToken = this.signToken(appUser);

    return {
      accessToken,
      user: {
        ...appUser,
        mustChangePassword: Boolean(authUser.mustChangePass),
      },
    };
  }

  async me(userId: string) {
    const appUser = await this.prisma.appUser.findUniqueOrThrow({
      where: { id: userId },
    });

    const normalizedEmail = this.normalizeEmail(appUser.email);
    let authUser = await this.authPrisma.authUser.findUnique({
      where: { email: normalizedEmail },
      select: { mustChangePass: true },
    });

    if (!authUser) {
      const numericAuthId = Number(appUser.authUserId);
      if (Number.isInteger(numericAuthId) && numericAuthId > 0) {
        authUser = await this.authPrisma.authUser.findUnique({
          where: { id: numericAuthId },
          select: { mustChangePass: true },
        });
      }
    }

    return {
      ...appUser,
      mustChangePassword: Boolean(authUser?.mustChangePass),
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const appUser = await this.prisma.appUser.findUniqueOrThrow({
      where: { id: userId },
    });

    const normalizedEmail = this.normalizeEmail(appUser.email);
    let authUser = await this.authPrisma.authUser.findUnique({
      where: { email: normalizedEmail },
    });

    if (!authUser) {
      const numericAuthId = Number(appUser.authUserId);
      if (Number.isInteger(numericAuthId) && numericAuthId > 0) {
        authUser = await this.authPrisma.authUser.findUnique({
          where: { id: numericAuthId },
        });
      }
    }

    if (!authUser) {
      throw new BadRequestException(
        'Conta de autenticação não encontrada para atualização de senha.',
      );
    }

    let isCurrentValid = false;
    if (authUser.passwordHash.startsWith('$argon2')) {
      isCurrentValid = await argon2
        .verify(authUser.passwordHash, dto.currentPassword)
        .catch(() => false);
    } else if (authUser.passwordHash.startsWith('$2')) {
      isCurrentValid = await bcrypt.compare(
        dto.currentPassword,
        authUser.passwordHash,
      );
    }

    if (!isCurrentValid) {
      throw new BadRequestException(
        'A senha atual (ou provisória) informada está incorreta.',
      );
    }

    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException(
        'A nova senha deve ser diferente da senha atual/provisória.',
      );
    }

    const newHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
    });

    await this.authPrisma.authUser.update({
      where: { id: authUser.id },
      data: {
        passwordHash: newHash,
        mustChangePass: false,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        tableName: 'AppUser',
        recordId: appUser.id,
        action: AuditAction.UPDATE,
        actorId: appUser.id,
        actorName: appUser.displayName?.trim() || appUser.name,
        actorEmail: appUser.email,
        previousData: {
          mustChangePassword: authUser.mustChangePass,
        },
        newData: {
          mustChangePassword: false,
          passwordChangedByUser: true,
        },
        changedFields: ['passwordHash', 'mustChangePassword'],
      },
    });

    return {
      user: {
        ...appUser,
        mustChangePassword: false,
      },
      message: 'Senha atualizada com sucesso!',
    };
  }

  async forgotPassword(rawEmail: string) {
    const email = this.normalizeEmail(rawEmail);
    const genericResponse = {
      message:
        'Se o e-mail estiver cadastrado, enviamos um link de redefinição de senha para a sua caixa de entrada (verifique também o spam).',
    };

    const authUser = await this.authPrisma.authUser.findUnique({
      where: { email },
    });

    if (!authUser || !authUser.active) {
      return genericResponse;
    }

    const now = new Date();
    await this.prisma.passwordResetToken.updateMany({
      where: {
        email,
        usedAt: null,
      },
      data: { usedAt: now },
    });

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = hashVerificationToken(rawToken);
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

    await this.prisma.passwordResetToken.create({
      data: {
        authUserId: authUser.id,
        email,
        tokenHash,
        expiresAt,
      },
    });

    try {
      await this.mailService.enviarRecuperacaoSenha({
        para: email,
        nome: authUser.displayName?.trim() || authUser.name,
        token: rawToken,
      });
    } catch (err) {
      this.logger.error(
        `Falha ao enviar e-mail de recuperação de senha para ${email}`,
        err,
      );
    }

    return genericResponse;
  }

  async resetPassword(rawToken: string, newPassword: string) {
    const token = rawToken.trim();
    if (!token) {
      throw new BadRequestException('Link de redefinição inválido.');
    }

    const tokenHash = hashVerificationToken(token);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException(
        'Link de redefinição inválido ou expirado. Solicite uma nova recuperação de senha.',
      );
    }

    const authUser = await this.authPrisma.authUser.findUnique({
      where: { id: record.authUserId },
    });

    if (!authUser || !authUser.active) {
      throw new BadRequestException('Conta não encontrada ou desativada.');
    }

    const newHash = await argon2.hash(newPassword, {
      type: argon2.argon2id,
    });

    const now = new Date();
    await this.authPrisma.authUser.update({
      where: { id: authUser.id },
      data: {
        passwordHash: newHash,
        mustChangePass: false,
        emailVerified: true,
      },
    });

    await this.prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: now },
    });

    const appUser = await this.prisma.appUser.findFirst({
      where: {
        deletedAt: null,
        OR: [{ email: record.email }, { authUserId: String(authUser.id) }],
      },
    });

    await this.prisma.auditLog.create({
      data: {
        tableName: 'AppUser',
        recordId: appUser?.id || `auth_${authUser.id}`,
        action: AuditAction.UPDATE,
        actorId: appUser?.id || null,
        actorName:
          appUser?.displayName?.trim() ||
          appUser?.name ||
          authUser.displayName?.trim() ||
          authUser.name,
        actorEmail: record.email,
        previousData: {
          mustChangePassword: authUser.mustChangePass,
        },
        newData: {
          mustChangePassword: false,
          passwordResetByEmailLink: true,
        },
        changedFields: ['passwordHash', 'mustChangePassword'],
      },
    });

    return {
      reset: true,
      message:
        'Senha redefinida com sucesso! Agora você já pode entrar com sua nova senha.',
    };
  }

  async updateThemePreference(userId: string, themePreference: ThemePreference) {
    const updated = await this.prisma.appUser.update({
      where: { id: userId },
      data: { themePreference },
    });

    const numericAuthId = Number(updated.authUserId);
    if (Number.isInteger(numericAuthId) && numericAuthId > 0) {
      await this.authPrisma.authUser
        .update({
          where: { id: numericAuthId },
          data: {
            theme: themePreference === ThemePreference.LIGHT ? 'claro' : 'escuro',
          },
        })
        .catch(() => undefined);
    }

    return updated;
  }

  private isValidCpfDigits(digits: string): boolean {
    if (!/^\d{11}$/.test(digits)) return false;
    if (/^(\d)\1{10}$/.test(digits)) return false;

    let sum = 0;
    for (let i = 0; i < 9; i++) sum += Number(digits[i]) * (10 - i);
    let check1 = (sum * 10) % 11;
    if (check1 === 10) check1 = 0;
    if (check1 !== Number(digits[9])) return false;

    sum = 0;
    for (let i = 0; i < 10; i++) sum += Number(digits[i]) * (11 - i);
    let check2 = (sum * 10) % 11;
    if (check2 === 10) check2 = 0;
    return check2 === Number(digits[10]);
  }

  private formatCpf(digits: string): string {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
  }

  private formatPhone(digits: string): string {
    if (digits.length === 11) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
    }
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6, 10)}`;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const data: {
      displayName?: string | null;
      cpf?: string | null;
      whatsappPhone?: string | null;
      pixKey?: string | null;
      receiveEmails?: boolean;
    } = {};

    if (dto.displayName !== undefined) {
      const cleaned = dto.displayName.trim();
      if (cleaned && cleaned.length < 2) {
        throw new BadRequestException(
          'O nome de exibição deve ter pelo menos 2 caracteres.',
        );
      }
      data.displayName = cleaned || null;
    }

    if (dto.cpf !== undefined) {
      const digits = dto.cpf.replace(/\D/g, '');
      if (!digits) {
        data.cpf = null;
      } else {
        if (!this.isValidCpfDigits(digits)) {
          throw new BadRequestException('Informe um número de CPF válido.');
        }
        const formattedCpf = this.formatCpf(digits);
        const existingWithCpf = await this.prisma.appUser.findFirst({
          where: {
            deletedAt: null,
            id: { not: userId },
            OR: [{ cpf: formattedCpf }, { cpf: digits }],
          },
          select: { email: true },
        });
        if (existingWithCpf) {
          const [local, domain] = existingWithCpf.email.split('@');
          const maskedLocal =
            local.length <= 2
              ? `${local[0] || '*'}***`
              : `${local.slice(0, 2)}***${local.slice(-1)}`;
          const maskedEmail = domain ? `${maskedLocal}@${domain}` : '***';
          throw new ConflictException(
            `Este CPF já está cadastrado em outra conta (${maskedEmail}). Faça login com ela ou fale com o administrador para unificar suas contas.`,
          );
        }
        data.cpf = formattedCpf;
      }
    }

    if (dto.whatsappPhone !== undefined) {
      const digits = dto.whatsappPhone.replace(/\D/g, '');
      if (!digits) {
        data.whatsappPhone = null;
      } else {
        if (digits.length < 10 || digits.length > 11) {
          throw new BadRequestException(
            'Informe um telefone/WhatsApp válido com DDD (10 ou 11 dígitos).',
          );
        }
        data.whatsappPhone = this.formatPhone(digits);
      }
    }

    if (dto.pixKey !== undefined) {
      data.pixKey = dto.pixKey.trim() || null;
    }

    if (dto.receiveEmails !== undefined) {
      data.receiveEmails = dto.receiveEmails;
    }

    const updated = await this.prisma.appUser.update({
      where: { id: userId },
      data,
    });

    if (data.displayName !== undefined) {
      const numericAuthId = Number(updated.authUserId);
      if (Number.isInteger(numericAuthId) && numericAuthId > 0) {
        await this.authPrisma.authUser
          .update({
            where: { id: numericAuthId },
            data: { displayName: data.displayName },
          })
          .catch(() => undefined);
      }
    }

    return updated;
  }

  async closeAccount(userId: string, confirmation: string) {
    if (confirmation.trim().toUpperCase() !== 'ENCERRAR') {
      throw new BadRequestException(
        'Para confirmar, digite exatamente a palavra ENCERRAR.',
      );
    }

    const user = await this.prisma.appUser.findUnique({
      where: { id: userId },
    });

    if (!user || user.deletedAt) {
      throw new BadRequestException('Esta conta já foi encerrada.');
    }

    if (user.role === UserRole.ADMIN) {
      const otherAdminsCount = await this.prisma.appUser.count({
        where: {
          role: UserRole.ADMIN,
          deletedAt: null,
          id: { not: user.id },
        },
      });
      if (otherAdminsCount === 0) {
        throw new BadRequestException(
          'Você é o único administrador ativo do sistema. Promova outro administrador antes de encerrar sua conta.',
        );
      }
    }

    const closedAt = new Date();

    // Anonimização definitiva em app_users (registrada automaticamente em audit_logs).
    // O histórico em pool_participations permanece intacto e a conta compartilhada em `contas` não é removida.
    await this.prisma.appUser.update({
      where: { id: user.id },
      data: {
        authUserId: `deleted_${user.id}`,
        name: 'Usuário removido',
        displayName: null,
        email: `anonimo_${user.id}@removido.local`,
        cpf: null,
        whatsappPhone: null,
        pixKey: null,
        receiveEmails: false,
        role: UserRole.USER,
        isAuditor: false,
        approvalStatus: ApprovalStatus.REJECTED,
        deletedAt: closedAt,
      },
    });

    await this.prisma.emailVerificationToken.deleteMany({
      where: { appUserId: user.id },
    });

    await this.prisma.passwordResetToken.deleteMany({
      where: { email: user.email.toLowerCase() },
    });

    // Remove a chave PIX em texto claro de solicitações históricas de saque (LGPD)
    await this.prisma.prizeWithdrawalRequest.updateMany({
      where: { userId: user.id },
      data: {
        pixKey: '[Removido - LGPD]',
        notes: null,
      },
    });

    const anonEmail = `anonimo_${user.id}@removido.local`;
    const lgpdMarker = {
      anonymizedByLgpd: true,
      anonymizedAt: closedAt.toISOString(),
    };

    // Anonimiza PII em registros históricos de auditoria, preservando a trilha de ações
    await this.prisma.auditLog.updateMany({
      where: { actorId: user.id },
      data: {
        actorName: 'Usuário removido',
        actorEmail: anonEmail,
      },
    });

    await this.prisma.auditLog.updateMany({
      where: {
        recordId: user.id,
        tableName: { in: ['app_users', 'AppUser'] },
      },
      data: {
        previousData: lgpdMarker,
        newData: lgpdMarker,
        changedFields: lgpdMarker,
      },
    });

    return {
      closed: true,
      message:
        'Seu vínculo com o Quase Milionários foi encerrado e seus dados pessoais foram removidos definitivamente.',
    };
  }

  async exportMyData(userId: string) {
    const user = await this.prisma.appUser.findUniqueOrThrow({
      where: { id: userId },
    });

    const [participations, prizeCreditUsages, withdrawalRequests, feedbacks] =
      await Promise.all([
        this.prisma.poolParticipation.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          include: {
            pool: {
              select: {
                id: true,
                name: true,
                lotteryType: true,
                drawReference: true,
                drawAt: true,
                status: true,
              },
            },
          },
        }),
        this.prisma.prizeCreditUsage.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          include: {
            sourcePool: {
              select: {
                id: true,
                name: true,
                lotteryType: true,
                drawReference: true,
              },
            },
            targetParticipation: {
              select: {
                id: true,
                paymentStatus: true,
                pool: {
                  select: {
                    id: true,
                    name: true,
                    lotteryType: true,
                    drawReference: true,
                  },
                },
              },
            },
          },
        }),
        this.prisma.prizeWithdrawalRequest.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          include: {
            sourcePool: {
              select: {
                id: true,
                name: true,
                lotteryType: true,
                drawReference: true,
              },
            },
          },
        }),
        this.prisma.userFeedback.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          include: {
            messages: {
              orderBy: { createdAt: 'asc' },
              select: {
                id: true,
                authorId: true,
                content: true,
                editedAt: true,
                createdAt: true,
              },
            },
          },
        }),
      ]);

    return {
      exportedAt: new Date().toISOString(),
      platform: 'Quase Milionários (Studios Melk)',
      legalBasis: 'LGPD — Lei nº 13.709/2018 (Art. 18, incisos II e V)',
      profile: {
        id: user.id,
        name: user.name,
        displayName: user.displayName,
        email: user.email,
        cpf: user.cpf,
        whatsappPhone: user.whatsappPhone,
        pixKey: user.pixKey,
        role: user.role,
        isAuditor: user.isAuditor,
        approvalStatus: user.approvalStatus,
        receiveEmails: user.receiveEmails,
        isAdultConfirmed: user.isAdultConfirmed,
        adultConfirmedAt: user.adultConfirmedAt,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      participations: participations.map((p) => ({
        id: p.id,
        pool: p.pool,
        quotas: p.quotas,
        totalAmount: Number(p.totalAmount),
        prizeCreditUsed: Number(p.prizeCreditUsed || 0),
        serviceFeeApplied: Number(p.serviceFeeApplied),
        serviceFeeAcknowledged: p.serviceFeeAcknowledged,
        serviceFeeAcknowledgedAt: p.serviceFeeAcknowledgedAt,
        paymentStatus: p.paymentStatus,
        notes: p.notes,
        hasReceipt: Boolean(p.receiptUrl),
        confirmedAt: p.confirmedAt,
        refundedAt: p.refundedAt,
        refundReason: p.refundReason,
        refundCreditAmount: Number(p.refundCreditAmount || 0),
        refundCreditPaidAt: p.refundCreditPaidAt,
        createdAt: p.createdAt,
      })),
      prizeCreditUsages: prizeCreditUsages.map((u) => ({
        id: u.id,
        amount: Number(u.amount),
        sourcePool: u.sourcePool,
        targetPool: u.targetParticipation.pool,
        targetParticipationStatus: u.targetParticipation.paymentStatus,
        settledAt: u.settledAt,
        createdAt: u.createdAt,
      })),
      withdrawalRequests: withdrawalRequests.map((w) => ({
        id: w.id,
        amount: Number(w.amount),
        pixKey: w.pixKey,
        status: w.status,
        notes: w.notes,
        adminNotes: w.adminNotes,
        sourcePool: w.sourcePool,
        processedAt: w.processedAt,
        createdAt: w.createdAt,
      })),
      feedbacks: feedbacks.map((f) => ({
        id: f.id,
        category: f.category,
        subject: f.subject,
        message: f.message,
        status: f.status,
        adminReply: f.adminReply,
        repliedAt: f.repliedAt,
        createdAt: f.createdAt,
        messages: f.messages,
      })),
    };
  }
}
