import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ApprovalStatus, AppUser } from '@prisma/client';

@Injectable()
export class ApprovedUserGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user: AppUser | undefined = request.user;

    if (!user) {
      return false;
    }

    if (user.approvalStatus === ApprovalStatus.PENDING) {
      throw new ForbiddenException(
        'Seu cadastro está aguardando aprovação de um administrador.',
      );
    }

    if (user.approvalStatus === ApprovalStatus.REJECTED) {
      throw new ForbiddenException(
        'Seu cadastro não foi aprovado por um administrador.',
      );
    }

    return true;
  }
}
