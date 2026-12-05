import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Layers,
  Lock,
  Sparkles,
  Ticket,
  Trophy,
  Users,
} from 'lucide-react';
import { EffectivePoolStatus } from '../types';
import {
  EFFECTIVE_POOL_STATUS_META,
  formatCompactCurrency,
  formatCurrency,
  formatDateTime,
} from '../utils/format';

export interface PublicFeaturedPool {
  id: string;
  name: string;
  lotteryType: string;
  drawReference: string;
  drawAt: string;
  joinDeadlineAt: string;
  allowMultipleQuotas: boolean;
  plannedDrawsCount?: number;
  completedDrawsCount?: number;
  activeDrawSequence?: number | null;
  prizeAmount: number;
  effectiveQuotaPrice: number;
  effectiveStatus: EffectivePoolStatus;
  confirmedParticipantsCount: number;
  confirmedQuotas: number;
}

type HomeTheme =
  | 'classic'
  | 'year-end'
  | 'sao-joao'
  | 'independence'
  | 'easter';

const SINGLE_THEME_STYLES: Record<
  HomeTheme,
  {
    card: string;
    openStrip: string;
    badge: string;
    box: string;
    ctaOpen: string;
  }
> = {
  classic: {
    card: 'border-slate-200 bg-white hover:border-brand-400 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-brand-500/50',
    openStrip:
      'border-brand-200/80 bg-brand-50/90 text-brand-800 dark:border-brand-500/25 dark:bg-brand-500/15 dark:text-brand-200',
    badge:
      'bg-brand-50 text-brand-700 dark:bg-slate-800 dark:text-brand-300',
    box: 'border-amber-200/70 bg-gradient-to-r from-amber-50/55 via-slate-50 to-slate-50 dark:border-slate-800 dark:from-gold-500/10 dark:via-slate-950/75 dark:to-slate-950/75',
    ctaOpen:
      'bg-brand-600 text-white shadow-sm hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400',
  },
  'year-end': {
    card: 'border-amber-200/90 bg-white hover:border-amber-400 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-gold-500/40',
    openStrip:
      'border-amber-200/80 bg-amber-50/90 text-amber-900 dark:border-gold-500/25 dark:bg-gold-500/15 dark:text-gold-200',
    badge:
      'bg-amber-50 text-amber-800 dark:bg-gold-500/15 dark:text-gold-300',
    box: 'border-amber-200/80 bg-gradient-to-r from-amber-50/80 via-amber-50/35 to-white dark:border-slate-800 dark:from-gold-500/10 dark:via-slate-950/75 dark:to-slate-950/75',
    ctaOpen:
      'bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-sm hover:brightness-105 dark:from-brand-500 dark:to-brand-400 dark:text-slate-950',
  },
  'sao-joao': {
    card: 'border-orange-200/90 bg-white hover:border-orange-400 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-orange-500/40',
    openStrip:
      'border-orange-200/80 bg-orange-50/90 text-orange-900 dark:border-orange-500/25 dark:bg-orange-500/15 dark:text-orange-200',
    badge:
      'bg-orange-50 text-orange-800 dark:bg-orange-500/15 dark:text-amber-300',
    box: 'border-orange-200/70 bg-gradient-to-r from-orange-50/70 via-amber-50/30 to-white dark:border-slate-800 dark:from-orange-500/10 dark:via-slate-950/75 dark:to-slate-950/75',
    ctaOpen:
      'bg-gradient-to-r from-orange-600 to-amber-500 text-white shadow-sm hover:brightness-105',
  },
  independence: {
    card: 'border-emerald-200/90 bg-white hover:border-emerald-400 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-emerald-500/40',
    openStrip:
      'border-emerald-200/80 bg-emerald-50/90 text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-200',
    badge:
      'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
    box: 'border-emerald-200/70 bg-gradient-to-r from-emerald-50/60 via-yellow-50/30 to-white dark:border-slate-800 dark:from-emerald-500/10 dark:via-slate-950/75 dark:to-slate-950/75',
    ctaOpen:
      'bg-gradient-to-r from-emerald-600 to-blue-700 text-white shadow-sm hover:brightness-105',
  },
  easter: {
    card: 'border-purple-200/90 bg-white hover:border-purple-400 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-purple-500/40',
    openStrip:
      'border-purple-200/80 bg-purple-50/90 text-purple-900 dark:border-purple-500/25 dark:bg-purple-500/15 dark:text-purple-200',
    badge:
      'bg-purple-50 text-purple-800 dark:bg-purple-500/15 dark:text-purple-300',
    box: 'border-purple-200/70 bg-gradient-to-r from-purple-50/60 via-fuchsia-50/30 to-white dark:border-slate-800 dark:from-purple-500/10 dark:via-slate-950/75 dark:to-slate-950/75',
    ctaOpen:
      'bg-gradient-to-r from-purple-600 to-fuchsia-500 text-white shadow-sm hover:brightness-105',
  },
};

