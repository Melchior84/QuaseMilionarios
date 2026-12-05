import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileImage,
  FileText,
  MessageSquareText,
  Minus,
  Plus,
  QrCode,
  RotateCcw,
  Sparkles,
  Trophy,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { AuthenticatedImage } from '../components/AuthenticatedImage';
import { PixQrCard } from '../components/PixQrCard';
import { CostSharingTooltip } from '../components/CostSharingTooltip';
import { RegretRightTooltip } from '../components/RegretRightTooltip';
import { useAuth } from '../contexts/AuthContext';
import {
  api,
  extractErrorMessage,
  openAuthenticatedFile,
} from '../services/api';
import { AvailablePrizeCredits, PoolDetail } from '../types';
import {
  EFFECTIVE_POOL_STATUS_META,
  formatCompactCurrency,
  formatCurrency,
  formatDateTime,
  getUserDisplayName,
  PAYMENT_STATUS_META,
} from '../utils/format';

export function PoolDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [pool, setPool] = useState<PoolDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [quotas, setQuotas] = useState(1);
  const [notes, setNotes] = useState('');
  const [feeAcknowledged, setFeeAcknowledged] = useState(false);
  const [usePrizeCredit, setUsePrizeCredit] = useState(false);
  const [prizeCredits, setPrizeCredits] =
    useState<AvailablePrizeCredits | null>(null);
  const [joining, setJoining] = useState(false);
  const [joinFeedback, setJoinFeedback] = useState('');
  const [expandedPixIds, setExpandedPixIds] = useState<Record<string, boolean>>(
    {},
  );
  const [uploadingReceiptId, setUploadingReceiptId] = useState<string | null>(
    null,
  );
  const [gamesExpanded, setGamesExpanded] = useState(true);
  const [selectedDrawId, setSelectedDrawId] = useState<string | null>(null);
  const [ticketsExpanded, setTicketsExpanded] = useState(true);
  const [newQuotasExpanded, setNewQuotasExpanded] = useState(false);
  const [withdrawingParticipationId, setWithdrawingParticipationId] = useState<
    string | null
  >(null);

  const handleWithdrawByRegret = async (participationId: string, amount: number) => {
    const currentRegretCount = pool?.myRegretCount ?? 0;
    const nextRegretNumber = currentRegretCount + 1;
    const warningText =
      nextRegretNumber >= 2
        ? '\n\n⚠️ ATENÇÃO: Esta é sua 2ª desistência neste bolão. Ao confirmar, você NÃO poderá mais retornar a este bolão (nem via PIX, nem usando créditos da carteira).'
        : '\n\nAviso: Caso você desista uma 2ª vez deste mesmo bolão no futuro, não poderá mais retornar a ele (nem via PIX, nem usando créditos da carteira).';

    const confirmed = window.confirm(
      `Deseja exercer o Direito ao Arrependimento para esta participação (${formatCurrency(amount)})?\n\nVocê sairá deste bolão e o valor pago será creditado imediatamente na sua Carteira, onde poderá reutilizar em outro bolão ou solicitar o saque via PIX.${warningText}`,
    );
    if (!confirmed) return;

    const reason = window.prompt(
      'Motivo da desistência (opcional):',
    );
    if (reason === null) return;

    setWithdrawingParticipationId(participationId);
    setError('');
    setJoinFeedback('');
    try {
      await api.post(`/participations/${participationId}/withdraw-regret`, {
        reason: reason.trim() || undefined,
      });
      setJoinFeedback(
        `Desistência registrada com sucesso! O valor de ${formatCurrency(amount)} foi creditado na sua Carteira (onde você pode usar em outro bolão ou solicitar o saque via PIX).`,
      );
      await loadPool();
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Não foi possível exercer o direito ao arrependimento.',
        ),
      );
    } finally {
      setWithdrawingParticipationId(null);
    }
  };

  const loadPool = useCallback(async () => {
    if (!id) return;
    try {
      const [poolRes, creditsRes] = await Promise.all([
        api.get<PoolDetail>(`/pools/${id}`),
        api
          .get<AvailablePrizeCredits>('/participations/my-prize-credits')
          .catch(() => ({ data: { totalAvailable: 0, sources: [] } })),
      ]);
      setPool(poolRes.data);
      setPrizeCredits(creditsRes.data);
      if (!creditsRes.data || creditsRes.data.totalAvailable <= 0) {
        setUsePrizeCredit(false);
      }
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível carregar o bolão.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadPool();
  }, [loadPool]);

  const handleParticipate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pool) return;
    setJoining(true);
    setJoinFeedback('');
    setError('');

    try {
      const willUseCredit =
        usePrizeCredit && (prizeCredits?.totalAvailable ?? 0) > 0;
      const formData = new FormData();
      formData.append(
        'quotas',
        String(pool.allowMultipleQuotas ? quotas : 1),
      );
      if (notes.trim()) formData.append('notes', notes.trim());
      formData.append('serviceFeeAcknowledged', String(feeAcknowledged));
      formData.append('usePrizeCredit', String(willUseCredit));

      const { data: created } = await api.post<{
        id: string;
        totalAmount: number;
        prizeCreditUsed?: number;
        pixAmountDue?: number;
      }>(`/pools/${pool.id}/participations`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const createdPixDue =
        created.pixAmountDue ??
        Math.max(
          0,
          Number(
            ((created.totalAmount ?? 0) - (created.prizeCreditUsed ?? 0)).toFixed(
              2,
            ),
          ),
        );

      setQuotas(1);
      setNotes('');
      setFeeAcknowledged(false);
      setUsePrizeCredit(false);
      setNewQuotasExpanded(false);

      if (createdPixDue > 0) {
        setExpandedPixIds((prev) => ({ ...prev, [created.id]: true }));
        setJoinFeedback(
          'Cota reservada com sucesso! Agora faça o PIX abaixo — mesmo que feche a página depois de pagar, sua participação já está registrada e aguardando a confirmação do organizador.',
        );
      } else {
        setJoinFeedback(
          'Participação registrada com uso de créditos de prêmio! O organizador foi informado e, assim que confirmar, seu nome aparecerá na lista oficial de participantes.',
        );
      }
      await loadPool();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao registrar sua participação.'),
      );
    } finally {
      setJoining(false);
    }
  };

  const handleAttachReceipt = async (
    participationId: string,
    file: File | null,
  ) => {
    if (!file) return;
    if (file.size > 500 * 1024) {
      setError('O comprovante excede o limite máximo de 500 KB.');
      return;
    }
    setUploadingReceiptId(participationId);
    setError('');
    setJoinFeedback('');
    try {
      const formData = new FormData();
      formData.append('receipt', file);
      await api.patch(`/participations/${participationId}/receipt`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setJoinFeedback(
        'Comprovante anexado com sucesso! O organizador já pode conferi-lo.',
      );
      await loadPool();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao anexar o comprovante.'));
    } finally {
      setUploadingReceiptId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70" />
        <div className="h-72 animate-pulse rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70" />
      </div>
    );
  }

  if (!pool) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900/60">
        <p className="text-rose-600 dark:text-rose-300">
          {error || 'Bolão não encontrado.'}
        </p>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar para os bolões
        </Link>
      </div>
    );
  }

  const statusMeta = EFFECTIVE_POOL_STATUS_META[pool.effectiveStatus];
  const unitQuotaPrice = pool.effectiveQuotaPrice ?? pool.quotaPrice;
  const showTransparentFee = Boolean(
    pool.hasServiceFee &&
      pool.showServiceFeeToParticipants &&
      (pool.serviceFee || 0) > 0,
  );
  const effectiveQuotas = pool.allowMultipleQuotas ? quotas : 1;
  const totalForSelectedQuotas = Number(
    (effectiveQuotas * unitQuotaPrice).toFixed(2),
  );
  const availablePrizeCredit = prizeCredits?.totalAvailable ?? 0;
  const appliedPrizeCredit =
    usePrizeCredit && availablePrizeCredit > 0
      ? Number(
          Math.min(availablePrizeCredit, totalForSelectedQuotas).toFixed(2),
        )
      : 0;
  const pixAmountRemaining = Math.max(
    0,
    Number((totalForSelectedQuotas - appliedPrizeCredit).toFixed(2)),
  );
  const remainingCreditAfterJoin = Math.max(
    0,
    Number((availablePrizeCredit - appliedPrizeCredit).toFixed(2)),
  );
  const hasActiveSingleQuotaParticipation =
    !pool.allowMultipleQuotas &&
    pool.myParticipations.some(
      (p) => p.paymentStatus === 'PENDING' || p.paymentStatus === 'CONFIRMED',
    );
  const hasExistingMultipleQuotasParticipation =
    pool.allowMultipleQuotas &&
    pool.myParticipations.some(
      (p) => p.paymentStatus === 'PENDING' || p.paymentStatus === 'CONFIRMED',
    );
  const isJoinFormVisible =
    !hasExistingMultipleQuotasParticipation || newQuotasExpanded;
  const sortedConfirmedParticipants = [...pool.confirmedParticipants].sort(
    (a, b) =>
      getUserDisplayName(a.user).localeCompare(
        getUserDisplayName(b.user),
        'pt-BR',
        { sensitivity: 'base' },
      ),
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={(pool.plannedDrawsCount ?? 1) > 1 ? '/series' : '/'}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>
            {(pool.plannedDrawsCount ?? 1) > 1
              ? 'Voltar para todas as séries'
              : 'Voltar para todos os bolões'}
          </span>
        </Link>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <span>{error}</span>
          {error.toLowerCase().includes('assinatura') && (
            <Link
              to="/planos"
              className="inline-flex shrink-0 items-center rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-500 dark:bg-indigo-500 dark:text-slate-950"
            >
              Ver Planos →
            </Link>
          )}
        </div>
      )}

      {/* Cabeçalho do Bolão */}
      <section className="rounded-3xl border border-brand-200/80 bg-gradient-to-br from-white via-white to-brand-50/70 p-6 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-brand-950/40 dark:shadow-none sm:p-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-lg bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            {pool.lotteryType} •{' '}
            {(() => {
              const draws = pool.draws || [];
              if (draws.length === 0) return pool.drawReference;
              const cur =
                draws.find((d) => d.id === selectedDrawId) ||
                draws.find((d) => d.status !== 'FINISHED') ||
                draws[draws.length - 1];
              return `#${cur.sequence} • ${cur.drawReference}`;
            })()}
          </span>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {pool.allowMultipleQuotas ? 'Múltiplas cotas' : 'Cota única'}
          </span>
          <span
            className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${statusMeta.className}`}
          >
            {statusMeta.label}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Calendar className="h-3.5 w-3.5" />
            {(() => {
              const draws = pool.draws || [];
              if (draws.length === 0) {
                return `Sorteio em ${formatDateTime(pool.drawAt)}`;
              }
              const cur =
                draws.find((d) => d.id === selectedDrawId) ||
                draws.find((d) => d.status !== 'FINISHED') ||
                draws[draws.length - 1];
              return cur.drawAt
                ? `Sorteio #${cur.sequence} em ${formatDateTime(cur.drawAt)}`
                : `Sorteio #${cur.sequence}: data a definir`;
            })()}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5" />
            Ingresso até {formatDateTime(pool.joinDeadlineAt)} • Confirmação PIX
            até {formatDateTime(pool.paymentConfirmationDeadlineAt)}
          </span>
        </div>

        <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
          {pool.name}
        </h1>
        {pool.createdBy && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Organizador:{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {getUserDisplayName(pool.createdBy)}
            </span>
          </p>
        )}

        {pool.description && (
          <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-300">
            {pool.description}
          </p>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div
            className={`min-w-0 rounded-2xl border p-4 ${
              pool.prizeAmount >= 1_000_000_000
                ? 'border-amber-400/90 bg-gradient-to-br from-amber-100 via-amber-50/70 to-orange-50/50 ring-1 ring-amber-400/30 shadow-sm shadow-amber-500/15 dark:border-gold-400/60 dark:from-gold-500/20 dark:via-amber-500/15 dark:to-slate-950/80'
                : pool.prizeAmount >= 100_000_000
                  ? 'border-amber-300/90 bg-gradient-to-br from-amber-50/90 via-amber-50/40 to-white dark:border-gold-500/35 dark:from-gold-500/15 dark:via-slate-950/70 dark:to-slate-950/70'
                  : 'border-slate-200 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-950/70'
            }`}
          >
            {(pool.plannedDrawsCount ?? 1) > 1 ? (
              (() => {
                const totalDraws =
                  pool.draws?.length || pool.plannedDrawsCount || 1;
                const nextPending = pool.draws?.find(
                  (d) => d.status !== 'FINISHED',
                );
                const currentStep =
                  pool.effectiveStatus === 'FINISHED'
                    ? totalDraws
                    : (nextPending?.sequence ??
                      Math.min(totalDraws, (pool.completedDrawsCount ?? 0) + 1));
                return (
                  <>
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-indigo-700 dark:text-indigo-300">
                      <Sparkles className="h-4 w-4 shrink-0" />
                      Série de Bolões (Pool)
                    </p>
                    <p className="mt-1.5 font-display text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
                      Concurso {currentStep} de {totalDraws}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {pool.completedDrawsCount ?? 0} encerrado(s) • 1 pagamento
                      único
                    </p>
                  </>
                );
              })()
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-amber-700 dark:text-gold-300">
                    <Trophy className="h-4 w-4 shrink-0 text-amber-500 dark:text-gold-400" />
                    Prêmio Estimado
                  </p>
                  {pool.prizeAmount >= 1_000_000_000 && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white shadow-sm">
                      <Sparkles className="h-2.5 w-2.5" />
                      Bilionário
                    </span>
                  )}
                  {pool.prizeAmount >= 100_000_000 &&
                    pool.prizeAmount < 1_000_000_000 && (
                      <span className="inline-flex items-center rounded-full bg-amber-200/90 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-amber-900 dark:bg-gold-500/25 dark:text-gold-200">
                        Super Prêmio
                      </span>
                    )}
                </div>
                <p
                  title={formatCurrency(pool.prizeAmount)}
                  className={`mt-1.5 whitespace-nowrap font-display leading-tight ${
                    pool.prizeAmount >= 1_000_000_000
                      ? 'bg-gradient-to-r from-amber-600 via-orange-500 to-rose-500 bg-clip-text text-3xl font-black tracking-tight text-transparent drop-shadow-sm dark:from-gold-200 dark:via-amber-300 dark:to-orange-400 sm:text-4xl'
                      : pool.prizeAmount >= 100_000_000
                        ? 'bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 bg-clip-text text-2xl font-black tracking-tight text-transparent dark:from-gold-300 dark:via-amber-300 dark:to-amber-400 sm:text-3xl'
                        : 'text-xl font-extrabold text-amber-600 dark:text-gold-300 sm:text-2xl'
                  }`}
                >
                  {formatCompactCurrency(pool.prizeAmount)}
                </p>
              </>
            )}
          </div>
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-800 dark:bg-slate-950/70">
            <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
              Valor da Cota
            </p>
            <p className="mt-1.5 font-display text-xl font-extrabold text-slate-900 dark:text-white">
              {formatCurrency(unitQuotaPrice)}
            </p>
            {showTransparentFee && (
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Cota do Jogo {formatCurrency(pool.quotaPrice)} + Rateio de
                Custos {formatCurrency(pool.serviceFee || 0)}
                <CostSharingTooltip align="center" />
              </p>
            )}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-800 dark:bg-slate-950/70">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
              <Users className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              Confirmados
            </p>
            <p className="mt-1.5 font-display text-xl font-extrabold text-brand-700 dark:text-brand-300">
              {pool.stats.confirmedParticipantsCount} amigo(s) •{' '}
              {pool.stats.confirmedQuotas} cota(s)
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-800 dark:bg-slate-950/70">
            <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
              Arrecadado (Confirmado)
            </p>
            <p className="mt-1.5 font-display text-xl font-extrabold text-slate-900 dark:text-white">
              {formatCurrency(
                pool.stats.totalQuotasAmount ?? pool.stats.totalRaised,
              )}
            </p>
          </div>
        </div>
      </section>

      {pool.wonPrizeAmount && pool.wonPrizeAmount > 0 && (
        <section className="space-y-4 rounded-2xl border border-amber-300 bg-gradient-to-br from-amber-50 via-white to-brand-50/70 p-6 shadow-sm dark:border-gold-500/40 dark:from-gold-500/10 dark:via-slate-900/90 dark:to-brand-500/10 dark:shadow-none">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 shadow-md shadow-amber-500/25">
                <Trophy className="h-6 w-6" />
              </div>
              <div>
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-800 dark:bg-gold-500/20 dark:text-gold-300">
                  Bolão Premiado!
                </span>
                <h2 className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  Prêmio Recebido: {formatCurrency(pool.wonPrizeAmount)}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  Rateio proporcional entre{' '}
                  <strong>{pool.stats.confirmedQuotas}</strong>{' '}
                  {pool.stats.confirmedQuotas === 1
                    ? 'cota confirmada'
                    : 'cotas confirmadas'}
                  {pool.prizePerQuota ? (
                    <>
                      {' '}
                      •{' '}
                      <strong className="text-brand-700 dark:text-brand-300">
                        {formatCurrency(pool.prizePerQuota)} por cota
                      </strong>
                    </>
                  ) : null}
                  .
                </p>
              </div>
            </div>

            {pool.myPrizeShare && pool.myPrizeShare > 0 && (
              <div className="rounded-2xl border border-brand-300 bg-brand-50 px-5 py-3 text-right dark:border-brand-500/40 dark:bg-brand-500/15">
                <p className="text-[11px] font-bold uppercase tracking-wide text-brand-800 dark:text-brand-300">
                  Seu Prêmio a Receber ({pool.myConfirmedQuotas}{' '}
                  {pool.myConfirmedQuotas === 1 ? 'cota' : 'cotas'})
                </p>
                <p className="mt-0.5 font-display text-2xl font-extrabold text-brand-700 dark:text-brand-300">
                  {formatCurrency(pool.myPrizeShare)}
                </p>
                {pool.myPrizeCreditUsed !== undefined &&
                  pool.myPrizeCreditUsed > 0 && (
                    <p className="mt-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                      Usado em créditos:{' '}
                      {formatCurrency(pool.myPrizeCreditUsed)}
                      {pool.myRemainingPrizeShare !== undefined &&
                        pool.myRemainingPrizeShare !== null && (
                          <>
                            {' '}
                            • Restante:{' '}
                            {formatCurrency(pool.myRemainingPrizeShare)}
                          </>
                        )}
                    </p>
                  )}
                <p className="mt-1 text-[11px] font-semibold">
                  {pool.myPrizePaid ? (
                    <span className="text-brand-700 dark:text-brand-300">
                      ✓ Transferido
                      {pool.myPrizePaidAt
                        ? ` em ${formatDateTime(pool.myPrizePaidAt)}`
                        : ''}
                    </span>
                  ) : pool.myRemainingPrizeShare === 0 &&
                    (pool.myPrizeCreditUsed ?? 0) > 0 ? (
                    <span className="text-sky-700 dark:text-sky-300">
                      ✓ Utilizado 100% em créditos de novos bolões
                    </span>
                  ) : (
                    <span className="text-amber-700 dark:text-gold-300">
                      Aguardando transferência do organizador (ou uso como
                      crédito)
                    </span>
                  )}
                </p>
              </div>
            )}
          </div>

          {pool.myPrizeShare &&
            pool.myPrizeShare > 0 &&
            !pool.myPrizePaid &&
            !user?.pixKey && (
              <div className="rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-900 dark:border-gold-500/35 dark:bg-gold-500/10 dark:text-amber-200">
                Você ainda não cadastrou sua <strong>Chave PIX</strong>.{' '}
                <Link
                  to="/perfil"
                  className="font-bold underline hover:text-amber-700 dark:hover:text-gold-200"
                >
                  Cadastre em Meu Perfil
                </Link>{' '}
                para facilitar a transferência do seu prêmio pelo organizador.
              </div>
            )}

          {pool.prizeDistribution && pool.prizeDistribution.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-amber-200/80 bg-white/95 dark:border-slate-800 dark:bg-slate-950/70">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Cotista</th>
                    <th className="px-4 py-2.5 text-center">Cotas</th>
                    <th className="px-4 py-2.5 text-center">Participação</th>
                    <th className="px-4 py-2.5 text-right">
                      Valor de Direito
                    </th>
                    <th className="px-4 py-2.5 text-right">Repasse</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {pool.prizeDistribution.map((item) => (
                    <tr key={item.userId}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">
                        {item.displayName}
                      </td>
                      <td className="px-4 py-2.5 text-center text-slate-600 dark:text-slate-300">
                        {item.quotas}
                      </td>
                      <td className="px-4 py-2.5 text-center text-slate-500 dark:text-slate-400">
                        {item.percentage.toFixed(2)}%
                      </td>
                      <td className="px-4 py-2.5 text-right font-display text-sm font-extrabold text-brand-700 dark:text-brand-300">
                        {formatCurrency(item.prizeShare)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {item.prizePaid ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Pago
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-gold-500/30 dark:bg-gold-500/10 dark:text-gold-300">
                            Pendente
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {pool.closingNotes?.trim() && (
        <section className="rounded-2xl border border-sky-200 bg-sky-50/80 p-5 shadow-sm dark:border-sky-500/30 dark:bg-sky-500/10 dark:shadow-none">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
              <MessageSquareText className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-sm font-bold uppercase tracking-wide text-sky-900 dark:text-sky-200">
                Recado do Organizador
              </h2>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-sky-950 dark:text-sky-100">
                {pool.closingNotes.trim()}
              </p>
            </div>
          </div>
        </section>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Coluna Esquerda: Lista Oficial de Participantes */}
        <div className="space-y-8 lg:col-span-7">
          {/* Lista Oficial de Participantes (apenas CONFIRMED) */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Participantes Confirmados
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Apenas participantes com pagamento PIX confirmado pelo
                  organizador aparecem nesta lista.
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                {pool.stats.confirmedQuotas} cota(s)
              </span>
            </div>

            {sortedConfirmedParticipants.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                Nenhum pagamento confirmado ainda. Seja o primeiro a garantir
                sua cota!
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {sortedConfirmedParticipants.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {getUserDisplayName(p.user)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Confirmado em{' '}
                          {p.confirmedAt ? formatDateTime(p.confirmedAt) : '—'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-block rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 dark:bg-slate-800 dark:text-brand-300">
                        {p.quotas} {p.quotas === 1 ? 'cota' : 'cotas'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Coluna Direita: Números Escolhidos (após fechar) + Participar com PIX + Minhas Participações */}
        <div className="space-y-6 lg:col-span-5">
          {(pool.status === 'CLOSED' || pool.status === 'FINISHED') && (
            <section className="rounded-2xl border border-brand-200 bg-white p-6 shadow-sm dark:border-brand-500/30 dark:bg-slate-900/80 dark:shadow-none">
              <button
                type="button"
                onClick={() => setGamesExpanded((prev) => !prev)}
                aria-expanded={gamesExpanded}
                className={`flex w-full flex-wrap items-center justify-between gap-2 text-left ${gamesExpanded ? 'mb-4' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      Números Escolhidos
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Jogos oficiais divulgados no fechamento do bolão.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                    {pool.games.length}{' '}
                    {pool.games.length === 1 ? 'jogo' : 'jogos'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {gamesExpanded ? (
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
                </div>
              </button>

              {gamesExpanded && (
                <div className="space-y-3">
                  {!(pool.draws && pool.draws.length > 0) &&
                    pool.drawnNumbersList &&
                    pool.drawnNumbersList.length > 0 && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-gold-500/30 dark:bg-gold-500/10">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-gold-300">
                          <Trophy className="h-3.5 w-3.5" />
                          Dezenas Sorteadas
                        </span>
                        <span className="rounded-full bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-gold-500/20 dark:text-gold-200">
                          Máx.: {pool.bestHitsCount ?? 0}{' '}
                          {(pool.bestHitsCount ?? 0) === 1
                            ? 'acerto'
                            : 'acertos'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {pool.drawnNumbersList.map((num, idx) => (
                          <span
                            key={`drawn-${idx}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-600 font-display text-xs font-extrabold text-slate-950 shadow-sm ring-1 ring-amber-300/70"
                          >
                            {num}
                          </span>
                        ))}
                      </div>
                      {pool.resultNotes && (
                        <p className="mt-2 text-xs text-amber-900 dark:text-gold-200">
                          <strong>Obs.:</strong> {pool.resultNotes}
                        </p>
                      )}
                    </div>
                  )}

                  {pool.draws && pool.draws.length > 0 && (() => {
                    const activeDraw =
                      pool.draws.find((d) => d.id === selectedDrawId) ||
                      pool.draws.find((d) => d.status !== 'FINISHED') ||
                      pool.draws[0];
                    return (
                      <div className="space-y-3 rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3.5 dark:border-indigo-500/25 dark:bg-indigo-500/5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wide text-indigo-800 dark:text-indigo-300">
                            Série Multi-Concurso ({pool.completedDrawsCount ?? 0}
                            /{pool.draws.length} concluídos)
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {pool.draws.map((d) => {
                            const isSelected = activeDraw?.id === d.id;
                            return (
                              <button
                                key={d.id}
                                type="button"
                                onClick={() => setSelectedDrawId(d.id)}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                                  isSelected
                                    ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-500 dark:text-slate-950'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                                }`}
                              >
                                <span>
                                  #{d.sequence} • {d.drawReference}
                                </span>
                                {d.status === 'FINISHED' && (
                                  <CheckCircle2 className="h-3 w-3" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                        {activeDraw && (
                          <div className="space-y-2 rounded-lg border border-slate-200/80 bg-white/90 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/70">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-slate-900 dark:text-white">
                                Concurso #{activeDraw.sequence} —{' '}
                                {activeDraw.drawReference}
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {activeDraw.drawAt
                                  ? formatDateTime(activeDraw.drawAt)
                                  : 'Data a definir'}
                              </span>
                            </div>
                            {activeDraw.drawnNumbersList.length > 0 && (
                              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-gold-500/30 dark:bg-gold-500/10">
                                <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-gold-300">
                                    <Trophy className="h-3.5 w-3.5" />
                                    Dezenas Sorteadas (#{activeDraw.sequence})
                                  </span>
                                  <span className="rounded-full bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-gold-500/20 dark:text-gold-200">
                                    Máx.: {activeDraw.bestHitsCount ?? 0}{' '}
                                    {(activeDraw.bestHitsCount ?? 0) === 1
                                      ? 'acerto'
                                      : 'acertos'}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {activeDraw.drawnNumbersList.map((n) => (
                                    <span
                                      key={`${activeDraw.id}-${n}`}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-600 font-display text-xs font-extrabold text-slate-950 shadow-sm ring-1 ring-amber-300/70"
                                    >
                                      {n}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                            {activeDraw.wonPrizeAmount > 0 && (
                              <p className="text-[11px] font-bold text-brand-700 dark:text-brand-300">
                                Prêmio neste concurso:{' '}
                                {formatCurrency(activeDraw.wonPrizeAmount)} (
                                {activeDraw.prizeDestination === 'REINVEST'
                                  ? 'Reinvestido no caixa da série'
                                  : 'Liberado para carteira / rateio'}
                                )
                              </p>
                            )}
                            {activeDraw.resultNotes && (
                              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                                <strong>Obs.:</strong> {activeDraw.resultNotes}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {pool.games.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                      Os números escolhidos ainda não foram registrados pelo
                      organizador.
                    </p>
                  ) : (
                    (() => {
                      const activeDrawForGames =
                        pool.draws && pool.draws.length > 0
                          ? pool.draws.find((d) => d.id === selectedDrawId) ||
                            pool.draws.find((d) => d.status !== 'FINISHED') ||
                            pool.draws[0]
                          : null;
                      const displayedGames = activeDrawForGames
                        ? pool.games.filter(
                            (g) => g.drawId === activeDrawForGames.id,
                          )
                        : pool.games;
                      if (displayedGames.length === 0) {
                        return (
                          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                            Nenhum jogo cadastrado para este concurso ainda.
                          </p>
                        );
                      }
                      return (
                        <>
                          {displayedGames.map((game) => {
                      const hasResult = activeDrawForGames
                        ? activeDrawForGames.drawnNumbersList.length > 0
                        : Boolean(
                            pool.drawnNumbersList &&
                              pool.drawnNumbersList.length > 0,
                          );
                      const balls =
                        game.numbersList && game.numbersList.length > 0
                          ? game.numbersList
                          : game.numbers.split(/[\s,;|-]+/).filter(Boolean);
                      const matchedSet = new Set(game.matchedNumbers || []);
                      const hits = game.hitsCount ?? 0;

                      return (
                        <div
                          key={game.id}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/70"
                        >
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                                {game.label}
                              </span>
                              <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                {balls.length} dezenas
                              </span>
                              {game.gameCost !== null &&
                                game.gameCost !== undefined && (
                                  <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-gold-500/15 dark:text-gold-300">
                                    {formatCurrency(game.gameCost)}
                                  </span>
                                )}
                            </div>
                            {hasResult && (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  hits > 0
                                    ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-300'
                                    : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                }`}
                              >
                                {hits} {hits === 1 ? 'acerto' : 'acertos'}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {balls.map((num, i) => {
                              const isHit = hasResult && matchedSet.has(num);
                              return (
                                <span
                                  key={`${game.id}-${i}`}
                                  className={
                                    !hasResult
                                      ? 'inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 font-display text-xs font-extrabold text-white shadow-sm dark:from-brand-400 dark:to-brand-600 dark:text-slate-950'
                                      : isHit
                                        ? 'inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 font-display text-xs font-extrabold text-white shadow-md shadow-brand-500/40 ring-2 ring-amber-400 dark:from-brand-400 dark:to-brand-600 dark:text-slate-950'
                                        : 'inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-slate-200/70 font-display text-xs font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500'
                                  }
                                >
                                  {num}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                          {(() => {
                            const drawCost = displayedGames.reduce(
                              (sum, g) => sum + (g.gameCost ?? 0),
                              0,
                            );
                            const hasCostInfo = displayedGames.some(
                              (g) => g.gameCost !== null && g.gameCost !== undefined,
                            );
                            if (!hasCostInfo) return null;
                            const isSeries = Boolean(activeDrawForGames);
                            const totalRaisedForGames =
                              (pool.stats.totalQuotasAmount ??
                                pool.stats.totalRaised) +
                              (pool.reinvestedPrizeTotal ?? 0);
                            const totalSeriesSpent = pool.totalGamesCost ?? drawCost;
                            const remainingSeriesBox = Number(
                              (totalRaisedForGames - totalSeriesSpent).toFixed(2),
                            );
                            return (
                              <div className="mt-3 rounded-xl border border-slate-200/90 bg-slate-50/90 p-3.5 dark:border-slate-800 dark:bg-slate-950/70">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                                    {isSeries
                                      ? `Resumo do Concurso #${activeDrawForGames!.sequence} (${displayedGames.length} ${displayedGames.length === 1 ? 'jogo' : 'jogos'})`
                                      : `Resumo dos Jogos (${displayedGames.length} ${displayedGames.length === 1 ? 'jogo' : 'jogos'})`}
                                  </span>
                                  <span className="font-display text-sm font-extrabold text-amber-700 dark:text-gold-300">
                                    Total gasto: {formatCurrency(drawCost)}
                                  </span>
                                </div>
                                {isSeries && (
                                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                                    <span>
                                      Gasto acumulado na série:{' '}
                                      <strong className="text-slate-700 dark:text-slate-200">
                                        {formatCurrency(totalSeriesSpent)}
                                      </strong>
                                    </span>
                                    <span>
                                      Saldo restante no caixa:{' '}
                                      <strong
                                        className={
                                          remainingSeriesBox >= 0
                                            ? 'text-brand-700 dark:text-brand-300'
                                            : 'text-rose-600 dark:text-rose-400'
                                        }
                                      >
                                        {formatCurrency(remainingSeriesBox)}
                                      </strong>
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </>
                      );
                    })()
                  )}
                </div>
              )}
            </section>
          )}

          {/* Bilhetes Registrados (quando o organizador anexar bilhetes) */}
          {pool.tickets.length > 0 && (() => {
            const activeDrawForTickets =
              pool.draws && pool.draws.length > 0
                ? pool.draws.find((d) => d.id === selectedDrawId) ||
                  pool.draws.find((d) => d.status !== 'FINISHED') ||
                  pool.draws[0]
                : null;
            const displayedTickets = activeDrawForTickets
              ? pool.tickets.filter((t) => t.drawId === activeDrawForTickets.id)
              : pool.tickets;

            return (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
              <button
                type="button"
                onClick={() => setTicketsExpanded((prev) => !prev)}
                className={`flex w-full items-center justify-between gap-2 text-left ${
                  ticketsExpanded ? 'mb-4' : ''
                }`}
              >
                <div>
                  <h2 className="flex flex-wrap items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                    <FileImage className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                    <span>Bilhetes Registrados</span>
                    {activeDrawForTickets && (
                      <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                        #{activeDrawForTickets.sequence} •{' '}
                        {activeDrawForTickets.drawReference}
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Comprovantes oficiais das apostas anexados pelo organizador.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                    {displayedTickets.length}{' '}
                    {displayedTickets.length === 1 ? 'bilhete' : 'bilhetes'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {ticketsExpanded ? (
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
                </div>
              </button>

              {ticketsExpanded && (
                displayedTickets.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                    Nenhum bilhete anexado para este concurso ainda.
                  </p>
                ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {displayedTickets.map((ticket) => {
                    const isPdf = ticket.fileUrl
                      .toLowerCase()
                      .endsWith('.pdf');
                    return (
                      <div
                        key={ticket.id}
                        className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/70"
                      >
                        <button
                          type="button"
                          onClick={() => openAuthenticatedFile(ticket.fileUrl)}
                          className="group relative block h-36 w-full overflow-hidden bg-slate-200/70 dark:bg-slate-900"
                          title="Clique para abrir o bilhete em tela cheia"
                        >
                          {isPdf ? (
                            <div className="flex h-full flex-col items-center justify-center gap-1.5 text-slate-600 dark:text-slate-300">
                              <FileText className="h-9 w-9 text-rose-500" />
                              <span className="text-[11px] font-semibold">
                                Documento PDF
                              </span>
                            </div>
                          ) : (
                            <AuthenticatedImage
                              filePath={ticket.fileUrl}
                              alt={ticket.title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          )}
                        </button>
                        <div className="flex items-center justify-between gap-2 p-3">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                              {ticket.title}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              {formatDateTime(ticket.createdAt)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              openAuthenticatedFile(ticket.fileUrl)
                            }
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700 transition hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300 dark:hover:bg-brand-500/25"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Abrir
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                )
              )}
            </section>
            );
          })()}

          {/* Minhas Solicitações neste Bolão (sempre acima de novas cotas) */}
          {pool.myParticipations.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
              <h3 className="mb-3 font-display text-sm font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                Minhas cotas neste bolão
              </h3>
              {joinFeedback && (
                <div className="mb-3 rounded-xl border border-brand-200 bg-brand-50 p-3 text-xs text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
                  {joinFeedback}
                </div>
              )}
              <div className="space-y-2.5">
                {pool.myParticipations.map((p) => {
                  const meta = PAYMENT_STATUS_META[p.paymentStatus];
                  const feePart = showTransparentFee
                    ? Number((p.quotas * (pool.serviceFee || 0)).toFixed(2))
                    : 0;
                  const gamesPart = showTransparentFee
                    ? Math.max(0, Number((p.totalAmount - feePart).toFixed(2)))
                    : p.totalAmount;
                  const pixDue =
                    p.pixAmountDue ??
                    Math.max(
                      0,
                      Number(
                        (p.totalAmount - (p.prizeCreditUsed ?? 0)).toFixed(2),
                      ),
                    );
                  const showPendingPixTools =
                    p.paymentStatus === 'PENDING' && pixDue > 0;
                  const isPixOpen = Boolean(expandedPixIds[p.id]);
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/70"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <p className="text-sm font-bold text-slate-900 dark:text-white">
                            {p.quotas} {p.quotas === 1 ? 'cota' : 'cotas'} •{' '}
                            {formatCurrency(p.totalAmount)}
                          </p>
                          {showTransparentFee && (
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                              Cota do Jogo:{' '}
                              <strong className="text-brand-700 dark:text-brand-300">
                                {formatCurrency(gamesPart)}
                              </strong>{' '}
                              • Rateio de Custos:{' '}
                              <strong className="text-slate-800 dark:text-slate-100">
                                {formatCurrency(feePart)}
                              </strong>
                              <CostSharingTooltip align="right" />
                            </p>
                          )}
                          {p.prizeCreditUsed !== undefined &&
                            p.prizeCreditUsed > 0 && (
                              <p className="text-xs text-amber-800 dark:text-gold-300">
                                Crédito usado:{' '}
                                <strong>
                                  {formatCurrency(p.prizeCreditUsed)}
                                </strong>{' '}
                                •{' '}
                                {(p.pixAmountDue ??
                                  Math.max(
                                    0,
                                    p.totalAmount - p.prizeCreditUsed,
                                  )) > 0 ? (
                                  <>
                                    PIX restante:{' '}
                                    <strong>
                                      {formatCurrency(
                                        p.pixAmountDue ??
                                          Math.max(
                                            0,
                                            p.totalAmount - p.prizeCreditUsed,
                                          ),
                                      )}
                                    </strong>
                                  </>
                                ) : (
                                  <strong>100% coberto por créditos</strong>
                                )}
                              </p>
                            )}
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Enviado em {formatDateTime(p.createdAt)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </div>

                      {showPendingPixTools && (
                        <div className="mt-2.5 space-y-2.5 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedPixIds((prev) => ({
                                  ...prev,
                                  [p.id]: !prev[p.id],
                                }))
                              }
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-xs font-bold text-white shadow-sm transition hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              {isPixOpen
                                ? 'Ocultar QR Code PIX'
                                : `Ver QR Code / Pagar PIX (${formatCurrency(pixDue)})`}
                            </button>

                            <div className="flex flex-wrap items-center gap-2">
                              {p.receiptUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openAuthenticatedFile(p.receiptUrl!).catch(
                                      (err) =>
                                        setError(
                                          extractErrorMessage(
                                            err,
                                            'Não foi possível abrir o comprovante.',
                                          ),
                                        ),
                                    )
                                  }
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 text-[11px] font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  Comprovante anexado
                                </button>
                              )}
                              <label
                                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 ${
                                  uploadingReceiptId === p.id
                                    ? 'pointer-events-none opacity-60'
                                    : ''
                                }`}
                              >
                                <Upload className="h-3 w-3" />
                                <span>
                                  {uploadingReceiptId === p.id
                                    ? 'Enviando...'
                                    : p.receiptUrl
                                      ? 'Trocar comprovante'
                                      : 'Anexar comprovante (opcional)'}
                                </span>
                                <input
                                  type="file"
                                  accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,image/jpeg,image/png,image/webp,image/gif,application/pdf"
                                  disabled={uploadingReceiptId === p.id}
                                  onChange={(e) => {
                                    const file = e.target.files?.[0] || null;
                                    e.target.value = '';
                                    handleAttachReceipt(p.id, file);
                                  }}
                                  className="sr-only"
                                />
                              </label>
                            </div>
                          </div>

                          {isPixOpen && (
                            <div className="pt-1">
                              <PixQrCard
                                pixPayload={pool.pixPayload}
                                receiverName={pool.pixReceiverName}
                                amount={pixDue}
                                creditApplied={p.prizeCreditUsed ?? 0}
                                originalTotal={p.totalAmount}
                                breakdown={
                                  showTransparentFee
                                    ? {
                                        quotaAmount: gamesPart,
                                        costSharingAmount: feePart,
                                      }
                                    : undefined
                                }
                              />
                              <p className="mt-2 text-center text-[11px] text-slate-500 dark:text-slate-400">
                                Sua cota já está reservada! Após pagar o PIX no
                                seu banco, não precisa clicar em mais nada — é só
                                aguardar a confirmação do organizador (se quiser,
                                anexe o comprovante acima).
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {p.paymentStatus === 'REFUNDED' && (
                        <div className="mt-2.5 rounded-lg border border-sky-200 bg-sky-50/80 px-3 py-2 text-[11px] text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200">
                          Estornado por direito ao arrependimento
                          <RegretRightTooltip align="left" />
                          {p.refundedAt
                            ? ` em ${formatDateTime(p.refundedAt)}`
                            : ''}
                          . O valor foi devolvido como crédito na sua{' '}
                          <Link
                            to="/carteira"
                            className="font-bold underline hover:text-sky-700 dark:hover:text-sky-100"
                          >
                            Carteira
                          </Link>
                          .
                        </div>
                      )}

                      {p.canWithdrawByRegret && (
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
                          <span className="inline-flex items-center text-[11px] text-slate-500 dark:text-slate-400">
                            <span>
                              Direito ao arrependimento disponível
                              {p.regretDeadlineAt
                                ? ` até ${formatDateTime(p.regretDeadlineAt)}`
                                : ''}
                            </span>
                            <RegretRightTooltip align="left" />
                          </span>
                          <button
                            type="button"
                            disabled={withdrawingParticipationId === p.id}
                            onClick={() =>
                              handleWithdrawByRegret(p.id, p.totalAmount)
                            }
                            className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                          >
                            <RotateCcw className="h-3 w-3" />
                            {withdrawingParticipationId === p.id
                              ? 'Processando...'
                              : 'Desistir (Arrependimento)'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {!pool.isJoinOpen ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
              <Clock className="mx-auto mb-2 h-8 w-8 text-amber-500 dark:text-amber-400" />
              <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                Participações encerradas
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {pool.status !== 'OPEN'
                  ? `Este bolão está com status "${statusMeta.label}" e não aceita novas cotas.`
                  : `O prazo limite para ingressar neste bolão encerrou em ${formatDateTime(pool.joinDeadlineAt)}.`}
              </p>
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                Pagamentos pendentes devem ser confirmados até{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {formatDateTime(pool.paymentConfirmationDeadlineAt)}
                </span>{' '}
                (1h após o fechamento).
              </p>
            </section>
          ) : pool.isBlockedByRegretLimit ? (
            <section className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center shadow-sm dark:border-rose-500/30 dark:bg-rose-500/10 dark:shadow-none">
              <RotateCcw className="mx-auto mb-2 h-8 w-8 text-rose-600 dark:text-rose-400" />
              <p className="inline-flex items-center justify-center font-display text-base font-bold text-rose-900 dark:text-rose-200">
                Reingresso bloqueado neste bolão
                <RegretRightTooltip align="right" />
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-rose-800 dark:text-rose-200/90">
                Você já exerceu o <strong>direito ao arrependimento</strong> 2
                vezes neste bolão. Conforme a regra anti-abuso, não é mais
                possível retornar a este bolão (nem via PIX, nem usando créditos
                da carteira).
              </p>
              <p className="mt-2 text-[11px] text-rose-700/90 dark:text-rose-300/80">
                Seus créditos continuam disponíveis na sua{' '}
                <Link
                  to="/carteira"
                  className="font-bold underline hover:text-rose-900 dark:hover:text-white"
                >
                  Carteira
                </Link>{' '}
                para uso em outros bolões ou saque via PIX.
              </p>
            </section>
          ) : hasActiveSingleQuotaParticipation ? (
            <section className="rounded-2xl border border-brand-200 bg-white p-6 text-center shadow-sm dark:border-brand-500/25 dark:bg-slate-900/80 dark:shadow-none">
              <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-brand-600 dark:text-brand-400" />
              <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                Cota única já registrada
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Este bolão permite apenas 1 cota por participante e você já
                possui uma participação ativa ou em análise acima.
              </p>
            </section>
          ) : (
            <section className="rounded-2xl border border-brand-200 bg-white p-6 shadow-sm dark:border-brand-500/25 dark:bg-slate-900/80 dark:shadow-none">
              {hasExistingMultipleQuotasParticipation ? (
                <button
                  type="button"
                  onClick={() => setNewQuotasExpanded((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-3 text-left"
                >
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {newQuotasExpanded
                        ? 'Garantir minha cota'
                        : 'Novas cotas'}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {newQuotasExpanded
                        ? 'Clique para recolher o formulário de novas cotas'
                        : 'Você já possui cotas neste bolão. Clique aqui se desejar adquirir novas cotas.'}
                    </p>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-brand-200 bg-brand-50 text-brand-700 transition-colors hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300">
                    {newQuotasExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </span>
                </button>
              ) : (
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Garantir minha cota
                </h2>
              )}

              {isJoinFormVisible && (
                <>
                  {(pool.myRegretCount ?? 0) === 1 && (
                    <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-950 dark:border-gold-500/40 dark:bg-gold-500/10 dark:text-amber-100">
                      <strong>Atenção:</strong> você já utilizou o direito ao
                      arrependimento <strong>1 vez</strong> neste bolão
                      <RegretRightTooltip align="left" />. Caso solicite uma{' '}
                      <strong>2ª desistência</strong> neste mesmo bolão, não
                      poderá mais retornar a ele (nem via PIX, nem usando
                      créditos da carteira).
                    </div>
                  )}
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Ingresso aberto até{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {formatDateTime(pool.joinDeadlineAt)}
                    </span>
                    . O pagamento PIX precisa ser confirmado até{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {formatDateTime(pool.paymentConfirmationDeadlineAt)}
                    </span>{' '}
                    (1h após o fechamento), senão não participa do bolão.
                  </p>

              <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Quantidade de cotas
                </span>
                {pool.allowMultipleQuotas ? (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setQuotas((q) => Math.max(1, q - 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-6 text-center font-display text-lg font-extrabold text-slate-900 dark:text-white">
                      {quotas}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuotas((q) => Math.min(100, q + 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <span className="rounded-lg bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                    1 cota (Cota única)
                  </span>
                )}
              </div>

              {availablePrizeCredit > 0 && (
                <div className="mt-4 space-y-2.5 rounded-xl border border-amber-300 bg-gradient-to-br from-amber-50/95 via-white to-brand-50/70 p-3.5 text-xs dark:border-gold-500/40 dark:from-gold-500/10 dark:via-slate-950/70 dark:to-brand-500/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide text-amber-800 dark:text-gold-300">
                      <Wallet className="h-4 w-4" />
                      Créditos de Prêmios Disponíveis
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-brand-100 px-2.5 py-0.5 font-display text-xs font-extrabold text-brand-800 dark:bg-brand-500/20 dark:text-brand-300">
                        {formatCurrency(availablePrizeCredit)}
                      </span>
                      <Link
                        to="/carteira"
                        className="text-[11px] font-semibold text-amber-800 underline hover:text-amber-600 dark:text-gold-300 dark:hover:text-gold-200"
                      >
                        Ver carteira
                      </Link>
                    </div>
                  </div>

                  {prizeCredits && prizeCredits.sources.length > 0 && (
                    <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                      {prizeCredits.sources.map((src) => (
                        <div
                          key={src.sourcePoolId}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate">
                            🏆 {src.poolName} ({src.drawReference})
                          </span>
                          <span className="shrink-0 font-semibold text-slate-800 dark:text-slate-100">
                            {formatCurrency(src.availableAmount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-amber-300/80 bg-white/85 p-2.5 font-semibold text-slate-800 transition hover:border-brand-400 dark:border-gold-500/30 dark:bg-slate-950/70 dark:text-slate-100">
                    <input
                      type="checkbox"
                      checked={usePrizeCredit}
                      onChange={(e) => setUsePrizeCredit(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-amber-400 text-brand-600 focus:ring-brand-500"
                    />
                    <span>
                      Usar meus créditos de prêmio para abater o valor deste
                      bolão
                    </span>
                  </label>

                  {usePrizeCredit && (
                    <div className="space-y-1 rounded-lg border border-brand-200 bg-brand-50/70 px-3 py-2 text-xs text-slate-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-slate-200">
                      <div className="flex items-center justify-between">
                        <span>Total das cotas:</span>
                        <span className="font-semibold">
                          {formatCurrency(totalForSelectedQuotas)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-brand-700 dark:text-brand-300">
                        <span>Créditos aplicados:</span>
                        <span className="font-bold">
                          − {formatCurrency(appliedPrizeCredit)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-brand-200/80 pt-1 text-sm font-extrabold text-slate-900 dark:border-brand-500/30 dark:text-white">
                        <span>Falta pagar via PIX:</span>
                        <span className="text-brand-700 dark:text-brand-300">
                          {formatCurrency(pixAmountRemaining)}
                        </span>
                      </div>
                      {remainingCreditAfterJoin > 0 && (
                        <p className="pt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                          Saldo restante de créditos após este bolão:{' '}
                          <strong>
                            {formatCurrency(remainingCreditAfterJoin)}
                          </strong>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {showTransparentFee && (
                <div className="mt-4 space-y-2.5 rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-amber-950 dark:border-gold-500/40 dark:bg-gold-500/10 dark:text-amber-100">
                  <p className="inline-flex items-center font-bold uppercase tracking-wide text-amber-800 dark:text-gold-300">
                    Rateio de Custos Operacionais
                    <CostSharingTooltip align="left" />
                  </p>
                  <p className="leading-relaxed">
                    Além do valor destinado integralmente às apostas oficiais,
                    este bolão inclui um{' '}
                    <strong>
                      rateio de custos de {formatCurrency(pool.serviceFee || 0)}{' '}
                      por cota
                    </strong>{' '}
                    (sem fins lucrativos), destinado exclusivamente a cobrir
                    despesas operacionais como hospedagem do servidor, domínio,
                    deslocamento até a casa lotérica, comunicação e eventuais
                    taxas bancárias.
                  </p>
                  <div className="rounded-lg border border-amber-300/70 bg-white/75 px-3 py-2 text-xs text-slate-800 dark:border-gold-500/25 dark:bg-slate-950/60 dark:text-slate-200">
                    <strong>Composição por cota:</strong> Cota do Jogo:{' '}
                    <strong>{formatCurrency(pool.quotaPrice)}</strong> + Rateio
                    de Custos:{' '}
                    <strong>{formatCurrency(pool.serviceFee || 0)}</strong> ={' '}
                    <strong>{formatCurrency(unitQuotaPrice)}</strong>
                    {effectiveQuotas > 1 && (
                      <>
                        {' '}
                        • Para {effectiveQuotas} cotas:{' '}
                        <strong>
                          {formatCurrency(totalForSelectedQuotas)}
                        </strong>
                      </>
                    )}
                    .
                  </div>
                  <p className="text-[11px] opacity-90">
                    O valor exibido em <em>Arrecadado</em> considera apenas o
                    valor das cotas destinadas aos jogos.
                  </p>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-amber-300/80 bg-white/80 p-2.5 font-semibold text-slate-800 dark:border-gold-500/30 dark:bg-slate-950/60 dark:text-slate-100">
                    <input
                      type="checkbox"
                      checked={feeAcknowledged}
                      onChange={(e) => setFeeAcknowledged(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-amber-400 text-brand-600 focus:ring-brand-500"
                    />
                    <span>
                      Estou ciente do rateio de custos operacionais de{' '}
                      {formatCurrency(pool.serviceFee || 0)} por cota incluído
                      no pagamento PIX e desejo continuar.
                    </span>
                  </label>
                </div>
              )}

              <div className="mt-4">
                {showTransparentFee && !feeAcknowledged ? (
                  <div className="rounded-xl border border-dashed border-amber-300 bg-slate-50 px-4 py-5 text-center text-xs text-slate-600 dark:border-gold-500/30 dark:bg-slate-950/60 dark:text-slate-400">
                    Confirme acima que está ciente do rateio de custos
                    operacionais para reservar sua cota e gerar o PIX.
                  </div>
                ) : appliedPrizeCredit > 0 && pixAmountRemaining === 0 ? (
                  <div className="rounded-2xl border border-brand-300 bg-brand-50/80 p-5 text-center dark:border-brand-500/35 dark:bg-brand-500/10">
                    <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-brand-600 dark:text-brand-400" />
                    <p className="font-display text-sm font-extrabold text-brand-900 dark:text-brand-200">
                      100% coberto pelos seus créditos de prêmio!
                    </p>
                    <p className="mt-1 text-xs text-brand-800/90 dark:text-brand-300">
                      Não é necessário realizar pagamento via PIX. Basta
                      confirmar abaixo para que o organizador valide o uso dos
                      seus créditos ({formatCurrency(appliedPrizeCredit)}).
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4 dark:border-brand-500/30 dark:bg-brand-500/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-brand-800 dark:text-brand-300">
                        <QrCode className="h-4 w-4" />
                        Valor a pagar via PIX
                      </span>
                      <span className="font-display text-xl font-extrabold text-brand-700 dark:text-brand-300">
                        {formatCurrency(pixAmountRemaining)}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      Ao clicar no botão abaixo, sua cota é{' '}
                      <strong>reservada imediatamente</strong> e o QR Code +
                      código PIX Copia e Cola são exibidos na hora. Assim você
                      não corre o risco de pagar e esquecer de registrar sua
                      participação!
                    </p>
                  </div>
                )}
              </div>

              {joinFeedback && pool.myParticipations.length === 0 && (
                <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-3.5 text-xs text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
                  {joinFeedback}
                </div>
              )}

              <form onSubmit={handleParticipate} className="mt-4 space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Observação para o organizador (opcional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ex: Vou pagar pela conta da Maria"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={joining || (showTransparentFee && !feeAcknowledged)}
                  className="w-full rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 py-3 text-sm font-bold text-white shadow-lg shadow-brand-600/20 transition hover:brightness-105 disabled:opacity-60 dark:from-brand-500 dark:to-brand-400 dark:text-slate-950 dark:shadow-brand-500/20"
                >
                  {joining
                    ? 'Reservando cota...'
                    : appliedPrizeCredit > 0 && pixAmountRemaining === 0
                      ? `Confirmar participação com créditos (${formatCurrency(appliedPrizeCredit)})`
                      : appliedPrizeCredit > 0
                        ? `Reservar e gerar PIX (${formatCurrency(appliedPrizeCredit)} crédito + ${formatCurrency(pixAmountRemaining)} PIX)`
                        : `Participar e gerar PIX (${formatCurrency(totalForSelectedQuotas)})`}
                </button>
              </form>
                </>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
