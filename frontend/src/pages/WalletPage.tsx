import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  Clock,
  RefreshCw,
  RotateCcw,
  Send,
  Ticket,
  Trophy,
  Wallet,
  XCircle,
} from 'lucide-react';
import { RegretRightTooltip } from '../components/RegretRightTooltip';
import { api, extractErrorMessage } from '../services/api';
import {
  MyWalletResponse,
  WalletStatementEntry,
  WithdrawalStatus,
} from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

const WITHDRAWAL_STATUS_META: Record<
  WithdrawalStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: 'Aguardando PIX',
    className:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-gold-500/35 dark:bg-gold-500/15 dark:text-gold-300',
  },
  PAID: {
    label: 'Transferido',
    className:
      'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/35 dark:bg-brand-500/15 dark:text-brand-300',
  },
  CANCELLED: {
    label: 'Cancelado',
    className:
      'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
  },
};

export function WalletPage() {
  const [wallet, setWallet] = useState<MyWalletResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [selectedSourcePoolId, setSelectedSourcePoolId] = useState<string>('');
  const [pixKeyInput, setPixKeyInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadWallet = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get<MyWalletResponse>('/wallet/me');
      setWallet(data);
      setPixKeyInput((prev) => prev || data.pixKey || '');
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao carregar sua carteira.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  const openWithdrawForm = (sourcePoolId = '') => {
    setSelectedSourcePoolId(sourcePoolId);
    setWithdrawOpen(true);
    setFeedback('');
    setError('');
    if (wallet?.pixKey) {
      setPixKeyInput(wallet.pixKey);
    }
  };

  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pixKeyInput.trim()) {
      setError('Informe sua chave PIX para solicitar o saque.');
      return;
    }
    setSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const { data } = await api.post<{ totalRequested: number }>(
        '/wallet/withdrawals',
        {
          ...(selectedSourcePoolId ? { sourcePoolId: selectedSourcePoolId } : {}),
          pixKey: pixKeyInput.trim(),
          notes: notesInput.trim() || undefined,
        },
      );
      setWithdrawOpen(false);
      setSelectedSourcePoolId('');
      setNotesInput('');
      setFeedback(
        `Solicitação de saque de ${formatCurrency(data.totalRequested)} enviada! O organizador já foi avisado para realizar o PIX.`,
      );
      await loadWallet();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Não foi possível solicitar o saque via PIX.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelWithdrawal = async (id: string) => {
    if (
      !window.confirm(
        'Deseja cancelar esta solicitação de saque? O valor voltará imediatamente para seu saldo disponível.',
      )
    ) {
      return;
    }
    setCancellingId(id);
    setError('');
    setFeedback('');
    try {
      await api.patch(`/wallet/withdrawals/${id}/cancel`);
      setFeedback(
        'Solicitação de saque cancelada! O saldo já está disponível novamente na sua carteira.',
      );
      await loadWallet();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Não foi possível cancelar a solicitação.'),
      );
    } finally {
      setCancellingId(null);
    }
  };

  const renderStatementIcon = (entry: WalletStatementEntry) => {
    switch (entry.type) {
      case 'PRIZE_EARNED':
        return (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-gold-500/20 dark:text-gold-300">
            <Trophy className="h-4 w-4" />
          </div>
        );
      case 'REFUND_CREDIT':
        return (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">
            <RotateCcw className="h-4 w-4" />
          </div>
        );
      case 'CREDIT_USED':
        return (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
            <Ticket className="h-4 w-4" />
          </div>
        );
      case 'CREDIT_REFUNDED':
        return (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <RotateCcw className="h-4 w-4" />
          </div>
        );
      case 'WITHDRAWAL_REQUESTED':
        return (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
            <Clock className="h-4 w-4" />
          </div>
        );
      case 'PRIZE_PAID':
        return (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">
            <Banknote className="h-4 w-4" />
          </div>
        );
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70" />
        <div className="h-64 animate-pulse rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70" />
      </div>
    );
  }

  const summary = wallet?.summary ?? {
    totalAvailable: 0,
    totalEarned: 0,
    totalUsedInCredits: 0,
    totalPendingWithdrawal: 0,
    totalWithdrawn: 0,
  };

  const selectedSource = selectedSourcePoolId
    ? wallet?.availableSources.find(
        (s) => s.sourcePoolId === selectedSourcePoolId,
      )
    : null;
  const withdrawPreviewAmount = selectedSource
    ? selectedSource.availableAmount
    : summary.totalAvailable;

  return (
    <div className="space-y-6">
      {/* Hero da Carteira */}
      <section className="relative overflow-hidden rounded-3xl border border-brand-200 bg-gradient-to-br from-white via-brand-50/60 to-amber-50/70 p-6 shadow-sm dark:border-brand-500/25 dark:from-slate-900 dark:via-slate-900 dark:to-brand-950/60 dark:shadow-none sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-brand-400/20 blur-3xl dark:bg-brand-500/15" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-brand-300/70 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300">
              <Wallet className="h-3.5 w-3.5" />
              <span>Carteira de Prêmios</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Saldo disponível:{' '}
              <span className="text-brand-700 dark:text-brand-400">
                {formatCurrency(summary.totalAvailable)}
              </span>
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-slate-600 dark:text-slate-400">
              Use seus créditos de prêmios para abater cotas em novos bolões ou
              solicite o saque via PIX diretamente ao organizador.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
            >
              <Ticket className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              Usar em Bolões
            </Link>
            <button
              type="button"
              disabled={summary.totalAvailable <= 0}
              onClick={() => openWithdrawForm('')}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
            >
              <Send className="h-4 w-4" />
              Solicitar Saque via PIX
            </button>
          </div>
        </div>

        {/* Cards de resumo */}
        <div className="relative mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Total em Prêmios
            </p>
            <p className="mt-1 font-display text-xl font-extrabold text-amber-700 dark:text-gold-300">
              {formatCurrency(summary.totalEarned)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Usado em Novos Bolões
            </p>
            <p className="mt-1 font-display text-xl font-extrabold text-sky-700 dark:text-sky-300">
              {formatCurrency(summary.totalUsedInCredits)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Saque em Andamento
            </p>
            <p className="mt-1 font-display text-xl font-extrabold text-amber-600 dark:text-amber-300">
              {formatCurrency(summary.totalPendingWithdrawal)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Recebido via PIX
            </p>
            <p className="mt-1 font-display text-xl font-extrabold text-brand-700 dark:text-brand-300">
              {formatCurrency(summary.totalWithdrawn)}
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
          {feedback}
        </div>
      )}

      {/* Formulário de Solicitação de Saque */}
      {withdrawOpen && summary.totalAvailable > 0 && (
        <section className="rounded-2xl border border-brand-300 bg-white p-6 shadow-sm dark:border-brand-500/35 dark:bg-slate-900/85 dark:shadow-none">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Solicitar Saque via PIX
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Valor a sacar:{' '}
                <strong className="text-brand-700 dark:text-brand-300">
                  {formatCurrency(withdrawPreviewAmount)}
                </strong>
                {selectedSource
                  ? ` (referente a ${selectedSource.poolName})`
                  : ' (todo o saldo disponível)'}
                .
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWithdrawOpen(false)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Fechar
            </button>
          </div>

          <form onSubmit={handleRequestWithdrawal} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Chave PIX para recebimento *
                </label>
                <input
                  type="text"
                  required
                  value={pixKeyInput}
                  onChange={(e) => setPixKeyInput(e.target.value)}
                  placeholder="CPF, e-mail, celular ou chave aleatória"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
                />
                {!wallet?.pixKey && (
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Esta chave também será salva automaticamente no seu perfil.
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Observação para o organizador (opcional)
                </label>
                <input
                  type="text"
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Ex: Conta Nubank no meu nome"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setWithdrawOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting
                  ? 'Enviando...'
                  : `Confirmar Saque (${formatCurrency(withdrawPreviewAmount)})`}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Créditos Disponíveis por Bolão */}
      {wallet && wallet.availableSources.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
          <h2 className="mb-1 font-display text-lg font-bold text-slate-900 dark:text-white">
            Créditos Disponíveis por Bolão
          </h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Estes valores podem ser usados automaticamente ao participar de
            novos bolões ou sacados via PIX.
          </p>

          <div className="space-y-2.5">
            {wallet.availableSources.map((src) => (
              <div
                key={src.sourcePoolId}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/70 sm:flex-row sm:items-center"
              >
                <div>
                  <Link
                    to={`/boloes/${src.sourcePoolId}`}
                    className="text-sm font-bold text-slate-900 hover:text-brand-600 hover:underline dark:text-white dark:hover:text-brand-400"
                  >
                    {src.creditKind === 'REFUND' ? '↩️' : '🏆'} {src.poolName}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {src.lotteryType} • {src.drawReference}
                    {src.prizeShare > 0 && (
                      <>
                        {' '}
                        • Prêmio:{' '}
                        <strong>{formatCurrency(src.prizeShare)}</strong>
                      </>
                    )}
                    {(src.refundCreditAmount ?? 0) > 0 && (
                      <>
                        {' '}
                        • Estorno (direito ao arrependimento
                        <RegretRightTooltip align="left" />
                        ):{' '}
                        <strong>
                          {formatCurrency(src.refundCreditAmount ?? 0)}
                        </strong>
                      </>
                    )}
                    {src.usedAmount > 0 && (
                      <>
                        {' '}
                        • Usado em bolões:{' '}
                        <strong>{formatCurrency(src.usedAmount)}</strong>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-display text-base font-extrabold text-brand-700 dark:text-brand-300">
                    {formatCurrency(src.availableAmount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openWithdrawForm(src.sourcePoolId)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-300 bg-brand-50 px-3 text-xs font-bold text-brand-700 transition hover:bg-brand-100 dark:border-brand-500/35 dark:bg-brand-500/15 dark:text-brand-300 dark:hover:bg-brand-500/25"
                  >
                    <Send className="h-3 w-3" />
                    Sacar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Solicitações de Saque */}
      {wallet && wallet.withdrawalRequests.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
          <h2 className="mb-4 font-display text-lg font-bold text-slate-900 dark:text-white">
            Minhas Solicitações de Saque ({wallet.withdrawalRequests.length})
          </h2>

          <div className="space-y-3">
            {wallet.withdrawalRequests.map((req) => {
              const meta = WITHDRAWAL_STATUS_META[req.status];
              return (
                <div
                  key={req.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/70 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                        {formatCurrency(req.amount)}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Origem:{' '}
                      <Link
                        to={`/boloes/${req.sourcePoolId}`}
                        className="font-semibold text-brand-700 hover:underline dark:text-brand-300"
                      >
                        {req.sourcePool.name} ({req.sourcePool.drawReference})
                      </Link>{' '}
                      • Chave PIX:{' '}
                      <code className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[11px] dark:bg-slate-800">
                        {req.pixKey}
                      </code>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Solicitado em {formatDateTime(req.createdAt)}
                      {req.processedAt
                        ? ` • Atualizado em ${formatDateTime(req.processedAt)}`
                        : ''}
                    </p>
                    {req.adminNotes && (
                      <p className="text-xs italic text-slate-600 dark:text-slate-300">
                        Organizador: &ldquo;{req.adminNotes}&rdquo;
                      </p>
                    )}
                  </div>

                  {req.status === 'PENDING' && (
                    <button
                      type="button"
                      disabled={cancellingId === req.id}
                      onClick={() => handleCancelWithdrawal(req.id)}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      {cancellingId === req.id
                        ? 'Cancelando...'
                        : 'Cancelar saque'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Extrato da Carteira */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Extrato de Movimentações
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Histórico completo de prêmios recebidos, créditos usados em bolões
              e transferências PIX.
            </p>
          </div>
          <button
            type="button"
            onClick={loadWallet}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Atualizar
          </button>
        </div>

        {!wallet || wallet.statement.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-950/50">
            <Wallet className="mx-auto mb-2.5 h-8 w-8 text-slate-400 dark:text-slate-600" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Nenhuma movimentação na sua carteira ainda.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Quando você participar de um bolão premiado, seu saldo e extrato
              aparecerão automaticamente aqui.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {wallet.statement.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  {renderStatementIcon(entry)}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {entry.poolId ? (
                        <Link
                          to={`/boloes/${entry.poolId}`}
                          className="text-sm font-bold text-slate-900 hover:text-brand-600 hover:underline dark:text-white dark:hover:text-brand-400"
                        >
                          {entry.title}
                        </Link>
                      ) : (
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {entry.title}
                        </span>
                      )}
                      {entry.type === 'REFUND_CREDIT' && (
                        <RegretRightTooltip align="left" />
                      )}
                      {entry.statusLabel && (
                        <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {entry.statusLabel}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {entry.subtitle} • {formatDateTime(entry.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 self-end font-display text-sm font-extrabold sm:self-center">
                  {entry.direction === 'CREDIT' ? (
                    <span className="inline-flex items-center gap-1 text-brand-700 dark:text-brand-300">
                      <ArrowDownLeft className="h-4 w-4" />+{' '}
                      {formatCurrency(entry.amount)}
                    </span>
                  ) : entry.direction === 'DEBIT' ? (
                    <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200">
                      <ArrowUpRight className="h-4 w-4 text-amber-600 dark:text-gold-400" />
                      − {formatCurrency(entry.amount)}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {formatCurrency(entry.amount)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
