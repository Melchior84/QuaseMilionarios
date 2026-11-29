import type { CookieOptions, Response } from 'express';

export const AUTH_COOKIE_NAME = 'qm_access_token';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function getAuthCookieOptions(): CookieOptions {
  const isProduction = process.env.NODE_ENV === 'production';
  const hasFrontendUrl = Boolean((process.env.FRONTEND_URL || '').trim());

  return {
    httpOnly: true,
    secure: isProduction,
    // Em produção (ex.: Railway com frontend e backend em domínios distintos),
    // SameSite=None + Secure=true permite o envio do cookie HttpOnly entre os domínios autorizados no CORS.
    sameSite: isProduction && hasFrontendUrl ? 'none' : 'lax',
    path: '/',
    maxAge: SEVEN_DAYS_MS,
  };
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
}

export function clearAuthCookie(res: Response): void {
  const { maxAge: _ignored, ...clearOptions } = getAuthCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, clearOptions);
}
