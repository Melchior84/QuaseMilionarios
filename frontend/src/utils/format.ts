import { EffectivePoolStatus, PaymentStatus, PoolStatus } from '../types';

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value) || 0);
}

export function formatCompactCurrency(value: number): string {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  const fmt = (n: number) =>
    new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(n);

  if (abs >= 1_000_000_000) {
    const billions = abs / 1_000_000_000;
    return `${sign}R$ ${fmt(billions)} ${billions === 1 ? 'bilhão' : 'bilhões'}`;
  }
  if (abs >= 1_000_000) {
    const millions = abs / 1_000_000;
    return `${sign}R$ ${fmt(millions)} ${millions === 1 ? 'milhão' : 'milhões'}`;
  }
  return formatCurrency(num);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const POOL_STATUS_META: Record<
  PoolStatus,
  { label: string; className: string }
> = {
  OPEN: {
    label: 'Aberto',
    className:
      'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-500/30',
  },
  CLOSED: {
    label: 'Validando Participantes',
    className:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
  FINISHED: {
    label: 'Encerrado',
    className:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  CANCELLED: {
    label: 'Cancelado',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
};

export const EFFECTIVE_POOL_STATUS_META: Record<
  EffectivePoolStatus,
  { label: string; className: string }
> = {
  OPEN: {
    label: 'Aberto',
    className:
      'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-500/30',
  },
  VALIDATING_PARTICIPANTS: {
    label: 'Validando Participantes',
    className:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
  AWAITING_DRAW: {
    label: 'Aguardando Sorteio',
    className:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  },
  AWAITING_RESULT: {
    label: 'Aguardando Resultado',
    className:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  },
  FINISHED: {
    label: 'Encerrado',
    className:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  CANCELLED: {
    label: 'Cancelado',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: 'Aguardando confirmação',
    className:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
  CONFIRMED: {
    label: 'Confirmado',
    className:
      'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-500/30',
  },
  REJECTED: {
    label: 'Recusado',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
  EXPIRED: {
    label: 'Expirado (não confirmado)',
    className:
      'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  },
  REFUNDED: {
    label: 'Desistência (Estornado)',
    className:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  },
};

export const LOTTERY_OPTIONS = [
  'Mega-Sena',
  'Mega da Virada',
  'Lotofácil',
  'Quina',
  'Lotomania',
  'Dupla Sena',
  '+Milionária',
  'Timemania',
  'Dia de Sorte',
  'Outro',
];

export function getUserDisplayName(user?: {
  name?: string | null;
  displayName?: string | null;
} | null): string {
  return (user?.displayName?.trim() || user?.name?.trim() || '').trim();
}

export function maskCpf(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
}

export function maskPhone(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10)
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7, 11)}`;
}

export function calculateCombinations(n: number, k: number): number {
  if (k < 0 || n < k) return 0;
  if (k === 0 || k === n) return 1;
  const r = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= r; i++) {
    result = (result * (n - r + i)) / i;
  }
  return Math.round(result);
}

export function parseNumbersInput(raw: string): {
  tokens: string[];
  unique: string[];
  hasDuplicates: boolean;
} {
  const tokens = raw
    .split(/[\s,;|-]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t.length === 1 && /^\d$/.test(t) ? `0${t}` : t));
  const unique = Array.from(new Set(tokens));
  return {
    tokens,
    unique,
    hasDuplicates: tokens.length !== unique.length,
  };
}
