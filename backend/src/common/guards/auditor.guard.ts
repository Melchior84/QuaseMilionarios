import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { AppUser, UserRole } from '@prisma/client';

@Injectable()
export class AuditorGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user: AppUser | undefined = request.user;

    if (!user) {
      return false;
    }

    if (!user.isAuditor && user.role !== UserRole.AUDITOR) {
      throw new ForbiddenException(
        'Acesso restrito a usuários com perfil de Auditor.',
      );
    }

    return true;
  }
}
