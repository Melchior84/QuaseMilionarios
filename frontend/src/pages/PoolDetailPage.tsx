import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileImage,
  Lock,
  Mail,
  Minus,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import { AuthenticatedImage } from '../components/AuthenticatedImage';
import { PixQrCard } from '../components/PixQrCard';
import { PoolFormModal } from '../components/PoolFormModal';
import { PoolInviteGenerator } from '../components/PoolInviteGenerator';
import { useAuth } from '../contexts/AuthContext';
import {
  api,
  extractErrorMessage,
  openAuthenticatedFile,
} from '../services/api';
import { PoolDetail } from '../types';
import {
  calculateCombinations,
  EFFECTIVE_POOL_STATUS_META,
  formatCurrency,
  formatDateTime,
  getUserDisplayName,
  parseNumbersInput,
  PAYMENT_STATUS_META,
} from '../utils/format';

export function PoolDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [pool, setPool] = useState<PoolDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);

  const [quotas, setQuotas] = useState(1);
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [joining, setJoining] = useState(false);
  const [joinFeedback, setJoinFeedback] = useState('');

  const [editingGameId, setEditingGameId] = useState<string | null>(null);
  const [gameLabel, setGameLabel] = useState('');
  const [gameNumbers, setGameNumbers] = useState('');
  const [savingGame, setSavingGame] = useState(false);

  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketFile, setTicketFile] = useState<File | null>(null);
  const [savingTicket, setSavingTicket] = useState(false);

  const [emailActionLoading, setEmailActionLoading] = useState(false);
  const [emailActionFeedback, setEmailActionFeedback] = useState('');

  // Resultado do Sorteio (Admin)
  const [drawnNumbersInput, setDrawnNumbersInput] = useState('');
  const [resultNotesInput, setResultNotesInput] = useState('');
  const [markAsFinished, setMarkAsFinished] = useState(true);
  const [savingResult, setSavingResult] = useState(false);
  const [sendingResultEmail, setSendingResultEmail] = useState(false);
  const [resultFeedback, setResultFeedback] = useState('');

  const [gamesExpanded, setGamesExpanded] = useState(true);
  const [ticketsExpanded, setTicketsExpanded] = useState(true);
  const [resultExpanded, setResultExpanded] = useState(true);

  const loadPool = useCallback(async () => {
    if (!id) return;
    try {
      const { data } = await api.get<PoolDetail>(`/pools/${id}`);
      setPool(data);
      setDrawnNumbersInput(data.drawnNumbers || '');
      setResultNotesInput(data.resultNotes || '');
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
      const formData = new FormData();
      formData.append(
        'quotas',
        String(pool.allowMultipleQuotas ? quotas : 1),
      );
      if (notes.trim()) formData.append('notes', notes.trim());
      if (receiptFile) formData.append('receipt', receiptFile);

      await api.post(`/pools/${pool.id}/participations`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setQuotas(1);
      setNotes('');
      setReceiptFile(null);
      setJoinFeedback(
        'Solicitação registrada! Assim que o organizador confirmar seu pagamento PIX, seu nome aparecerá na lista oficial de participantes.',
      );
      await loadPool();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao registrar sua participação.'),
      );
    } finally {
      setJoining(false);
    }
  };

  const handlePaymentAction = async (
    participationId: string,
    action: 'confirm' | 'reject' | 'revert',
  ) => {
    try {
      await api.patch(`/participations/${participationId}/${action}`);
      await loadPool();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao atualizar pagamento.'));
    }
  };

  const handleStartEditGame = (game: {
    id: string;
    label: string;
    numbers: string;
  }) => {
    setEditingGameId(game.id);
    setGameLabel(game.label);
    setGameNumbers(game.numbers);
    setError('');
  };

  const handleCancelEditGame = () => {
    setEditingGameId(null);
    setGameLabel('');
    setGameNumbers('');
  };

  const handleAddGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pool) return;
    setSavingGame(true);
    setError('');
    try {
      const payload = {
        label:
          gameLabel.trim() ||
          `Jogo ${String(pool.games.length + 1).padStart(2, '0')}`,
        numbers: gameNumbers,
      };
      if (editingGameId) {
        await api.patch(`/pools/${pool.id}/games/${editingGameId}`, payload);
      } else {
        await api.post(`/pools/${pool.id}/games`, payload);
      }
      setEditingGameId(null);
      setGameLabel('');
      setGameNumbers('');
      await loadPool();
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          editingGameId
            ? 'Erro ao atualizar jogo.'
            : 'Erro ao adicionar jogo.',
        ),
      );
    } finally {
      setSavingGame(false);
    }
  };

  const handleRemoveGame = async (gameId: string) => {
    if (!pool) return;
    if (!window.confirm('Tem certeza que deseja excluir este jogo?')) return;
    try {
      await api.delete(`/pools/${pool.id}/games/${gameId}`);
      if (editingGameId === gameId) handleCancelEditGame();
      await loadPool();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao remover jogo.'));
    }
  };

  const handleUploadTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pool || !ticketFile) return;
    setSavingTicket(true);
    try {
      const formData = new FormData();
      formData.append('title', ticketTitle.trim() || ticketFile.name);
      formData.append('file', ticketFile);
      await api.post(`/pools/${pool.id}/tickets`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setTicketTitle('');
      setTicketFile(null);
      await loadPool();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao enviar bilhete.'));
    } finally {
      setSavingTicket(false);
    }
  };

  const handleRemoveTicket = async (ticketId: string) => {
    if (!pool) return;
    try {
      await api.delete(`/pools/${pool.id}/tickets/${ticketId}`);
      await loadPool();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao remover bilhete.'));
    }
  };

  const handleDeletePool = async () => {
    if (!pool) return;
    if (!window.confirm('Tem certeza que deseja excluir este bolão?')) return;
    try {
      await api.delete(`/pools/${pool.id}`);
      navigate('/');
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao excluir bolão.'));
    }
  };

  const handleClosePoolAndEmail = async () => {
    if (!pool) return;
    if (
      !window.confirm(
        'Deseja fechar este bolão agora e enviar o e-mail de resumo para os participantes confirmados e para o organizador?',
      )
    ) {
      return;
    }
    setEmailActionLoading(true);
    setEmailActionFeedback('');
    setError('');
    try {
      await api.patch(`/pools/${pool.id}`, { status: 'CLOSED' });
      setEmailActionFeedback(
        'Bolão fechado! Os e-mails de resumo estão sendo enviados para os participantes confirmados e para o organizador.',
      );
      await loadPool();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao fechar o bolão.'));
    } finally {
      setEmailActionLoading(false);
    }
  };

  const handleResendClosingEmails = async () => {
    if (!pool) return;
    setEmailActionLoading(true);
    setEmailActionFeedback('');
    setError('');
    try {
      const { data } = await api.post<{
        sentParticipants: number;
        sentOrganizers: number;
        failed: number;
      }>(`/pools/${pool.id}/send-closing-emails`);
      setEmailActionFeedback(
        `E-mails enviados: ${data.sentParticipants} participante(s) e ${data.sentOrganizers} organizador(es)${data.failed > 0 ? ` (${data.failed} falha(s))` : ''}.`,
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao enviar e-mails de resumo.'));
    } finally {
      setEmailActionLoading(false);
    }
  };

  const handleSaveResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pool) return;
    setSavingResult(true);
    setResultFeedback('');
    setError('');
    try {
      await api.patch(`/pools/${pool.id}/result`, {
        drawnNumbers: drawnNumbersInput,
        resultNotes: resultNotesInput || undefined,
        markAsFinished,
      });
      setResultFeedback(
        'Resultado registrado! Os acertos de cada jogo foram conferidos automaticamente.',
      );
      await loadPool();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao registrar resultado.'));
    } finally {
      setSavingResult(false);
    }
  };

  const handleSendResultEmails = async () => {
    if (!pool) return;
    if (
      !window.confirm(
        'Deseja enviar o e-mail com o resultado e a conferência de acertos para todos os participantes confirmados e organizadores?',
      )
    ) {
      return;
    }
    setSendingResultEmail(true);
    setResultFeedback('');
    setError('');
    try {
      const { data } = await api.post<{ sent: number; failed: number }>(
        `/pools/${pool.id}/send-result-emails`,
      );
      setResultFeedback(
        `E-mail de resultado enviado para ${data.sent} destinatário(s)${data.failed > 0 ? ` (${data.failed} falha(s))` : ''}.`,
      );
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao enviar e-mails de resultado.'),
      );
    } finally {
      setSendingResultEmail(false);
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
  const isAdmin = user?.role === 'ADMIN';
  const effectiveQuotas = pool.allowMultipleQuotas ? quotas : 1;
  const totalForSelectedQuotas = effectiveQuotas * pool.quotaPrice;
  const hasActiveSingleQuotaParticipation =
    !pool.allowMultipleQuotas &&
    pool.myParticipations.some(
      (p) => p.paymentStatus === 'PENDING' || p.paymentStatus === 'CONFIRMED',
    );
  const isPaymentConfirmationOpen = pool.isPaymentConfirmationOpen ?? true;
  const sortedConfirmedParticipants = [...pool.confirmedParticipants].sort(
    (a, b) =>
      getUserDisplayName(a.user).localeCompare(
        getUserDisplayName(b.user),
        'pt-BR',
        { sensitivity: 'base' },
      ),
  );

  // Cálculo ao vivo das dezenas digitadas no formulário de adicionar jogo
  const parsedGameInput = parseNumbersInput(gameNumbers);
  const ltConfig = pool.lotteryTypeConfig;
  const gameCount = parsedGameInput.unique.length;
  const isGameCountBelowMin = Boolean(
    ltConfig && gameCount > 0 && gameCount < ltConfig.minNumbers,
  );
  const isGameCountAboveMax = Boolean(
    ltConfig && gameCount > ltConfig.maxNumbers,
  );
  const invalidRangeNumbers = ltConfig
    ? parsedGameInput.unique.filter((token) => {
        if (!/^\d+$/.test(token)) return true;
        const val = Number(token);
        return val < ltConfig.numberRangeMin || val > ltConfig.numberRangeMax;
      })
    : [];
  const isGameInputValid =
    gameCount > 0 &&
    !parsedGameInput.hasDuplicates &&
    !isGameCountBelowMin &&
    !isGameCountAboveMax &&
    invalidRangeNumbers.length === 0;
  const liveCombinations =
    ltConfig && isGameInputValid
      ? calculateCombinations(gameCount, ltConfig.minNumbers)
      : 0;
  const liveGameCost =
    ltConfig && liveCombinations > 0
      ? liveCombinations * ltConfig.betPrice
      : null;

  // Validação ao vivo das dezenas sorteadas no formulário de resultado
  const parsedResultInput = parseNumbersInput(drawnNumbersInput);
  const resultCount = parsedResultInput.unique.length;
  const resultInvalidRangeNumbers = ltConfig
    ? parsedResultInput.unique.filter((token) => {
        if (!/^\d+$/.test(token)) return true;
        const val = Number(token);
        return val < ltConfig.numberRangeMin || val > ltConfig.numberRangeMax;
      })
    : [];
  const isResultCountMismatch = Boolean(
    ltConfig && resultCount > 0 && resultCount !== ltConfig.drawnNumbersCount,
  );
  const isResultInputValid =
    resultCount > 0 &&
    !parsedResultInput.hasDuplicates &&
    !isResultCountMismatch &&
    resultInvalidRangeNumbers.length === 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar para todos os bolões</span>
        </Link>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            {pool.status === 'OPEN' ? (
              <button
                onClick={handleClosePoolAndEmail}
                disabled={emailActionLoading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-400 disabled:opacity-60 dark:bg-gold-500 dark:text-slate-950 dark:hover:bg-gold-400"
              >
                <Lock className="h-3.5 w-3.5" />
                {emailActionLoading
                  ? 'Fechando...'
                  : 'Fechar Bolão e Enviar E-mails'}
              </button>
            ) : (
              (pool.status === 'CLOSED' || pool.status === 'FINISHED') && (
                <button
                  onClick={handleResendClosingEmails}
                  disabled={emailActionLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-brand-300 bg-brand-50 px-3.5 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-100 disabled:opacity-60 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300 dark:hover:bg-brand-500/25"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {emailActionLoading
                    ? 'Enviando...'
                    : 'Reenviar E-mail de Resumo'}
                </button>
              )
            )}
            <button
              onClick={() => setShowEditModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar Bolão
            </button>
            <button
              onClick={handleDeletePool}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir
            </button>
          </div>
        )}
      </div>

      {emailActionFeedback && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
          {emailActionFeedback}
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Cabeçalho do Bolão */}
      <section className="rounded-3xl border border-brand-200/80 bg-gradient-to-br from-white via-white to-brand-50/70 p-6 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-brand-950/40 dark:shadow-none sm:p-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-lg bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            {pool.lotteryType} • {pool.drawReference}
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
            Sorteio em {formatDateTime(pool.drawAt)}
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

        {pool.description && (
          <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-300">
            {pool.description}
          </p>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-800 dark:bg-slate-950/70">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
              <Trophy className="h-4 w-4 text-amber-500 dark:text-gold-400" />
              Prêmio Estimado
            </p>
            <p className="mt-1.5 font-display text-xl font-extrabold text-amber-600 dark:text-gold-300">
              {formatCurrency(pool.prizeAmount)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-800 dark:bg-slate-950/70">
            <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
              Valor da Cota
            </p>
            <p className="mt-1.5 font-display text-xl font-extrabold text-slate-900 dark:text-white">
              {formatCurrency(pool.quotaPrice)}
            </p>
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
              {formatCurrency(pool.stats.totalRaised)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Coluna Esquerda: Lista Oficial + Jogos + Bilhetes + Resultado */}
        <div className="space-y-8 lg:col-span-7">
          {/* Lista Oficial de Participantes (apenas CONFIRMED) */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Participantes Confirmados
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Apenas participantes com pagamento PIX confirmado pelo
                  organizador aparecem nesta lista.
                </p>
              </div>
              <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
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

          {/* Jogos / Dezenas Apostadas */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
            <button
              type="button"
              onClick={() => setGamesExpanded((prev) => !prev)}
              aria-expanded={gamesExpanded}
              className={`flex w-full flex-wrap items-center justify-between gap-2 text-left ${gamesExpanded ? 'mb-4' : ''}`}
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Jogos / Dezenas Apostadas
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {pool.games.length} jogo(s)
                </span>
                {pool.totalGamesCost !== null &&
                  pool.totalGamesCost !== undefined &&
                  pool.games.length > 0 && (
                    <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                      Custo total: {formatCurrency(pool.totalGamesCost)}
                    </span>
                  )}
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
              <>
            {pool.games.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                Os jogos ainda não foram cadastrados pelo organizador.
              </p>
            ) : (
              <div className="space-y-3">
                {pool.games.map((game) => {
                  const hasResult = Boolean(
                    pool.drawnNumbersList && pool.drawnNumbersList.length > 0,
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
                      className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/70 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            {game.label}
                          </p>
                          <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {balls.length} dezenas
                          </span>
                          {game.gameCost !== null &&
                            game.gameCost !== undefined && (
                              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-gold-500/15 dark:text-gold-300">
                                {game.combinationsCount &&
                                game.combinationsCount > 1
                                  ? `${game.combinationsCount.toLocaleString('pt-BR')} jogos × ${formatCurrency(ltConfig?.betPrice || 0)} = `
                                  : ''}
                                {formatCurrency(game.gameCost)}
                              </span>
                            )}
                          {hasResult && (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                hits > 0
                                  ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-300'
                                  : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {hits} {hits === 1 ? 'acerto' : 'acertos'}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {balls.map((num, i) => {
                            const isHit = hasResult && matchedSet.has(num);
                            return (
                              <span
                                key={`${game.id}-${i}`}
                                className={
                                  !hasResult
                                    ? 'lottery-ball'
                                    : isHit
                                      ? 'inline-flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 font-display text-sm font-extrabold text-white shadow-md shadow-brand-500/40 ring-2 ring-amber-400 dark:from-brand-400 dark:to-brand-600 dark:text-slate-950'
                                      : 'inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-slate-200/70 font-display text-sm font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500'
                                }
                              >
                                {num}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-1 self-end sm:self-center">
                          <button
                            onClick={() => handleStartEditGame(game)}
                            title="Editar jogo"
                            className="rounded-lg p-2 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleRemoveGame(game.id)}
                            title="Remover jogo"
                            className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {isAdmin && (
              <form
                onSubmit={handleAddGame}
                className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/80"
              >
                {editingGameId && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-700 dark:text-gold-300">
                      Editando jogo selecionado
                    </span>
                    <button
                      type="button"
                      onClick={handleCancelEditGame}
                      className="font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    >
                      Cancelar edição
                    </button>
                  </div>
                )}

                {ltConfig && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                    <span>
                      Regra de <strong>{ltConfig.name}</strong>:{' '}
                      {ltConfig.minNumbers === ltConfig.maxNumbers
                        ? `exatamente ${ltConfig.minNumbers} dezenas`
                        : `${ltConfig.minNumbers} a ${ltConfig.maxNumbers} dezenas`}{' '}
                      (do{' '}
                      <strong>
                        {String(ltConfig.numberRangeMin).padStart(2, '0')}
                      </strong>{' '}
                      ao{' '}
                      <strong>
                        {String(ltConfig.numberRangeMax).padStart(2, '0')}
                      </strong>
                      ) • Aposta simples:{' '}
                      <strong>{formatCurrency(ltConfig.betPrice)}</strong>
                    </span>
                    {gameCount > 0 && (
                      <span
                        className={`font-bold ${
                          isGameInputValid
                            ? 'text-brand-700 dark:text-brand-300'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {gameCount} dezena(s) digitada(s)
                      </span>
                    )}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-12">
                  <input
                    type="text"
                    value={gameLabel}
                    onChange={(e) => setGameLabel(e.target.value)}
                    placeholder={`Ex: Jogo ${String(pool.games.length + 1).padStart(2, '0')}`}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-4"
                  />
                  <input
                    type="text"
                    required
                    value={gameNumbers}
                    onChange={(e) => setGameNumbers(e.target.value)}
                    placeholder="Dezenas: 04 12 23 38 45 59"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-5"
                  />
                  <button
                    type="submit"
                    disabled={savingGame || (gameCount > 0 && !isGameInputValid)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400 sm:col-span-3"
                  >
                    <Plus className="h-4 w-4" />
                    {editingGameId ? 'Salvar Jogo' : 'Adicionar'}
                  </button>
                </div>

                {invalidRangeNumbers.length > 0 && ltConfig && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    Dezena(s) fora do volante de {ltConfig.name}:{' '}
                    <strong>{invalidRangeNumbers.join(', ')}</strong>. Permitido
                    apenas do {String(ltConfig.numberRangeMin).padStart(2, '0')}{' '}
                    ao {String(ltConfig.numberRangeMax).padStart(2, '0')}.
                  </p>
                )}

                {parsedGameInput.hasDuplicates && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    Atenção: há dezenas repetidas neste jogo. Remova as
                    duplicadas.
                  </p>
                )}

                {ltConfig && isGameCountBelowMin && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    Informe pelo menos {ltConfig.minNumbers} dezenas distintas
                    para {ltConfig.name} (faltam{' '}
                    {ltConfig.minNumbers - gameCount}).
                  </p>
                )}

                {ltConfig && isGameCountAboveMax && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    O máximo permitido para {ltConfig.name} são{' '}
                    {ltConfig.maxNumbers} dezenas (você informou {gameCount}).
                  </p>
                )}

                {ltConfig && liveGameCost !== null && (
                  <div className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-xs text-brand-900 dark:border-brand-500/25 dark:bg-brand-500/10 dark:text-brand-200">
                    <strong>{gameCount} dezenas</strong> em {ltConfig.name}{' '}
                    equivalem a{' '}
                    <strong>
                      {liveCombinations.toLocaleString('pt-BR')}{' '}
                      {liveCombinations === 1 ? 'jogo simples' : 'jogos simples'}
                    </strong>{' '}
                    × {formatCurrency(ltConfig.betPrice)} ={' '}
                    <strong className="text-brand-700 dark:text-gold-300">
                      {formatCurrency(liveGameCost)}
                    </strong>
                  </div>
                )}
              </form>
            )}
              </>
            )}
          </section>

          {/* Bilhetes Anexados (visível aos participantes apenas quando houver bilhetes cadastrados) */}
          {(pool.tickets.length > 0 || isAdmin) && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
            <button
              type="button"
              onClick={() => setTicketsExpanded((prev) => !prev)}
              aria-expanded={ticketsExpanded}
              className={`flex w-full flex-wrap items-center justify-between gap-2 text-left ${ticketsExpanded ? 'mb-4' : ''}`}
            >
              <div className="flex items-center gap-2">
                <FileImage className="h-5 w-5 text-amber-500 dark:text-gold-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Bilhetes Registrados
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {pool.tickets.length} anexo(s)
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
              <>
            {pool.tickets.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                Nenhum bilhete anexado ainda.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {pool.tickets.map((ticket) => {
                  const isImage = ticket.mimeType.startsWith('image/');
                  return (
                    <div
                      key={ticket.id}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/80"
                    >
                      {isImage ? (
                        <button
                          type="button"
                          onClick={() =>
                            openAuthenticatedFile(ticket.fileUrl).catch((err) =>
                              setError(
                                extractErrorMessage(
                                  err,
                                  'Não foi possível abrir o bilhete.',
                                ),
                              ),
                            )
                          }
                          className="block w-full text-left"
                        >
                          <AuthenticatedImage
                            filePath={ticket.fileUrl}
                            alt={ticket.title}
                            className="h-40 w-full object-cover transition hover:opacity-90"
                          />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            openAuthenticatedFile(ticket.fileUrl).catch((err) =>
                              setError(
                                extractErrorMessage(
                                  err,
                                  'Não foi possível abrir o PDF do bilhete.',
                                ),
                              ),
                            )
                          }
                          className="flex h-40 w-full flex-col items-center justify-center gap-2 bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-white"
                        >
                          <Receipt className="h-10 w-10 text-amber-500 dark:text-gold-400" />
                          <span className="text-xs font-semibold">
                            Abrir PDF do Bilhete
                          </span>
                        </button>
                      )}
                      <div className="flex items-center justify-between gap-2 p-3">
                        <button
                          type="button"
                          onClick={() =>
                            openAuthenticatedFile(ticket.fileUrl).catch((err) =>
                              setError(
                                extractErrorMessage(
                                  err,
                                  'Não foi possível abrir o bilhete.',
                                ),
                              ),
                            )
                          }
                          className="inline-flex items-center gap-1.5 truncate text-xs font-semibold text-slate-700 hover:text-brand-600 dark:text-slate-200 dark:hover:text-brand-300"
                        >
                          <span className="truncate">{ticket.title}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </button>
                        {isAdmin && (
                          <button
                            onClick={() => handleRemoveTicket(ticket.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {isAdmin && (
              <form
                onSubmit={handleUploadTicket}
                className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/80"
              >
                <p className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Anexar foto ou PDF do bilhete (máx. 500 KB)
                </p>
                <div className="grid gap-3 sm:grid-cols-12">
                  <input
                    type="text"
                    value={ticketTitle}
                    onChange={(e) => setTicketTitle(e.target.value)}
                    placeholder="Título (ex: Bilhete Lotérica #1)"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-5"
                  />
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,image/jpeg,image/png,image/webp,image/gif,application/pdf"
                    required
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      if (file && file.size > 500 * 1024) {
                        setError('O bilhete excede o limite máximo de 500 KB.');
                        e.target.value = '';
                        setTicketFile(null);
                        return;
                      }
                      setError('');
                      setTicketFile(file);
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-100 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:file:bg-slate-800 dark:file:text-white sm:col-span-4"
                  />
                  <button
                    type="submit"
                    disabled={savingTicket || !ticketFile}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-white hover:bg-amber-400 disabled:opacity-60 dark:bg-gold-500 dark:text-slate-950 dark:hover:bg-gold-400 sm:col-span-3"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {savingTicket ? 'Enviando...' : 'Anexar'}
                  </button>
                </div>
              </form>
            )}
              </>
            )}
          </section>
          )}

          {/* Resultado do Sorteio e Conferência */}
          {((pool.drawnNumbersList && pool.drawnNumbersList.length > 0) ||
            isAdmin) && (
            <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm dark:border-gold-500/30 dark:bg-slate-900/80 dark:shadow-none">
              <button
                type="button"
                onClick={() => setResultExpanded((prev) => !prev)}
                aria-expanded={resultExpanded}
                className={`flex w-full flex-wrap items-center justify-between gap-2 text-left ${resultExpanded ? 'mb-4' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-amber-500 dark:text-gold-400" />
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Resultado do Sorteio
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {pool.drawnNumbersList && pool.drawnNumbersList.length > 0 && (
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-gold-500/20 dark:text-gold-300">
                      Maior pontuação: {pool.bestHitsCount ?? 0}{' '}
                      {(pool.bestHitsCount ?? 0) === 1 ? 'acerto' : 'acertos'}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {resultExpanded ? (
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

              {resultExpanded && (
                <>
              {resultFeedback && (
                <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2.5 text-xs text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
                  {resultFeedback}
                </div>
              )}

              {pool.drawnNumbersList && pool.drawnNumbersList.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {pool.drawnNumbersList.map((num, idx) => (
                      <span
                        key={`drawn-${idx}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-600 font-display text-sm font-extrabold text-slate-950 shadow-md shadow-amber-500/25 ring-2 ring-amber-300/60"
                      >
                        {num}
                      </span>
                    ))}
                  </div>
                  {pool.resultNotes && (
                    <p className="rounded-xl border border-brand-200/80 bg-brand-50/70 px-3.5 py-2.5 text-xs text-brand-900 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-200">
                      <strong>Observações:</strong> {pool.resultNotes}
                    </p>
                  )}
                  {pool.resultRecordedAt && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Registrado em {formatDateTime(pool.resultRecordedAt)}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Nenhum resultado registrado ainda. Preencha as dezenas
                  sorteadas abaixo para conferir automaticamente os acertos de
                  cada jogo.
                </p>
              )}

              {isAdmin && (
                <form
                  onSubmit={handleSaveResult}
                  className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/80"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                      {pool.drawnNumbers
                        ? 'Atualizar Resultado do Sorteio'
                        : 'Registrar Resultado do Sorteio'}
                    </p>
                    {ltConfig && resultCount > 0 && (
                      <span
                        className={`text-[11px] font-bold ${
                          isResultInputValid
                            ? 'text-brand-700 dark:text-brand-300'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {resultCount} / {ltConfig.drawnNumbersCount} dezena(s)
                      </span>
                    )}
                  </div>
                  {ltConfig && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Regra de <strong>{ltConfig.name}</strong>: exatamente{' '}
                      <strong>
                        {ltConfig.drawnNumbersCount}{' '}
                        {ltConfig.drawnNumbersCount === 1
                          ? 'número sorteado'
                          : 'números sorteados'}
                      </strong>{' '}
                      (do{' '}
                      <strong>
                        {String(ltConfig.numberRangeMin).padStart(2, '0')}
                      </strong>{' '}
                      ao{' '}
                      <strong>
                        {String(ltConfig.numberRangeMax).padStart(2, '0')}
                      </strong>
                      ).
                    </p>
                  )}
                  <input
                    type="text"
                    required
                    value={drawnNumbersInput}
                    onChange={(e) => setDrawnNumbersInput(e.target.value)}
                    placeholder={
                      ltConfig
                        ? `Informe exatamente ${ltConfig.drawnNumbersCount} dezenas (${String(ltConfig.numberRangeMin).padStart(2, '0')} a ${String(ltConfig.numberRangeMax).padStart(2, '0')})`
                        : 'Dezenas sorteadas (ex: 04 12 23 38 45 59)'
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
                  />
                  {resultInvalidRangeNumbers.length > 0 && ltConfig && (
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      Dezena(s) fora do volante de {ltConfig.name}:{' '}
                      <strong>{resultInvalidRangeNumbers.join(', ')}</strong>.
                      Permitido apenas do{' '}
                      {String(ltConfig.numberRangeMin).padStart(2, '0')} ao{' '}
                      {String(ltConfig.numberRangeMax).padStart(2, '0')}.
                    </p>
                  )}
                  {parsedResultInput.hasDuplicates && (
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      Atenção: há dezenas repetidas no resultado. Remova as
                      duplicadas.
                    </p>
                  )}
                  {ltConfig && isResultCountMismatch && (
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      Para {ltConfig.name}, o resultado deve conter exatamente{' '}
                      <strong>{ltConfig.drawnNumbersCount}</strong> dezenas
                      distintas (você informou {resultCount}).
                    </p>
                  )}
                  <input
                    type="text"
                    value={resultNotesInput}
                    onChange={(e) => setResultNotesInput(e.target.value)}
                    placeholder="Observações / Premiação (opcional, ex: Acertamos 1 quadra!)"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <input
                        type="checkbox"
                        checked={markAsFinished}
                        onChange={(e) => setMarkAsFinished(e.target.checked)}
                        className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      <span>Marcar bolão como Encerrado</span>
                    </label>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        disabled={
                          savingResult ||
                          (resultCount > 0 && !isResultInputValid)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-400 disabled:opacity-60 dark:bg-gold-500 dark:text-slate-950 dark:hover:bg-gold-400"
                      >
                        <Trophy className="h-3.5 w-3.5" />
                        {savingResult ? 'Salvando...' : 'Salvar Resultado'}
                      </button>

                      {pool.drawnNumbers && (
                        <button
                          type="button"
                          onClick={handleSendResultEmails}
                          disabled={sendingResultEmail}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          {sendingResultEmail
                            ? 'Enviando...'
                            : 'Enviar E-mail com Resultado'}
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              )}
                </>
              )}
            </section>
          )}
        </div>

        {/* Coluna Direita: Participar com PIX + Minhas Participações */}
        <div className="space-y-6 lg:col-span-5">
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
          ) : hasActiveSingleQuotaParticipation ? (
            <section className="rounded-2xl border border-brand-200 bg-white p-6 text-center shadow-sm dark:border-brand-500/25 dark:bg-slate-900/80 dark:shadow-none">
              <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-brand-600 dark:text-brand-400" />
              <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                Cota única já registrada
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Este bolão permite apenas 1 cota por participante e você já
                possui uma participação ativa ou em análise abaixo.
              </p>
            </section>
          ) : (
            <section className="rounded-2xl border border-brand-200 bg-white p-6 shadow-sm dark:border-brand-500/25 dark:bg-slate-900/80 dark:shadow-none">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Garantir minha cota
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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

              <div className="mt-4">
                <PixQrCard
                  pixPayload={pool.pixPayload}
                  receiverName={pool.pixReceiverName}
                  amount={totalForSelectedQuotas}
                />
              </div>

              {joinFeedback && (
                <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-3.5 text-xs text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
                  {joinFeedback}
                </div>
              )}

              <form onSubmit={handleParticipate} className="mt-5 space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Comprovante de pagamento (opcional — JPG, PNG, WEBP, GIF ou
                    PDF, máx. 500 KB)
                  </label>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,image/jpeg,image/png,image/webp,image/gif,application/pdf"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      if (file && file.size > 500 * 1024) {
                        setError(
                          'O comprovante excede o limite máximo de 500 KB.',
                        );
                        e.target.value = '';
                        setReceiptFile(null);
                        return;
                      }
                      setError('');
                      setReceiptFile(file);
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:file:bg-slate-800 dark:file:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Observação para o organizador (opcional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ex: Paguei pela conta da Maria"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={joining}
                  className="w-full rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 py-3 text-sm font-bold text-white shadow-lg shadow-brand-600/20 transition hover:brightness-105 disabled:opacity-60 dark:from-brand-500 dark:to-brand-400 dark:text-slate-950 dark:shadow-brand-500/20"
                >
                  {joining
                    ? 'Enviando solicitação...'
                    : `Já fiz o PIX (${formatCurrency(totalForSelectedQuotas)})`}
                </button>
              </form>
            </section>
          )}

          {/* Minhas Solicitações neste Bolão */}
          {pool.myParticipations.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
              <h3 className="mb-3 font-display text-sm font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                Minhas cotas neste bolão
              </h3>
              <div className="space-y-2.5">
                {pool.myParticipations.map((p) => {
                  const meta = PAYMENT_STATUS_META[p.paymentStatus];
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/70"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {p.quotas} {p.quotas === 1 ? 'cota' : 'cotas'} •{' '}
                          {formatCurrency(p.totalAmount)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Enviado em {formatDateTime(p.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Painel do Organizador: Contabilidade + Confirmação Manual de Pagamentos (Admin) */}
      {isAdmin && pool.allParticipations && (
        <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm dark:border-gold-500/25 dark:bg-slate-900/80 dark:shadow-none">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-amber-600 dark:text-gold-400" />
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Painel do Organizador — Contabilidade e Pagamentos
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Confirme o recebimento do PIX até{' '}
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {formatDateTime(pool.paymentConfirmationDeadlineAt)}
                  </span>{' '}
                  (1h após o fechamento). Pagamentos não confirmados até esse
                  horário expiram automaticamente.
                </p>
              </div>
            </div>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-gold-500/15 dark:text-gold-300">
              {pool.stats.pendingPaymentsCount || 0} pendente(s)
            </span>
          </div>

          {(() => {
            const hasGamesCost =
              pool.totalGamesCost !== null && pool.totalGamesCost !== undefined;
            const totalSpent = hasGamesCost ? pool.totalGamesCost! : null;
            const balance =
              totalSpent !== null
                ? Number((pool.stats.totalRaised - totalSpent).toFixed(2))
                : null;

            const balanceStyle =
              balance === null
                ? {
                    card: 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/70',
                    label: 'text-slate-500 dark:text-slate-400',
                    value: 'text-slate-700 dark:text-slate-300',
                    title: 'Saldo do Caixa',
                    formatted: '—',
                    helper: 'Cadastre o valor da aposta em Tipos de Jogos',
                  }
                : balance > 0
                  ? {
                      card: 'border-brand-200 bg-brand-50/70 dark:border-brand-500/30 dark:bg-brand-500/10',
                      label: 'text-brand-700 dark:text-brand-300',
                      value: 'text-brand-700 dark:text-brand-300',
                      title: 'Sobrou no Caixa',
                      formatted: `+ ${formatCurrency(balance)}`,
                      helper: 'Arrecadado acima do valor gasto nos jogos',
                    }
                  : balance < 0
                    ? {
                        card: 'border-rose-200 bg-rose-50/70 dark:border-rose-500/30 dark:bg-rose-500/10',
                        label: 'text-rose-700 dark:text-rose-300',
                        value: 'text-rose-700 dark:text-rose-300',
                        title: 'Faltou no Caixa',
                        formatted: `- ${formatCurrency(Math.abs(balance))}`,
                        helper: 'Valor gasto nos jogos acima do arrecadado',
                      }
                    : {
                        card: 'border-brand-200 bg-brand-50/50 dark:border-brand-500/25 dark:bg-brand-500/10',
                        label: 'text-brand-700 dark:text-brand-300',
                        value: 'text-brand-700 dark:text-brand-300',
                        title: 'Caixa Zerado',
                        formatted: formatCurrency(0),
                        helper: 'Arrecadado igual ao valor gasto nos jogos',
                      };

            return (
              <div className="mb-6 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-brand-200/80 bg-brand-50/50 p-4 dark:border-brand-500/25 dark:bg-brand-500/10">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-brand-700 dark:text-brand-300">
                    Total Arrecadado (Confirmado)
                  </p>
                  <p className="mt-1 font-display text-xl font-extrabold text-brand-700 dark:text-brand-300">
                    {formatCurrency(pool.stats.totalRaised)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                    {pool.stats.confirmedParticipantsCount} participante(s) •{' '}
                    {pool.stats.confirmedQuotas} cota(s)
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-4 dark:border-gold-500/25 dark:bg-gold-500/10">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-gold-300">
                    Total Gasto nos Jogos
                  </p>
                  <p className="mt-1 font-display text-xl font-extrabold text-amber-700 dark:text-gold-300">
                    {totalSpent !== null ? formatCurrency(totalSpent) : '—'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                    {pool.games.length}{' '}
                    {pool.games.length === 1
                      ? 'jogo registrado'
                      : 'jogos registrados'}
                  </p>
                </div>

                <div className={`rounded-xl border p-4 ${balanceStyle.card}`}>
                  <p
                    className={`text-[11px] font-bold uppercase tracking-wide ${balanceStyle.label}`}
                  >
                    {balanceStyle.title}
                  </p>
                  <p
                    className={`mt-1 font-display text-xl font-extrabold ${balanceStyle.value}`}
                  >
                    {balanceStyle.formatted}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                    {balanceStyle.helper}
                  </p>
                </div>
              </div>
            );
          })()}

          <PoolInviteGenerator pool={pool} />

          {pool.allParticipations.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nenhuma solicitação de participação registrada neste bolão ainda.
            </p>
          ) : (
            <div className="space-y-3">
              {pool.allParticipations.map((p) => {
                const meta = PAYMENT_STATUS_META[p.paymentStatus];
                return (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/75 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {getUserDisplayName(p.user)}
                        </span>
                        {p.user?.displayName &&
                          p.user.displayName !== p.user.name && (
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              [{p.user.name}]
                            </span>
                          )}
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          ({p.user?.email})
                        </span>
                        {p.user?.whatsappPhone && (
                          <span className="text-xs font-medium text-brand-700 dark:text-brand-300">
                            • WhatsApp: {p.user.whatsappPhone}
                          </span>
                        )}
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-bold text-brand-700 dark:text-brand-300">
                          {p.quotas} {p.quotas === 1 ? 'cota' : 'cotas'}
                        </span>{' '}
                        • Total:{' '}
                        <span className="font-bold">
                          {formatCurrency(p.totalAmount)}
                        </span>{' '}
                        • Solicitado em {formatDateTime(p.createdAt)}
                      </p>
                      {p.notes && (
                        <p className="text-xs italic text-slate-500 dark:text-slate-400">
                          Obs: "{p.notes}"
                        </p>
                      )}
                      {p.receiptUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            openAuthenticatedFile(p.receiptUrl!).catch((err) =>
                              setError(
                                extractErrorMessage(
                                  err,
                                  'Não foi possível abrir o comprovante.',
                                ),
                              ),
                            )
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          Ver comprovante anexado
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {p.paymentStatus !== 'CONFIRMED' &&
                        isPaymentConfirmationOpen && (
                          <button
                            onClick={() => handlePaymentAction(p.id, 'confirm')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Confirmar PIX
                          </button>
                        )}
                      {p.paymentStatus !== 'REJECTED' &&
                        p.paymentStatus !== 'EXPIRED' && (
                          <button
                            onClick={() => handlePaymentAction(p.id, 'reject')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                          >
                            <XCircle className="h-4 w-4" />
                            Recusar
                          </button>
                        )}
                      {p.paymentStatus !== 'PENDING' &&
                        isPaymentConfirmationOpen && (
                          <button
                            onClick={() => handlePaymentAction(p.id, 'revert')}
                            title="Voltar para pendente"
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {showEditModal && (
        <PoolFormModal
          pool={pool}
          onClose={() => setShowEditModal(false)}
          onSaved={loadPool}
        />
      )}
    </div>
  );
}
