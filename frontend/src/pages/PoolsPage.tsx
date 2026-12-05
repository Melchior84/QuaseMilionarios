import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  Clock,
  FileText,
  Layers,
  Sparkles,
  Ticket,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { CostSharingTooltip } from '../components/CostSharingTooltip';
import { api, extractErrorMessage } from '../services/api';
import { PoolSummary } from '../types';
import {
  EFFECTIVE_POOL_STATUS_META,
  formatCompactCurrency,
  formatCurrency,
  formatDateTime,
  getUserDisplayName,
} from '../utils/format';

export function PoolsPage({ mode = 'single' }: { mode?: 'single' | 'series' }) {
  const isSeriesMode = mode === 'series';
  const { user } = useAuth();
  const [pools, setPools] = useState<PoolSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'ACTIVE' | 'FINISHED' | 'ALL'>('ACTIVE');
  const [participationFilter, setParticipationFilter] = useState<
    'ALL' | 'NOT_JOINED' | 'JOINED'
  >('ALL');

  useEffect(() => {
    setParticipationFilter('ALL');
  }, [mode]);
  const reminderStorageKey = user?.id
    ? `qm_hide_profile_reminder_${user.id}`
    : '';
  const [profileReminderDismissed, setProfileReminderDismissed] = useState(
    () => {
      if (!reminderStorageKey) return false;
      try {
        return localStorage.getItem(reminderStorageKey) === '1';
      } catch {
        return false;
      }
    },
  );

  useEffect(() => {
    if (!reminderStorageKey) {
      setProfileReminderDismissed(false);
      return;
    }
    try {
      setProfileReminderDismissed(
        localStorage.getItem(reminderStorageKey) === '1',
      );
    } catch {
      setProfileReminderDismissed(false);
    }
  }, [reminderStorageKey]);

  const handleDismissProfileReminder = () => {
    setProfileReminderDismissed(true);
    if (reminderStorageKey) {
      try {
        localStorage.setItem(reminderStorageKey, '1');
      } catch {
        // ignore storage errors
      }
    }
  };

  const loadPools = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get<PoolSummary[]>('/pools');
      setPools(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao carregar os bolões.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPools();
  }, [loadPools]);

  const hasUserActiveParticipation = (pool: PoolSummary) =>
    pool.myParticipations.some(
      (p) => p.paymentStatus === 'CONFIRMED' || p.paymentStatus === 'PENDING',
    );

  const modePools = pools.filter((pool) =>
    isSeriesMode
      ? (pool.plannedDrawsCount ?? 1) > 1
      : (pool.plannedDrawsCount ?? 1) <= 1,
  );

  const otherModeOpenCount = pools.filter((pool) => {
    const isPoolSeries = (pool.plannedDrawsCount ?? 1) > 1;
    return isPoolSeries !== isSeriesMode && pool.effectiveStatus === 'OPEN';
  }).length;

  const tabPools = modePools.filter((pool) => {
    const st = pool.effectiveStatus;
    if (filter === 'ACTIVE') {
      return (
        st === 'OPEN' ||
        st === 'VALIDATING_PARTICIPANTS' ||
        st === 'AWAITING_DRAW' ||
        st === 'AWAITING_RESULT'
      );
    }
    if (filter === 'FINISHED') {
      return st === 'FINISHED' || st === 'CANCELLED';
    }
    return true;
  });

  const joinedInTabCount = tabPools.filter(hasUserActiveParticipation).length;
  const availableToJoinInTabCount = tabPools.filter(
    (pool) => !hasUserActiveParticipation(pool) && pool.isJoinOpen,
  ).length;
  const notJoinedInTabCount = tabPools.filter(
    (pool) => !hasUserActiveParticipation(pool),
  ).length;

  const filteredPools = tabPools
    .filter((pool) => {
      if (participationFilter === 'JOINED') {
        return hasUserActiveParticipation(pool);
      }
      if (participationFilter === 'NOT_JOINED') {
        return !hasUserActiveParticipation(pool);
      }
      return true;
    })
    .sort((a, b) => {
      const drawDiff =
        new Date(b.drawAt).getTime() - new Date(a.drawAt).getTime();
      if (drawDiff !== 0) return drawDiff;
      return (
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    });

  const openPools = modePools.filter((p) => p.effectiveStatus === 'OPEN');
  const openCount = openPools.length;
  const openJoinedCount = openPools.filter(hasUserActiveParticipation).length;
  const openNotJoinedCount = openCount - openJoinedCount;
  const missingCpf = !user?.cpf;
  const missingWhatsapp = !user?.whatsappPhone;
  const isProfileIncomplete = missingCpf || missingWhatsapp;
  const showProfileReminder = isProfileIncomplete && !profileReminderDismissed;

  return (
    <div className="space-y-8">
      {showProfileReminder && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-5 py-3.5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200 sm:flex-row sm:items-center">
          <p className="text-xs leading-relaxed sm:text-sm">
            {missingCpf && missingWhatsapp ? (
              <>
                Se desejar, complete seu perfil informando seu{' '}
                <strong>CPF</strong> e <strong>Celular / WhatsApp</strong>{' '}
                (opcionais) para facilitar a conferência e comunicação dos
                bolões.
              </>
            ) : missingCpf ? (
              <>
                Seu <strong>Celular / WhatsApp</strong> já está cadastrado! Se
                desejar, você também pode informar seu <strong>CPF</strong>{' '}
                (opcional) para agilizar a conferência de pagamentos.
              </>
            ) : (
              <>
                Seu <strong>CPF</strong> já está cadastrado! Se desejar,
                informe também seu <strong>Celular / WhatsApp</strong>{' '}
                (opcional) para facilitar a comunicação dos bolões.
              </>
            )}
          </p>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Link
              to="/perfil"
              className="inline-flex items-center justify-center rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-amber-500 dark:bg-gold-500 dark:text-slate-950 dark:hover:bg-gold-400"
            >
              Completar Perfil
            </Link>
            <button
              type="button"
              onClick={handleDismissProfileReminder}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300/80 bg-white/80 px-3 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-500/30 dark:bg-slate-900/60 dark:text-amber-200 dark:hover:bg-amber-500/20"
            >
              <X className="h-3.5 w-3.5" />
              Não mostrar novamente
            </button>
          </div>
        </div>
      )}
      <section
        className={`relative overflow-hidden rounded-3xl border p-6 shadow-sm dark:shadow-none sm:p-8 ${
          isSeriesMode
            ? 'border-indigo-200 bg-gradient-to-br from-white via-indigo-50/50 to-violet-100/60 dark:border-indigo-500/25 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/60'
            : 'border-brand-200 bg-gradient-to-br from-white via-brand-50/50 to-brand-100/60 dark:border-brand-500/20 dark:from-slate-900 dark:via-slate-900 dark:to-brand-950/60'
        }`}
      >
        <div
          className={`pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full blur-3xl ${
            isSeriesMode
              ? 'bg-indigo-400/20 dark:bg-indigo-500/15'
              : 'bg-brand-400/20 dark:bg-brand-500/15'
          }`}
        />
        <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  isSeriesMode
                    ? 'border-indigo-300/70 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300'
                    : 'border-brand-300/70 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300'
                }`}
              >
                {isSeriesMode ? (
                  <Layers className="h-3.5 w-3.5" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>
                  {openCount}{' '}
                  {isSeriesMode
                    ? openCount === 1
                      ? 'série aberta agora'
                      : 'séries abertas agora'
                    : openCount === 1
                      ? 'bolão aberto agora'
                      : 'bolões abertos agora'}
                </span>
              </span>
              {openJoinedCount > 0 && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border bg-white/80 px-2.5 py-1 text-xs font-bold dark:bg-slate-900/70 ${
                    isSeriesMode
                      ? 'border-indigo-300/80 text-indigo-700 dark:border-indigo-500/30 dark:text-indigo-300'
                      : 'border-brand-300/80 text-brand-700 dark:border-brand-500/30 dark:text-brand-300'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Você participa de {openJoinedCount}
                </span>
              )}
              {openNotJoinedCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-300/80 bg-sky-50/90 px-2.5 py-1 text-xs font-bold text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300">
                  <CircleDashed className="h-3.5 w-3.5" />
                  {openNotJoinedCount}{' '}
                  {openNotJoinedCount === 1
                    ? 'disponível sem cota sua'
                    : 'disponíveis sem cota sua'}
                </span>
              )}
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              {isSeriesMode
                ? 'Séries de Bolões (Pool)'
                : 'Bolões em andamento'}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-slate-600 dark:text-slate-400">
              {isSeriesMode
                ? 'Séries com múltiplos concursos sequenciais em uma cota única. Acompanhe o progresso das rodadas, jogos, bilhetes e eventual reinvestimento.'
                : 'Escolha um bolão avulso ativo, faça o pagamento via PIX e aguarde a confirmação do organizador para aparecer na lista oficial de participantes.'}
            </p>
          </div>

          {otherModeOpenCount > 0 && (
            <Link
              to={isSeriesMode ? '/' : '/series'}
              className={`inline-flex shrink-0 items-center gap-2 self-start rounded-2xl border px-4 py-2.5 text-xs font-bold shadow-sm transition-all sm:self-center ${
                isSeriesMode
                  ? 'border-brand-200 bg-white/90 text-brand-700 hover:border-brand-300 hover:bg-brand-50 dark:border-brand-500/30 dark:bg-slate-900/80 dark:text-brand-300 dark:hover:bg-brand-500/10'
                  : 'border-indigo-200 bg-white/90 text-indigo-700 hover:border-indigo-300 hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-slate-900/80 dark:text-indigo-300 dark:hover:bg-indigo-500/10'
              }`}
            >
              {isSeriesMode ? (
                <Ticket className="h-4 w-4" />
              ) : (
                <Layers className="h-4 w-4" />
              )}
              <span>
                {isSeriesMode
                  ? `${otherModeOpenCount} ${otherModeOpenCount === 1 ? 'bolão avulso aberto' : 'bolões avulsos abertos'}`
                  : `${otherModeOpenCount} ${otherModeOpenCount === 1 ? 'série aberta' : 'séries abertas'}`}
              </span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
            {(
              [
                { id: 'ACTIVE', label: 'Ativos' },
                { id: 'FINISHED', label: 'Encerrados' },
                { id: 'ALL', label: 'Todos' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setFilter(tab.id);
                  setParticipationFilter('ALL');
                }}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                  filter === tab.id
                    ? isSeriesMode
                      ? 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-slate-950'
                      : 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {tabPools.length > 0 && (
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
              <button
                type="button"
                onClick={() => setParticipationFilter('ALL')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  participationFilter === 'ALL'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Todos ({tabPools.length})
              </button>
              <button
                type="button"
                onClick={() => setParticipationFilter('JOINED')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  participationFilter === 'JOINED'
                    ? isSeriesMode
                      ? 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-slate-950'
                      : 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                    : isSeriesMode
                      ? 'text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10'
                      : 'text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {filter === 'FINISHED' ? 'Participei' : 'Participando'} (
                {joinedInTabCount})
              </button>
              <button
                type="button"
                onClick={() => setParticipationFilter('NOT_JOINED')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  participationFilter === 'NOT_JOINED'
                    ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                    : 'text-sky-700 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-500/10'
                }`}
              >
                <CircleDashed className="h-3.5 w-3.5" />
                {filter === 'ACTIVE' && availableToJoinInTabCount > 0
                  ? `Sem cota (${notJoinedInTabCount})`
                  : `Não participo (${notJoinedInTabCount})`}
              </button>
            </div>
          )}
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Exibindo{' '}
          <span className="font-semibold text-slate-900 dark:text-white">
            {filteredPools.length}
          </span>{' '}
          {isSeriesMode
            ? filteredPools.length === 1
              ? 'série'
              : 'séries'
            : filteredPools.length === 1
              ? 'bolão'
              : 'bolões'}
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white/80 dark:border-slate-800 dark:bg-slate-900/60"
            />
          ))}
        </div>
      ) : filteredPools.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/60 px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900/40">
          {isSeriesMode ? (
            <Layers className="mx-auto mb-3 h-10 w-10 text-indigo-400 dark:text-indigo-500/60" />
          ) : (
            <Ticket className="mx-auto mb-3 h-10 w-10 text-slate-400 dark:text-slate-600" />
          )}
          <h2 className="font-display text-lg font-bold text-slate-800 dark:text-slate-200">
            {isSeriesMode
              ? 'Nenhuma série encontrada nesta categoria'
              : 'Nenhum bolão encontrado nesta categoria'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {user?.role === 'ADMIN' || user?.role === 'ORGANIZER'
              ? isSeriesMode
                ? 'Acesse o painel Organização no menu superior para abrir a próxima série de bolões.'
                : 'Acesse o painel Organização no menu superior para abrir o próximo bolão.'
              : isSeriesMode
                ? 'Assim que um organizador abrir uma série de bolões, ela aparecerá aqui.'
                : 'Assim que um organizador abrir um bolão, ele aparecerá aqui.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredPools.map((pool) => {
            const statusMeta = EFFECTIVE_POOL_STATUS_META[pool.effectiveStatus];
            const isOrganizer = user?.id === pool.createdBy?.id;
            const myConfirmedQuotas = pool.myParticipations
              .filter((p) => p.paymentStatus === 'CONFIRMED')
              .reduce((sum, p) => sum + p.quotas, 0);
            const myPendingCount = pool.myParticipations.filter(
              (p) => p.paymentStatus === 'PENDING',
            ).length;

            const isParticipating = myConfirmedQuotas > 0;
            const isPendingOnly = !isParticipating && myPendingCount > 0;
            const isOpenWithoutQuota =
              !isParticipating && !isPendingOnly && pool.isJoinOpen;
            const isFinished = pool.effectiveStatus === 'FINISHED';
            const isSeries = (pool.plannedDrawsCount ?? 1) > 1;

            const cardBorderClass = isSeries
              ? 'border-indigo-300/90 bg-gradient-to-br from-indigo-50/65 via-white to-violet-50/40 ring-1 ring-indigo-500/20 hover:border-indigo-400 hover:shadow-lg hover:shadow-indigo-500/10 dark:border-indigo-500/45 dark:from-indigo-950/35 dark:via-slate-900/95 dark:to-violet-950/25 dark:ring-indigo-400/15 dark:hover:border-indigo-400/70'
              : isParticipating
                ? 'border-brand-400/90 bg-white ring-1 ring-brand-500/15 hover:border-brand-400 hover:shadow-md dark:border-brand-500/50 dark:bg-slate-900/75 dark:hover:border-brand-500/60 dark:hover:bg-slate-900'
                : isPendingOnly
                  ? 'border-amber-400/90 bg-white ring-1 ring-amber-500/15 hover:border-amber-400 hover:shadow-md dark:border-amber-500/50 dark:bg-slate-900/75 dark:hover:bg-slate-900'
                  : isOpenWithoutQuota
                    ? 'border-sky-300/90 bg-white hover:border-brand-400 hover:shadow-md dark:border-sky-500/40 dark:bg-slate-900/75 dark:hover:border-brand-500/50 dark:hover:bg-slate-900'
                    : 'border-slate-200 bg-white hover:border-brand-400 hover:shadow-md dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-brand-500/50 dark:hover:bg-slate-900';

            const topStripClass = isSeries
              ? isParticipating
                ? 'border-indigo-200/80 bg-gradient-to-r from-indigo-100/90 via-violet-50/90 to-indigo-50/80 text-indigo-900 dark:border-indigo-500/30 dark:from-indigo-500/20 dark:via-violet-500/15 dark:to-indigo-500/10 dark:text-indigo-200'
                : isPendingOnly
                  ? 'border-amber-200/80 bg-amber-50/95 text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'border-indigo-200/70 bg-indigo-50/80 text-indigo-800 dark:border-indigo-500/25 dark:bg-indigo-500/15 dark:text-indigo-200'
              : isParticipating
                ? 'border-brand-200/80 bg-brand-50/90 text-brand-800 dark:border-brand-500/25 dark:bg-brand-500/15 dark:text-brand-200'
                : isPendingOnly
                  ? 'border-amber-200/80 bg-amber-50/95 text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-200'
                  : isOpenWithoutQuota
                    ? 'border-sky-200/80 bg-sky-50/90 text-sky-900 dark:border-sky-500/25 dark:bg-sky-500/10 dark:text-sky-200'
                    : 'border-slate-200/80 bg-slate-50/90 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400';

            const prizeTier =
              pool.prizeAmount >= 1_000_000_000
                ? 'BILLION'
                : pool.prizeAmount >= 100_000_000
                  ? 'HUNDRED_MILLION'
                  : pool.prizeAmount >= 10_000_000
                    ? 'TEN_MILLION'
                    : 'STANDARD';

            const prizeBoxClass =
              prizeTier === 'BILLION'
                ? 'border-amber-400/90 bg-gradient-to-r from-amber-100/90 via-amber-50/80 to-orange-50/50 ring-1 ring-amber-400/30 shadow-sm shadow-amber-500/15 dark:border-gold-400/60 dark:from-gold-500/20 dark:via-amber-500/15 dark:to-slate-950/80 dark:ring-gold-400/25'
                : prizeTier === 'HUNDRED_MILLION'
                  ? 'border-amber-300/85 bg-gradient-to-r from-amber-50/90 via-amber-50/40 to-slate-50 dark:border-gold-500/40 dark:from-gold-500/15 dark:via-slate-950/75 dark:to-slate-950/75'
                  : prizeTier === 'TEN_MILLION'
                    ? 'border-amber-200/70 bg-gradient-to-r from-amber-50/45 via-slate-50 to-slate-50 dark:border-slate-800 dark:from-gold-500/5 dark:via-slate-950/70 dark:to-slate-950/70'
                    : 'border-slate-200/80 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/70';

            const prizeValueClass =
              prizeTier === 'BILLION'
                ? 'bg-gradient-to-r from-amber-600 via-orange-500 to-rose-500 bg-clip-text text-3xl font-black tracking-tight text-transparent drop-shadow-sm dark:from-gold-200 dark:via-amber-300 dark:to-orange-400 sm:text-[34px]'
                : prizeTier === 'HUNDRED_MILLION'
                  ? 'bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 bg-clip-text text-2xl font-black tracking-tight text-transparent dark:from-gold-300 dark:via-amber-300 dark:to-amber-400 sm:text-[28px]'
                  : prizeTier === 'TEN_MILLION'
                    ? 'text-xl font-extrabold text-amber-600 dark:text-gold-300 sm:text-[22px]'
                    : 'text-lg font-extrabold text-amber-600 dark:text-gold-300 sm:text-xl';

            return (
              <Link
                key={pool.id}
                to={`/boloes/${pool.id}`}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border shadow-sm transition-all dark:shadow-none ${cardBorderClass}`}
              >
                {isSeries && (
                  <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-violet-500 to-fuchsia-500" />
                )}
                {/* Faixa superior sempre visível indicando o vínculo do usuário com o bolão */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-2.5 text-xs font-bold ${topStripClass}`}
                >
                  <div className="flex items-center gap-1.5">
                    {isParticipating ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[2.4]" />
                        <span>
                          {isFinished
                            ? 'Você participou'
                            : 'Você está participando'}{' '}
                          • {myConfirmedQuotas}{' '}
                          {myConfirmedQuotas === 1 ? 'cota' : 'cotas'}
                          {myPendingCount > 0 ? ' (+ PIX em análise)' : ''}
                        </span>
                      </>
                    ) : isPendingOnly ? (
                      <>
                        <Clock className="h-4 w-4 shrink-0 stroke-[2.3]" />
                        <span>
                          Cota reservada • Aguardando confirmação PIX
                        </span>
                      </>
                    ) : isOpenWithoutQuota ? (
                      <>
                        <CircleDashed className="h-4 w-4 shrink-0 stroke-[2.3]" />
                        <span>
                          Aberto • Você ainda não adquiriu cota
                        </span>
                      </>
                    ) : (
                      <>
                        <CircleDashed className="h-3.5 w-3.5 shrink-0 opacity-70" />
                        <span className="font-semibold">
                          {isFinished
                            ? 'Você não participou deste bolão'
                            : 'Inscrições encerradas • Sem cota sua'}
                        </span>
                      </>
                    )}
                  </div>

                  {isOrganizer && (
                    <span
                      title="Você é o organizador deste bolão"
                      className="inline-flex items-center gap-1 rounded-full bg-amber-400/95 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950 shadow-sm dark:bg-gold-400"
                    >
                      <Bookmark className="h-3 w-3 fill-slate-950 stroke-[2.2]" />
                      Organizador
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isSeries ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white shadow-sm shadow-indigo-600/25">
                            <Layers className="h-3 w-3" />
                            {pool.effectiveStatus === 'FINISHED'
                              ? `Série • ${pool.completedDrawsCount ?? pool.plannedDrawsCount}/${pool.plannedDrawsCount} concluídos`
                              : `Série • ${pool.activeDraw?.sequence ?? Math.min(pool.plannedDrawsCount ?? 1, (pool.completedDrawsCount ?? 0) + 1)}/${pool.plannedDrawsCount} concursos`}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 dark:bg-slate-800 dark:text-brand-300">
                            <Ticket className="h-3 w-3" />
                            {pool.lotteryType} • {pool.drawReference}
                          </span>
                        )}
                        {isSeries && (
                          <span className="rounded-lg bg-indigo-100/80 px-2 py-1 text-[11px] font-bold text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-200">
                            {pool.lotteryType} •{' '}
                            {pool.activeDraw
                              ? pool.activeDraw.drawReference
                              : pool.drawReference}
                          </span>
                        )}
                        <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800/90 dark:text-slate-300">
                          {pool.allowMultipleQuotas
                            ? 'Múltiplas cotas'
                            : 'Cota única'}
                        </span>
                        {pool.wonPrizeAmount && pool.wonPrizeAmount > 0 && (
                          <span
                            title={`Bolão premiado! Prêmio recebido: ${formatCurrency(pool.wonPrizeAmount)}`}
                            className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-950 shadow-sm shadow-amber-500/30 dark:from-gold-400 dark:to-gold-500"
                          >
                            <Trophy className="h-3 w-3 stroke-[2.5]" />
                            Premiado
                          </span>
                        )}
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                  <h2 className="font-display text-xl font-bold text-slate-900 transition-colors group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-300">
                    {pool.name}
                  </h2>
                  {pool.createdBy && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Organizador:{' '}
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {getUserDisplayName(pool.createdBy)}
                      </span>
                    </p>
                  )}

                  {isSeries ? (
                    <div className="relative mt-4 overflow-hidden rounded-xl border border-indigo-200/90 bg-gradient-to-br from-indigo-100/70 via-white to-violet-100/50 p-4 shadow-inner dark:border-indigo-500/35 dark:from-indigo-500/20 dark:via-slate-950/80 dark:to-violet-500/15">
                      <Layers className="pointer-events-none absolute -bottom-2 -right-2 h-16 w-16 text-indigo-500/10 dark:text-indigo-400/10" />
                      <div className="relative grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-center gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                              <Sparkles className="h-3 w-3" />
                              Passe da Série (Pool)
                            </span>
                            {pool.activeDraw && (
                              <span className="rounded-full bg-indigo-600/15 px-2 py-0.5 text-[10px] font-extrabold text-indigo-800 dark:bg-indigo-400/20 dark:text-indigo-200">
                                Atual: #{pool.activeDraw.sequence} •{' '}
                                {pool.activeDraw.drawReference}
                              </span>
                            )}
                          </div>
                          {pool.activeDraw?.estimatedPrize &&
                          pool.activeDraw.estimatedPrize > 0 ? (
                            <p className="mt-1 bg-gradient-to-r from-amber-600 via-orange-500 to-amber-500 bg-clip-text font-display text-xl font-black text-transparent dark:from-gold-200 dark:via-amber-300 dark:to-gold-400 sm:text-2xl">
                              {formatCompactCurrency(
                                pool.activeDraw.estimatedPrize,
                              )}
                            </p>
                          ) : (
                            <p className="mt-1 font-display text-lg font-extrabold text-indigo-950 dark:text-white">
                              {pool.plannedDrawsCount} concursos em 1 cota
                            </p>
                          )}
                          {(() => {
                            const totalDraws = Math.max(
                              1,
                              pool.plannedDrawsCount ?? 1,
                            );
                            const currentStep =
                              pool.effectiveStatus === 'FINISHED'
                                ? totalDraws
                                : Math.min(
                                    totalDraws,
                                    pool.activeDraw?.sequence ??
                                      (pool.completedDrawsCount ?? 0) + 1,
                                  );
                            return totalDraws <= 10 ? (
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
                                      title={`Concurso #${stepNum}`}
                                      className={`h-2 flex-1 rounded-full transition-all ${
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
                                      width: `${Math.min(
                                        100,
                                        Math.round(
                                          (currentStep / totalDraws) * 100,
                                        ),
                                      )}%`,
                                    }}
                                  />
                                </div>
                                <span className="shrink-0 text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300">
                                  {currentStep}/{totalDraws}
                                </span>
                              </div>
                            );
                          })()}
                        </div>
                        <div className="min-w-0 border-l border-indigo-200/80 pl-3 dark:border-indigo-500/25">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-700/80 dark:text-indigo-300/80">
                            Cota da série
                          </p>
                          <p className="mt-1 whitespace-nowrap font-display text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
                            {formatCurrency(
                              pool.effectiveQuotaPrice ?? pool.quotaPrice,
                            )}
                          </p>
                          <p className="mt-0.5 text-[10px] font-semibold text-indigo-700/80 dark:text-indigo-300/80">
                            Pagamento único
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                  <div
                    className={`mt-4 grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-center gap-3 rounded-xl border p-4 transition-all ${prizeBoxClass}`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-amber-700/90 dark:text-gold-300/90">
                          <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-gold-400" />
                          <span className="truncate">Prêmio estimado</span>
                        </p>
                        {prizeTier === 'BILLION' && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white shadow-sm">
                            <Sparkles className="h-2.5 w-2.5" />
                            Bilionário
                          </span>
                        )}
                        {prizeTier === 'HUNDRED_MILLION' && (
                          <span className="inline-flex items-center rounded-full bg-amber-200/90 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-amber-900 dark:bg-gold-500/25 dark:text-gold-200">
                            Super Prêmio
                          </span>
                        )}
                      </div>
                      <p
                        title={formatCurrency(pool.prizeAmount)}
                        className={`mt-1 whitespace-nowrap font-display leading-tight ${prizeValueClass}`}
                      >
                        {formatCompactCurrency(pool.prizeAmount)}
                      </p>
                      {pool.wonPrizeAmount && pool.wonPrizeAmount > 0 && (
                        <p className="mt-0.5 text-[11px] font-bold text-brand-700 dark:text-brand-300">
                          Ganho: {formatCurrency(pool.wonPrizeAmount)}
                        </p>
                      )}
                    </div>
                    <div className="min-w-0 border-l border-slate-200/80 pl-3 dark:border-slate-800">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Valor da cota
                      </p>
                      <p className="mt-1 whitespace-nowrap font-display text-sm font-extrabold text-slate-800 dark:text-slate-100 sm:text-base">
                        {formatCurrency(
                          pool.effectiveQuotaPrice ?? pool.quotaPrice,
                        )}
                      </p>
                      {pool.hasServiceFee &&
                        pool.showServiceFeeToParticipants &&
                        (pool.serviceFee || 0) > 0 && (
                          <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                            Cota do Jogo {formatCurrency(pool.quotaPrice)} +
                            Rateio {formatCurrency(pool.serviceFee || 0)}
                            <CostSharingTooltip align="right" />
                          </p>
                        )}
                    </div>
                  </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                      {pool.activeDraw
                        ? pool.activeDraw.drawAt
                          ? `Sorteio #${pool.activeDraw.sequence}: ${formatDateTime(pool.activeDraw.drawAt)}`
                          : `Sorteio #${pool.activeDraw.sequence}: data a definir`
                        : `Sorteio: ${formatDateTime(pool.drawAt)}`}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                      {pool.isJoinOpen
                        ? `Ingresso até: ${formatDateTime(pool.joinDeadlineAt)}`
                        : `Ingresso encerrado (${formatDateTime(pool.joinDeadlineAt)})`}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                      {pool.stats.confirmedParticipantsCount} confirmado(s) •{' '}
                      {pool.stats.confirmedQuotas} cota(s)
                    </span>
                    {(pool.stats.gamesCount || 0) > 0 && (
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                        {pool.stats.gamesCount} jogo(s)
                      </span>
                    )}
                  </div>
                </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800/80">
                    <div className="flex flex-wrap items-center gap-2">
                      {myConfirmedQuotas > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                          <CheckCircle2 className="h-3 w-3" />
                          {myConfirmedQuotas}{' '}
                          {myConfirmedQuotas === 1
                            ? 'cota confirmada'
                            : 'cotas confirmadas'}
                        </span>
                      )}
                      {myPendingCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                          <Clock className="h-3 w-3" />
                          PIX em análise
                        </span>
                      )}
                      {isOpenWithoutQuota && (
                        <span className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
                          Pronto para participar
                        </span>
                      )}
                    </div>

                    {isOpenWithoutQuota ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition ${
                          isSeries
                            ? 'bg-gradient-to-r from-indigo-600 to-violet-600 group-hover:brightness-110'
                            : 'bg-brand-600 group-hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:group-hover:bg-brand-400'
                        }`}
                      >
                        {isSeries ? 'Entrar na série' : 'Garantir cota'}
                        <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    ) : isPendingOnly ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 transition-transform group-hover:translate-x-0.5 dark:text-gold-300">
                        Ver PIX / status
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    ) : isParticipating &&
                      pool.isJoinOpen &&
                      pool.allowMultipleQuotas ? (
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold transition-transform group-hover:translate-x-0.5 ${
                          isSeries
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-brand-600 dark:text-brand-400'
                        }`}
                      >
                        Ver / novas cotas
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold transition-transform group-hover:translate-x-0.5 ${
                          isSeries
                            ? 'text-indigo-700 group-hover:text-indigo-600 dark:text-indigo-300 dark:group-hover:text-indigo-200'
                            : 'text-slate-600 group-hover:text-brand-600 dark:text-slate-300 dark:group-hover:text-brand-400'
                        }`}
                      >
                        {isSeries
                          ? 'Acompanhar série'
                          : isParticipating
                            ? 'Ver minha cota'
                            : 'Ver detalhes'}
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
