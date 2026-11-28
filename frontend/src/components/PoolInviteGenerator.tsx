import { useState } from 'react';
import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Megaphone,
  MessageCircle,
  Smile,
  Sparkles,
} from 'lucide-react';
import { PoolDetail } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

type InviteTone = 'formal' | 'funny';

interface PoolInviteGeneratorProps {
  pool: PoolDetail;
}

function buildFormalInvite(pool: PoolDetail, poolUrl: string): string {
  const quotaRule = pool.allowMultipleQuotas
    ? 'Múltiplas cotas permitidas por participante'
    : 'Cota única (1 cota por participante)';
  const showTransparentFee = Boolean(
    pool.hasServiceFee &&
      pool.showServiceFeeToParticipants &&
      (pool.serviceFee || 0) > 0,
  );
  const feeBreakdown = showTransparentFee
    ? ` — inclui rateio de custos operacionais de ${formatCurrency(pool.serviceFee || 0)} (Cota do Jogo ${formatCurrency(pool.quotaPrice)} + Rateio de Custos ${formatCurrency(pool.serviceFee || 0)})`
    : '';

  const lines: string[] = [
    `🍀 *CONVITE PARA BOLÃO — ${pool.name.toUpperCase()}*`,
    '',
    `Olá! Você está convidado(a) para participar do nosso bolão organizado pelo *Quase Milionários*.`,
    '',
    `📌 *INFORMAÇÕES DO BOLÃO*`,
    `• *Modalidade / Concurso:* ${pool.lotteryType} — ${pool.drawReference}`,
    `• *Prêmio estimado:* ${formatCurrency(pool.prizeAmount)}`,
    `• *Valor da cota:* ${formatCurrency(pool.effectiveQuotaPrice ?? pool.quotaPrice)} (${quotaRule}${feeBreakdown})`,
    `• *Data do sorteio:* ${formatDateTime(pool.drawAt)}`,
    `• *Prazo limite para ingresso:* ${formatDateTime(pool.joinDeadlineAt)}`,
    `• *Confirmação do pagamento PIX:* até ${formatDateTime(pool.paymentConfirmationDeadlineAt)} (1h após o encerramento das inscrições)`,
  ];

  if (pool.stats.confirmedParticipantsCount > 0) {
    lines.push(
      `• *Confirmados até o momento:* ${pool.stats.confirmedParticipantsCount} participante(s) (${pool.stats.confirmedQuotas} cota(s))`,
    );
  }

  if (pool.games.length > 0) {
    lines.push(`• *Jogos cadastrados:* ${pool.games.length} jogo(s)`);
  }

  if (pool.description?.trim()) {
    lines.push('', `📝 *Observações:* ${pool.description.trim()}`);
  }

  lines.push(
    '',
    `✅ *COMO PARTICIPAR*`,
    `1. Acesse o link abaixo e faça login (ou crie sua conta);`,
    `2. Escolha sua cota e realize o pagamento via PIX (QR Code ou Copia e Cola disponíveis na página);`,
    `3. Anexe o comprovante e aguarde a confirmação do organizador para entrar na lista oficial.`,
    '',
    `🔗 *Link do bolão:* ${poolUrl}`,
    '',
    `Boa sorte a todos!`,
    `_Quase Milionários • Studios Melk_`,
  );

  return lines.join('\n');
}

const FUNNY_INTROS = [
  '🚨 *ATENÇÃO, FUTUROS EX-TRABALHADORES!* 🚨\nEstá oficialmente aberta a temporada de planejar o pedido de demissão com elegância!',
  '💸 *CONVOCAÇÃO URGENTE PARA MUDAR DE CEP!* 💸\nSe o seu plano de aposentadoria também depende de 6 bolinhas mágicas, chegou o seu momento!',
  '🍀 *ALERTA DE PROSPERIDADE NO GRUPO!* 🍀\nQuem ficar de fora desse bolão já fica avisado: se a gente ganhar, vai ter que olhar os stories das Maldivas chorando!',
];

const FUNNY_OUTROS = [
  'Não deixa pra última hora, senão depois vai dizer "eu ia entrar mas esqueci"! 😂🍀',
  'Bora garantir sua cota antes que o chefe descubra que a gente tá de olho na aposentadoria antecipada! 😎💰',
  'Manda o PIX, cruza os dedos e já vai escolhendo a cor da lancha! 🚤✨',
];

