import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, QrCode } from 'lucide-react';
import { formatCurrency } from '../utils/format';
import { CostSharingTooltip } from './CostSharingTooltip';

interface PixQrCardProps {
  pixPayload: string;
  receiverName?: string | null;
  amount?: number;
  creditApplied?: number;
  originalTotal?: number;
  breakdown?: {
    quotaAmount: number;
    costSharingAmount: number;
  };
  compact?: boolean;
}

export function PixQrCard({
  pixPayload,
  receiverName,
  amount,
  creditApplied,
  originalTotal,
  breakdown,
  compact = false,
}: PixQrCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pixPayload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = pixPayload;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  if (!pixPayload?.trim()) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-5 dark:border-brand-500/25 dark:bg-slate-900/80">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-brand-700 dark:text-brand-300">
          <QrCode className="h-5 w-5" />
          <span className="text-sm font-bold uppercase tracking-wide">
            Pagamento via PIX
          </span>
        </div>
        {amount !== undefined && (
          <span className="rounded-full bg-brand-100 px-3 py-1 text-sm font-bold text-brand-800 dark:bg-brand-500/15 dark:text-brand-300">
            {formatCurrency(amount)}
          </span>
        )}
      </div>

      {breakdown && breakdown.costSharingAmount > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-200/80 bg-white/85 px-3.5 py-2 text-xs text-slate-700 dark:border-slate-700/80 dark:bg-slate-950/70 dark:text-slate-300">
          <span>
            Cota do Jogo:{' '}
            <strong className="text-brand-700 dark:text-brand-300">
              {formatCurrency(breakdown.quotaAmount)}
            </strong>
          </span>
          <span className="text-slate-400">+</span>
          <span className="inline-flex items-center">
            Rateio de Custos:{' '}
            <strong className="ml-1 text-slate-900 dark:text-white">
              {formatCurrency(breakdown.costSharingAmount)}
            </strong>
            <CostSharingTooltip align="right" />
          </span>
        </div>
      )}

      {creditApplied !== undefined &&
        creditApplied > 0 &&
        originalTotal !== undefined &&
        amount !== undefined && (
          <div className="mb-4 space-y-1 rounded-xl border border-amber-300 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-950 dark:border-gold-500/35 dark:bg-gold-500/10 dark:text-amber-100">
            <div className="flex items-center justify-between gap-2">
              <span>Valor total das cotas:</span>
              <span className="font-semibold">
                {formatCurrency(originalTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-brand-700 dark:text-brand-300">
              <span>Créditos de prêmios aplicados:</span>
              <span className="font-bold">
                − {formatCurrency(creditApplied)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-amber-300/70 pt-1 text-sm font-extrabold text-slate-900 dark:border-gold-500/30 dark:text-white">
              <span>Valor restante para o PIX:</span>
              <span className="text-brand-700 dark:text-brand-300">
                {formatCurrency(amount)}
              </span>
            </div>
          </div>
        )}

      <div className="flex flex-col items-center gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-lg shadow-slate-900/10 dark:border-transparent dark:shadow-black/40">
          <QRCodeSVG
            value={pixPayload}
            size={compact ? 156 : 204}
            level="M"
            includeMargin={false}
          />
        </div>

        {receiverName && (
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Favorecido:{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-200">
              {receiverName}
            </span>
          </p>
        )}

        <div className="w-full space-y-2">
          <div className="max-h-20 overflow-y-auto break-all rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950/90 dark:text-slate-400">
            {pixPayload}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                <span>Código PIX copiado!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>Copiar PIX Copia e Cola</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
