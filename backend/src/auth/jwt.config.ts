export const MIN_JWT_SECRET_LENGTH = 32;

export function getRequiredJwtSecret(raw?: string | null): string {
  const secret = raw?.trim() || '';
  if (!secret) {
    throw new Error(
      'Configuração inválida: a variável de ambiente JWT_SECRET é obrigatória.',
    );
  }
  if (secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `Configuração inválida: JWT_SECRET deve ter pelo menos ${MIN_JWT_SECRET_LENGTH} caracteres (atual: ${secret.length}).`,
    );
  }
  return secret;
}
