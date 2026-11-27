import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { AppUser } from '@prisma/client';
import { Observable } from 'rxjs';
import { AuditContext } from './audit-context';

@Injectable()
export class AuditContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const user: AppUser | undefined = request?.user;

    const actor = user
      ? {
          id: user.id,
          name: user.displayName?.trim() || user.name,
          email: user.email,
        }
      : undefined;

    return new Observable((subscriber) => {
      AuditContext.run(actor, () => {
        next.handle().subscribe({
          next: (val) => subscriber.next(val),
          error: (err) => subscriber.error(err),
          complete: () => subscriber.complete(),
        });
      });
    });
  }
}
