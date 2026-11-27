import { PaymentStatus, PoolStatus } from '../types';

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value) || 0);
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
    className: 'bg-brand-500/15 text-brand-300 border-brand-500/30',
  },
  CLOSED: {
    label: 'Fechado para apostas',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  FINISHED: {
    label: 'Sorteado',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  CANCELLED: {
    label: 'Cancelado',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: 'Aguardando confirmação',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  CONFIRMED: {
    label: 'Confirmado',
    className: 'bg-brand-500/15 text-brand-300 border-brand-500/30',
  },
  REJECTED: {
    label: 'Recusado',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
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