export function PublicPoolCard({
  pool,
  theme = 'classic',
  singleCtaLabel = 'Entrar para participar',
}: {
  pool: PublicFeaturedPool;
  theme?: HomeTheme;
  singleCtaLabel?: string;
}) {
  const statusMeta = EFFECTIVE_POOL_STATUS_META[pool.effectiveStatus];
  const isJoinOpen = pool.effectiveStatus === 'OPEN';
  const isSeries = (pool.plannedDrawsCount ?? 1) > 1;
  const totalDraws = Math.max(1, pool.plannedDrawsCount ?? 1);
  const currentStep =
    pool.effectiveStatus === 'FINISHED'
      ? totalDraws
      : Math.min(
          totalDraws,
          pool.activeDrawSequence ?? (pool.completedDrawsCount ?? 0) + 1,
        );

  if (isSeries) {
    return (
      <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-indigo-300/90 bg-gradient-to-br from-indigo-50/75 via-white to-violet-50/50 shadow-sm ring-1 ring-indigo-500/15 transition-all hover:border-indigo-400 hover:shadow-lg hover:shadow-indigo-500/10 dark:border-indigo-500/45 dark:from-indigo-950/35 dark:via-slate-900/95 dark:to-violet-950/25 dark:shadow-none">
        {/* Barra gradiente de Série */}
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-violet-500 to-fuchsia-500" />

        {/* Faixa de disponibilidade */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-[11px] font-bold ${
            isJoinOpen
              ? 'border-indigo-200/80 bg-gradient-to-r from-indigo-100/90 via-violet-50/90 to-indigo-50/80 text-indigo-900 dark:border-indigo-500/30 dark:from-indigo-500/20 dark:via-violet-500/15 dark:to-indigo-500/10 dark:text-indigo-200'
              : 'border-slate-200/80 bg-slate-50/90 text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {isJoinOpen ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />
                Inscrições abertas • 1 cota garante todos os {totalDraws}{' '}
                concursos
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5 opacity-75" />
                Inscrições encerradas • Série em andamento
              </>
            )}
          </span>
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.className}`}
          >
            {statusMeta.label}
          </span>
        </div>

        <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white shadow-sm">
                <Layers className="h-3 w-3" />
                Série • {currentStep}/{totalDraws} concursos
              </span>
              <span className="rounded-lg bg-indigo-100/80 px-2 py-0.5 text-[11px] font-bold text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-200">
                {pool.lotteryType} • {pool.drawReference}
              </span>
            </div>

            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {pool.name}
            </h3>

            <div className="relative mt-3 overflow-hidden rounded-xl border border-indigo-200/80 bg-gradient-to-br from-indigo-100/65 via-white to-violet-100/45 p-3.5 shadow-inner dark:border-indigo-500/30 dark:from-indigo-500/15 dark:via-slate-950/75 dark:to-violet-500/10">
              <Layers className="pointer-events-none absolute -bottom-2 -right-2 h-16 w-16 text-indigo-500/10" />
              <div className="relative grid grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] items-center gap-3">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    <Sparkles className="h-3 w-3" />
                    Passe da Série (Pool)
                  </p>
                  {pool.prizeAmount > 0 ? (
                    <p
                      title={formatCurrency(pool.prizeAmount)}
                      className="mt-0.5 break-words bg-gradient-to-r from-amber-600 via-orange-500 to-amber-500 bg-clip-text font-display text-lg font-black text-transparent dark:from-gold-200 dark:via-amber-300 dark:to-gold-400 sm:text-xl"
                    >
                      {formatCompactCurrency(pool.prizeAmount)}
                    </p>
                  ) : (
                    <p className="mt-0.5 font-display text-sm font-extrabold text-indigo-950 dark:text-white sm:text-base">
                      {totalDraws} concursos em 1 cota
                    </p>
                  )}
                  {totalDraws <= 10 ? (
                    <div className="mt-2 flex items-center gap-1">
                      {Array.from({ length: totalDraws }, (_, i) => {
                        const stepNum = i + 1;
                        const isDone =
                          pool.effectiveStatus === 'FINISHED' ||
                          stepNum < currentStep;
                        const isCurrent =
                          pool.effectiveStatus !== 'FINISHED' &&
                          stepNum === currentStep;
                        return (
                          <span
                            key={stepNum}
                            className={`h-2 flex-1 rounded-full ${
                              isDone
                                ? 'bg-indigo-600 dark:bg-indigo-400'
                                : isCurrent
                                  ? 'bg-gradient-to-r from-violet-500 to-fuchsia-500 ring-2 ring-violet-300/70 dark:ring-violet-500/40'
                                  : 'bg-indigo-200/70 dark:bg-slate-800'
                            }`}
                          />
                        );
                      })}
                      <span className="ml-1 shrink-0 text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300">
                        {currentStep}/{totalDraws}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-indigo-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-500 to-fuchsia-500"
                          style={{
                            width: `${Math.min(100, Math.round((currentStep / totalDraws) * 100))}%`,
                          }}
                        />
                      </div>
                      <span className="shrink-0 text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300">
                        {currentStep}/{totalDraws}
                      </span>
                    </div>
                  )}
                </div>
                <div className="min-w-0 border-l border-indigo-200/70 pl-3 dark:border-indigo-500/25">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-700/80 dark:text-indigo-300/80">
                    Cota da série
                  </p>
                  <p className="mt-0.5 break-words font-display text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
                    {formatCurrency(pool.effectiveQuotaPrice)}
                  </p>
                  <p className="text-[10px] font-semibold text-indigo-700/75 dark:text-indigo-300/75">
                    Pagamento único
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                Sorteio #{currentStep}: {formatDateTime(pool.drawAt)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                {isJoinOpen
                  ? `Ingresso até: ${formatDateTime(pool.joinDeadlineAt)}`
                  : `Ingresso encerrado (${formatDateTime(pool.joinDeadlineAt)})`}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" />
                {pool.confirmedParticipantsCount} confirmado(s) •{' '}
                {pool.confirmedQuotas} cota(s)
              </span>
            </div>
          </div>

          <div className="mt-4">
            <Link
              to={`/login?redirect=${encodeURIComponent(`/boloes/${pool.id}`)}`}
              className={
                isJoinOpen
                  ? 'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110'
                  : 'inline-flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-indigo-500/10'
              }
            >
              <span>
                {isJoinOpen
                  ? 'Entrar nesta série'
                  : 'Acompanhar série (ver jogos e sorteios)'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const s = SINGLE_THEME_STYLES[theme];
  const isBillion = pool.prizeAmount >= 1_000_000_000;
  const isHundredMillion =
    !isBillion && pool.prizeAmount >= 100_000_000;

  return (
    <div
      className={`group flex flex-col justify-between overflow-hidden rounded-2xl border shadow-sm transition-all hover:shadow-md dark:shadow-none ${s.card}`}
    >
      {/* Faixa de disponibilidade */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-[11px] font-bold ${
          isJoinOpen
            ? s.openStrip
            : 'border-slate-200/80 bg-slate-50/90 text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          {isJoinOpen ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Inscrições abertas • Bolão único
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5 opacity-75" />
              Inscrições encerradas
            </>
          )}
        </span>
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.className}`}
        >
          {statusMeta.label}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-xs font-bold ${s.badge}`}
            >
              <Ticket className="h-3 w-3" />
              {pool.lotteryType} • {pool.drawReference}
            </span>
            <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {pool.allowMultipleQuotas ? 'Múltiplas cotas' : 'Cota única'}
            </span>
          </div>

          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {pool.name}
          </h3>

          <div
            className={`mt-3 grid grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] items-center gap-3 rounded-xl border p-3.5 ${
              isBillion
                ? 'border-amber-400/90 bg-gradient-to-r from-amber-100/90 via-amber-50/75 to-orange-50/50 ring-1 ring-amber-400/25 dark:border-gold-400/60 dark:from-gold-500/20 dark:via-amber-500/15 dark:to-slate-950/80'
                : s.box
            }`}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-gold-300">
                  <Trophy className="h-3 w-3 shrink-0 text-amber-500 dark:text-gold-400" />
                  Prêmio estimado
                </p>
                {isBillion && (
                  <span className="rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-2 py-0.5 text-[9px] font-black uppercase text-white">
                    Bilionário
                  </span>
                )}
                {isHundredMillion && (
                  <span className="rounded-full bg-amber-200/90 px-2 py-0.5 text-[9px] font-extrabold uppercase text-amber-900 dark:bg-gold-500/25 dark:text-gold-200">
                    Super Prêmio
                  </span>
                )}
              </div>
              <p
                title={formatCurrency(pool.prizeAmount)}
                className={`mt-0.5 break-words font-display leading-tight ${
                  isBillion
                    ? 'bg-gradient-to-r from-amber-600 via-orange-500 to-rose-500 bg-clip-text text-2xl font-black text-transparent dark:from-gold-200 dark:via-amber-300 dark:to-orange-400'
                    : isHundredMillion
                      ? 'bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 bg-clip-text text-xl font-black text-transparent dark:from-gold-300 dark:via-amber-300 dark:to-amber-400'
                      : 'text-lg font-extrabold text-amber-600 dark:text-gold-300'
                }`}
              >
                {formatCompactCurrency(pool.prizeAmount)}
              </p>
            </div>
            <div className="min-w-0 border-l border-slate-200/80 pl-3 dark:border-slate-800">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Valor da cota
              </p>
              <p className="mt-0.5 break-words font-display text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
                {formatCurrency(pool.effectiveQuotaPrice)}
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Sorteio: {formatDateTime(pool.drawAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {isJoinOpen
                ? `Ingresso até: ${formatDateTime(pool.joinDeadlineAt)}`
                : `Ingresso encerrado (${formatDateTime(pool.joinDeadlineAt)})`}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              {pool.confirmedParticipantsCount} confirmado(s) •{' '}
              {pool.confirmedQuotas} cota(s)
            </span>
          </div>
        </div>

        <div className="mt-4">
          <Link
            to={`/login?redirect=${encodeURIComponent(`/boloes/${pool.id}`)}`}
            className={
              isJoinOpen
                ? `inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${s.ctaOpen}`
                : 'inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }
          >
            <span>
              {isJoinOpen
                ? singleCtaLabel
                : 'Acompanhar bolão (inscrições encerradas)'}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
