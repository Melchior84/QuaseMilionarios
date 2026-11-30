import { UserRole } from '@prisma/client';
import { IsBoolean, IsEnum } from 'class-validator';

export class UpdateUserRoleDto {
  @IsEnum(UserRole, { message: 'Papel de usuário inválido.' })
  role: UserRole;
}

export class UpdateUserAuditorDto {
  @IsBoolean({ message: 'O campo isAuditor deve ser booleano.' })
  isAuditor: boolean;
}
