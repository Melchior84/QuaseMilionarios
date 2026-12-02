import { formatCurrency } from './format';

/**
 * Normaliza telefone brasileiro para formato internacional do wa.me (somente dígitos com DDI 55).
 */
export function normalizeBrazilWhatsApp(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    return digits;
  }
  return digits.length >= 10 ? digits : null;
}

/**
 * Monta URL oficial do WhatsApp (wa.me).
 * - Com `phone`: abre diretamente a conversa com o contato.
 * - Sem `phone`: abre a lista de conversas/grupos para o usuário escolher onde enviar.
 */
export function buildWhatsAppUrl(
  message: string,
  phone?: string | null,
): string {
  const normalizedPhone = normalizeBrazilWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  if (normalizedPhone) {
    return `https://wa.me/${normalizedPhone}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

function getAppOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://quasemilionarios.com.br';
}

export function buildPaymentWhatsAppMessage(params: {
  participantName: string;
  poolName: string;
  poolId: string;
  quotas: number;
  totalAmount: number;
  pixDue: number;
  status: 'PENDING' | 'CONFIRMED';
}): string {
  const poolUrl = `${getAppOrigin()}/boloes/${params.poolId}`;
  const quotaText = `${params.quotas} ${params.quotas === 1 ? 'cota' : 'cotas'}`;

  if (params.status === 'CONFIRMED') {
    return [
      `Olá, *${params.participantName}*! 🍀`,
      ``,
      `Seu pagamento de *${formatCurrency(params.totalAmount)}* (${quotaText}) no bolão *${params.poolName}* foi *confirmado*!`,
      `Você já está na lista oficial de participantes. Boa sorte pra nós! 🤞`,
      ``,
      `Acompanhe o bolão aqui:`,
      poolUrl,
    ].join('\n');
  }

  const valueText =
    params.pixDue > 0
      ? formatCurrency(params.pixDue)
      : formatCurrency(params.totalAmount);

  return [
    `Olá, *${params.participantName}*! 🍀`,
    ``,
    `Vi que você reservou *${quotaText}* no bolão *${params.poolName}* (${valueText}).`,
    `Assim que realizar o PIX, me avise por aqui ou anexe o comprovante na página do bolão para eu confirmar sua participação:`,
    poolUrl,
  ].join('\n');
}

export function buildPoolResultWhatsAppMessage(params: {
  poolName: string;
  lotteryType: string;
  drawReference: string;
  drawnNumbersList: string[];
  bestHitsCount: number;
  wonPrizeAmount?: number | null;
  poolId: string;
}): string {
  const poolUrl = `${getAppOrigin()}/boloes/${params.poolId}`;
  const numbersLine = params.drawnNumbersList.join(' - ');
  const hitsLabel = `${params.bestHitsCount} ${params.bestHitsCount === 1 ? 'acerto' : 'acertos'}`;

  const lines = [
    `🏆 *Resultado do Bolão — ${params.poolName}*`,
    `🎟️ ${params.lotteryType} • ${params.drawReference}`,
    ``,
    `🎱 *Dezenas sorteadas:*`,
    `*${numbersLine}*`,
    ``,
    `📊 *Maior pontuação do bolão:* ${hitsLabel}`,
  ];

  if (params.wonPrizeAmount && params.wonPrizeAmount > 0) {
    lines.push(
      `🎉 *BOLÃO PREMIADO!* Prêmio recebido: *${formatCurrency(params.wonPrizeAmount)}*`,
    );
  }

  lines.push(``, `Confira todos os jogos e detalhes:`, poolUrl);
  return lines.join('\n');
}

export function buildCentralResultWhatsAppMessage(params: {
  lotteryType: string;
  drawReference: string;
  drawnNumbersList: string[];
  notes?: string | null;
}): string {
  const resultsUrl = `${getAppOrigin()}/resultados`;
  const lines = [
    `🏆 *Resultado Oficial — ${params.lotteryType}*`,
    `🎟️ ${params.drawReference}`,
    ``,
    `🎱 *Dezenas sorteadas:*`,
    `*${params.drawnNumbersList.join(' - ')}*`,
  ];

  if (params.notes?.trim()) {
    lines.push(``, `📝 ${params.notes.trim()}`);
  }

  lines.push(``, `Confira na Central de Resultados:`, resultsUrl);
  return lines.join('\n');
}

export function buildTempPasswordWhatsAppMessage(params: {
  userName: string;
  email: string;
  temporaryPassword: string;
}): string {
  const loginUrl = `${getAppOrigin()}/login`;
  return [
    `Olá, *${params.userName}*! 🔐`,
    ``,
    `Sua senha provisória do *Quase Milionários* foi gerada:`,
    `• *E-mail:* ${params.email}`,
    `• *Senha provisória:* ${params.temporaryPassword}`,
    ``,
    `No próximo acesso, o sistema pedirá para você definir uma nova senha pessoal:`,
    loginUrl,
  ].join('\n');
}