function buildFunnyInvite(
  pool: PoolDetail,
  poolUrl: string,
  variantIndex: number,
): string {
  const intro = FUNNY_INTROS[variantIndex % FUNNY_INTROS.length];
  const outro = FUNNY_OUTROS[variantIndex % FUNNY_OUTROS.length];
  const quotaRule = pool.allowMultipleQuotas
    ? 'Pode pegar mais de uma cota (aumenta a fé e a fatia do bolo!)'
    : 'Cota única por pessoa (todo mundo igual na fila do jatinho)';
  const showTransparentFee = Boolean(
    pool.hasServiceFee &&
      pool.showServiceFeeToParticipants &&
      (pool.serviceFee || 0) > 0,
  );
  const feeBreakdown = showTransparentFee
    ? ` *(Cota do Jogo ${formatCurrency(pool.quotaPrice)} + Rateio de Custos ${formatCurrency(pool.serviceFee || 0)})*`
    : '';

  const lines: string[] = [
    intro,
    '',
    `🎯 *${pool.name}*`,
    `🎲 *Jogo:* ${pool.lotteryType} — ${pool.drawReference}`,
    `🏆 *Prêmio estimado:* ${formatCurrency(pool.prizeAmount)} *(dá pra pagar todos os boletos e ainda sobra troco!)*`,
    `💰 *Valor da cota:* ${formatCurrency(pool.effectiveQuotaPrice ?? pool.quotaPrice)}${feeBreakdown} — ${quotaRule}`,
    `🗓️ *Sorteio:* ${formatDateTime(pool.drawAt)}`,
    `⏰ *Inscrições abertas até:* ${formatDateTime(pool.joinDeadlineAt)}`,
    `⚡ *Confirmação do PIX:* até ${formatDateTime(pool.paymentConfirmationDeadlineAt)} *(passou disso, ficou só na torcida!)*`,
  ];

  if (pool.stats.confirmedParticipantsCount > 0) {
    lines.push(
      `🔥 *Já garantiram vaga:* ${pool.stats.confirmedParticipantsCount} futuro(s) milionário(s) (${pool.stats.confirmedQuotas} cota(s))`,
    );
  }

  if (pool.games.length > 0) {
    lines.push(`🎟️ *Jogos já na agulha:* ${pool.games.length} jogo(s)`);
  }

  if (pool.description?.trim()) {
    lines.push('', `📌 *Recado do organizador:* ${pool.description.trim()}`);
  }

  lines.push(
    '',
    `📲 *Pra entrar é jogo rápido:*`,
    `1. Clica no link abaixo;`,
    `2. Faz o PIX pelo QR Code ou Copia e Cola;`,
    `3. Manda o comprovante e espera o OK do organizador pra seu nome entrar na lista oficial!`,
    '',
    `👉 *Garanta sua cota aqui:* ${poolUrl}`,
    '',
    outro,
    `_Quase Milionários • Studios Melk_`,
  );

  return lines.join('\n');
}

export function PoolInviteGenerator({ pool }: PoolInviteGeneratorProps) {
  const [expanded, setExpanded] = useState(false);
  const [tone, setTone] = useState<InviteTone>('formal');
  const [inviteText, setInviteText] = useState('');
  const [funnyVariant, setFunnyVariant] = useState(0);
  const [copied, setCopied] = useState(false);

  const poolUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/boloes/${pool.id}`
      : `/boloes/${pool.id}`;

  const handleGenerate = (selectedTone: InviteTone = tone) => {
    setCopied(false);
    if (selectedTone === 'formal') {
      setInviteText(buildFormalInvite(pool, poolUrl));
    } else {
      setInviteText(buildFunnyInvite(pool, poolUrl, funnyVariant));
      setFunnyVariant((v) => v + 1);
    }
  };

  const handleSelectTone = (nextTone: InviteTone) => {
    setTone(nextTone);
    if (inviteText) {
      handleGenerate(nextTone);
    }
  };

  const handleCopy = async () => {
    if (!inviteText) return;
    try {
      await navigator.clipboard.writeText(inviteText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback caso clipboard não esteja disponível
    }
  };

  const whatsappUrl = inviteText
    ? `https://wa.me/?text=${encodeURIComponent(inviteText)}`
    : '#';

  return (
    <div className="mb-6 rounded-xl border border-slate-200 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-950/75">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-slate-100/70 dark:hover:bg-slate-900/60"
      >
        <div className="flex items-center gap-2">
          <Megaphone className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Gerador de Convite para Divulgação
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {expanded
                ? 'Escolha o estilo e gere uma mensagem formatada para compartilhar nos grupos.'
                : 'Clique para expandir e gerar um convite formatado (Formal ou Engraçado) para divulgação.'}
            </p>
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          {expanded ? (
            <>
              Recolher
              <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Expandir
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => handleSelectTone('formal')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tone === 'formal'
                    ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Briefcase className="h-3.5 w-3.5" />
                Formal
              </button>
              <button
                type="button"
                onClick={() => handleSelectTone('funny')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tone === 'funny'
                    ? 'bg-amber-500 text-white dark:bg-gold-500 dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Smile className="h-3.5 w-3.5" />
                Engraçado
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleGenerate(tone)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {inviteText
                ? tone === 'funny'
                  ? 'Gerar outra versão'
                  : 'Atualizar convite'
                : 'Gerar convite'}
            </button>
          </div>

          {inviteText && (
            <div className="mt-4 space-y-3">
              <textarea
                rows={12}
                value={inviteText}
                onChange={(e) => setInviteText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white p-3.5 font-mono text-xs leading-relaxed text-slate-800 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Você pode editar o texto acima livremente antes de copiar ou
                  enviar. Formatação compatível com WhatsApp.
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                        Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar mensagem
                      </>
                    )}
                  </button>

                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Abrir no WhatsApp
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
