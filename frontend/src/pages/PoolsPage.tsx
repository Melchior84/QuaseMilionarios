import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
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
  formatCurrency,
  formatDateTime,
  getUserDisplayName,
} from '../utils/format';

export function PoolsPage() {
  const { user } = useAuth();
  const [pools, setPools] = useState<PoolSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'ACTIVE' | 'FINISHED' | 'ALL'>('ACTIVE');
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

  const filteredPools = pools.filter((pool) => {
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

  const openCount = pools.filter((p) => p.effectiveStatus === 'OPEN').length;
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
      <section className="relative overflow-hidden rounded-3xl border border-brand-200 bg-gradient-to-br from-white via-brand-50/50 to-brand-100/60 p-6 shadow-sm dark:border-brand-500/20 dark:from-slate-900 dark:via-slate-900 dark:to-brand-950/60 dark:shadow-none sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-brand-400/20 blur-3xl dark:bg-brand-500/15" />
        <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-brand-300/70 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {openCount}{' '}
                {openCount === 1
                  ? 'bolão aberto agora'
                  : 'bolões abertos agora'}
              </span>
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Bolões em andamento
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-slate-600 dark:text-slate-400">
              Escolha um bolão ativo, faça o pagamento via PIX e aguarde a
              confirmação do organizador para aparecer na lista oficial de
              participantes.
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4">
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
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab.id
                  ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Exibindo{' '}
          <span className="font-semibold text-slate-900 dark:text-white">
            {filteredPools.length}
          </span>{' '}
          {filteredPools.length === 1 ? 'bolão' : 'bolões'}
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
          <Ticket className="mx-auto mb-3 h-10 w-10 text-slate-400 dark:text-slate-600" />
          <h2 className="font-display text-lg font-bold text-slate-800 dark:text-slate-200">
            Nenhum bolão encontrado nesta categoria
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {user?.role === 'ADMIN'
              ? 'Acesse o painel Organização no menu superior para abrir o próximo bolão.'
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
            const isFinished = pool.effectiveStatus === 'FINISHED';
            const participationRibbonLabel = isFinished
              ? 'Participou'
              : 'Participando';

            return (
              <Link
                key={pool.id}
                to={`/boloes/${pool.id}`}
                className={`group relative flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-sm transition-all hover:border-brand-400 hover:shadow-md dark:bg-slate-900/75 dark:shadow-none dark:hover:border-brand-500/40 dark:hover:bg-slate-900 ${
                  isOrganizer
                    ? 'border-amber-300/80 dark:border-gold-500/35'
                    : isParticipating
                      ? 'border-brand-300/80 dark:border-brand-500/35'
                      : 'border-slate-200 dark:border-slate-800/90'
                }`}
              >
                {(isOrganizer || isParticipating) && (
                  <div className="absolute -top-px right-5 z-10 flex items-start gap-1.5">
                    {isParticipating && (
                      <div
                        title={
                          isFinished
                            ? `Você participou com ${myConfirmedQuotas} ${myConfirmedQuotas === 1 ? 'cota confirmada' : 'cotas confirmadas'}`
                            : `Você está participando com ${myConfirmedQuotas} ${myConfirmedQuotas === 1 ? 'cota confirmada' : 'cotas confirmadas'}`
                        }
                        style={{
                          clipPath:
                            'polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%)',
                        }}
                        className="flex items-center gap-0 bg-gradient-to-b from-brand-500 to-brand-600 px-2 pb-2.5 pt-1.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-md shadow-brand-600/25 transition-all duration-300 group-hover:gap-1 group-hover:px-2.5 group-hover:pb-4 group-hover:pt-2.5 dark:from-brand-400 dark:to-brand-600 dark:text-slate-950"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 stroke-[2.4]" />
                        <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-300 group-hover:max-w-[110px] group-hover:opacity-100">
                          {participationRibbonLabel}
                        </span>
                      </div>
                    )}
                    {isOrganizer && (
                      <div
                        title="Você é o organizador deste bolão"
                        style={{
                          clipPath:
                            'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)',
                        }}
                        className="flex items-center gap-1 bg-gradient-to-b from-amber-400 to-amber-500 px-2.5 pb-3 pt-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950 shadow-md shadow-amber-500/25 dark:from-gold-400 dark:to-gold-600"
                      >
                        <Bookmark className="h-3 w-3 fill-slate-950 stroke-[2.2]" />
                        <span>Organizador</span>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <div
                    className={`mb-3 flex flex-wrap items-center justify-between gap-2 ${
                      isOrganizer && isParticipating
                        ? 'pr-40'
                        : isOrganizer
                          ? 'pr-28'
                          : isParticipating
                            ? 'pr-12'
                            : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 dark:bg-slate-800 dark:text-brand-300">
                        {pool.lotteryType} • {pool.drawReference}
                      </span>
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

                  <div className="mt-4 grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-3 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/70">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-gold-400" />
                        <span className="truncate">Prêmio estimado</span>
                      </p>
                      <p
                        title={formatCurrency(pool.prizeAmount)}
                        className={`mt-1 whitespace-nowrap font-display font-extrabold text-amber-600 dark:text-gold-300 ${
                          formatCurrency(pool.prizeAmount).length > 16
                            ? 'text-sm'
                            : formatCurrency(pool.prizeAmount).length > 13
                              ? 'text-base'
                              : 'text-lg'
                        }`}
                      >
                        {formatCurrency(pool.prizeAmount)}
                      </p>
                      {pool.wonPrizeAmount && pool.wonPrizeAmount > 0 && (
                        <p className="mt-0.5 text-[11px] font-bold text-brand-700 dark:text-brand-300">
                          Ganho: {formatCurrency(pool.wonPrizeAmount)}
                        </p>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Valor da cota
                      </p>
                      <p className="mt-1 whitespace-nowrap font-display text-lg font-extrabold text-slate-900 dark:text-white">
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

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                      Sorteio: {formatDateTime(pool.drawAt)}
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
                      <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                        Você tem {myConfirmedQuotas} cota(s) confirmada(s)
                      </span>
                    )}
                    {myPendingCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                        <Clock className="h-3 w-3" />
                        Pagamento em análise
                      </span>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 transition-transform group-hover:translate-x-0.5 dark:text-brand-400">
                    Ver detalhes
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
