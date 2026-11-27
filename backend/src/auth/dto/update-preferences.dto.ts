import { ThemePreference } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdatePreferencesDto {
  @IsEnum(ThemePreference, {
    message: 'Preferência de tema inválida. Use DARK ou LIGHT.',
  })
  themePreference: ThemePreference;
}
