import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileImage,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  Wallet,
} from 'lucide-react';
import {
  api,
  extractErrorMessage,
  openAuthenticatedFile,
} from '../services/api';
import {
  DrawPrizeDestination,
  PoolDetail,
  PoolDraw,
  PoolDrawStatus,
} from '../types';
import {
  calculateCombinations,
  formatCompactCurrency,
  formatCurrency,
  parseNumbersInput,
  toDatetimeLocalValue,
} from '../utils/format';
import { AuthenticatedImage } from './AuthenticatedImage';

const DRAW_STATUS_META: Record<
  PoolDrawStatus,
  { label: string; badgeClass: string }
> = {
  SCHEDULED: {
    label: 'Aguardando Sorteio',
    badgeClass:
      'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
  },
  AWAITING_RESULT: {
    label: 'Aguardando Resultado',
    badgeClass:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
  },
  FINISHED: {
    label: 'Encerrado',
    badgeClass:
      'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
};

export type SeriesSection = 'draws' | 'games' | 'tickets' | 'result';

interface SeriesCockpitPanelProps {
  pool: PoolDetail;
  section: SeriesSection;
  selectedDrawId: string | null;
  onSelectDraw: (drawId: string) => void;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function SeriesCockpitPanel({
  pool,
  section,
  selectedDrawId,
  onSelectDraw,
  onRefresh,
  onFeedback,
  onError,
}: SeriesCockpitPanelProps) {
  const draws = pool.draws || [];

  useEffect(() => {
    if (draws.length === 0) return;
    if (!selectedDrawId || !draws.some((d) => d.id === selectedDrawId)) {
      const nextPending = draws.find((d) => d.status !== 'FINISHED');
      onSelectDraw((nextPending || draws[0]).id);
    }
  }, [draws, selectedDrawId, onSelectDraw]);

  const activeDraw = draws.find((d) => d.id === selectedDrawId) || draws[0];
  const activeIndex = activeDraw
    ? draws.findIndex((d) => d.id === activeDraw.id)
    : -1;

  // Novo concurso
  const [showAddDraw, setShowAddDraw] = useState(false);
  const [newRef, setNewRef] = useState('');
  const [newDrawAt, setNewDrawAt] = useState('');
  const [addingDraw, setAddingDraw] = useState(false);

  // Edição do concurso selecionado (dados + resultado/prêmio)
  const [drawRefInput, setDrawRefInput] = useState('');
  const [drawAtInput, setDrawAtInput] = useState('');
  const [estimatedPrizeInput, setEstimatedPrizeInput] = useState('');
  const [wonPrizeInput, setWonPrizeInput] = useState('');
  const [destinationInput, setDestinationInput] =
    useState<DrawPrizeDestination>('WALLET');
  const [notesInput, setNotesInput] = useState('');
  const [savingDraw, setSavingDraw] = useState(false);

  useEffect(() => {
    if (!activeDraw) return;
    setDrawRefInput(activeDraw.drawReference);
    setDrawAtInput(activeDraw.drawAt ? toDatetimeLocalValue(activeDraw.drawAt) : '');
    setEstimatedPrizeInput(
      activeDraw.estimatedPrize !== null && activeDraw.estimatedPrize !== undefined
        ? String(activeDraw.estimatedPrize)
        : '',
    );
    setWonPrizeInput(
      activeDraw.wonPrizeAmount > 0 ? String(activeDraw.wonPrizeAmount) : '',
    );
    setDestinationInput(activeDraw.prizeDestination);
    setNotesInput(activeDraw.resultNotes || '');
  }, [
    activeDraw?.id,
    activeDraw?.drawReference,
    activeDraw?.drawAt,
    activeDraw?.estimatedPrize,
    activeDraw?.status,
    activeDraw?.wonPrizeAmount,
    activeDraw?.prizeDestination,
    activeDraw?.resultNotes,
  ]);

  // Jogos do concurso selecionado
  const [gameLabel, setGameLabel] = useState('');
  const [gameNumbers, setGameNumbers] = useState('');
  const [savingGame, setSavingGame] = useState(false);
  const [copying, setCopying] = useState(false);

  // Bilhetes do concurso selecionado
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketFile, setTicketFile] = useState<File | null>(null);
  const [savingTicket, setSavingTicket] = useState(false);
  const [revertingPrize, setRevertingPrize] = useState(false);

  if (!activeDraw) return null;

  // Financeiro da Série
  const baseBudget = pool.stats.totalQuotasAmount ?? pool.stats.totalRaised;
  const reinvestedTotal = pool.reinvestedPrizeTotal ?? 0;
  const walletPrizeTotal = pool.walletPrizeTotal ?? 0;
  const totalBudget = Number((baseBudget + reinvestedTotal).toFixed(2));
  const totalSpent = pool.totalGamesCost ?? 0;
  const availableBudget = Number((totalBudget - totalSpent).toFixed(2));
  const remainingDrawsCount = draws.filter((d) => d.status !== 'FINISHED').length;
  const suggestedPerDraw =
    remainingDrawsCount > 0 && availableBudget > 0
      ? Number((availableBudget / remainingDrawsCount).toFixed(2))
      : null;

  const drawGames = pool.games.filter((g) => g.drawId === activeDraw.id);
  const drawTickets = pool.tickets.filter((t) => t.drawId === activeDraw.id);

  const prevDrawWithGames =
    activeIndex > 0
      ? [...draws.slice(0, activeIndex)]
          .reverse()
          .find((d) => d.gamesCount > 0) || null
      : null;
  const remainingDrawsAfter = draws.filter(
    (d) => d.sequence > activeDraw.sequence && d.status !== 'FINISHED',
  );

  const ltConfig = pool.lotteryTypeConfig;
  const liveNums = parseNumbersInput(gameNumbers).unique;
  const liveCombinations =
    ltConfig &&
    liveNums.length >= ltConfig.minNumbers &&
    liveNums.length <= ltConfig.maxNumbers
      ? calculateCombinations(liveNums.length, ltConfig.minNumbers)
      : null;
  const liveCost =
    liveCombinations !== null && ltConfig
      ? Number((liveCombinations * ltConfig.betPrice).toFixed(2))
      : null;

  const handleAddDraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRef.trim()) return;
    setAddingDraw(true);
    onError('');
    try {
      const { data } = await api.post<PoolDraw>(`/pools/${pool.id}/draws`, {
        drawReference: newRef.trim(),
        ...(newDrawAt ? { drawAt: new Date(newDrawAt).toISOString() } : {}),
      });
      setNewRef('');
      setNewDrawAt('');
      setShowAddDraw(false);
      await onRefresh();
      if (data?.id) onSelectDraw(data.id);
      onFeedback(`Concurso "${data.drawReference}" adicionado à série.`);
    } catch (err) {
      onError(extractErrorMessage(err, 'Erro ao adicionar concurso.'));
    } finally {
      setAddingDraw(false);
    }
  };

  const handleSaveDraw = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingDraw(true);
    onError('');
    try {
      await api.patch(`/pools/${pool.id}/draws/${activeDraw.id}`, {
        drawReference: drawRefInput.trim() || activeDraw.drawReference,
        drawAt: drawAtInput ? new Date(drawAtInput).toISOString() : null,
        estimatedPrize: estimatedPrizeInput
          ? Number(estimatedPrizeInput.replace(',', '.'))
          : null,
        wonPrizeAmount: wonPrizeInput
          ? Number(wonPrizeInput.replace(',', '.'))
          : 0,
        prizeDestination: destinationInput,
        resultNotes: notesInput.trim() || null,
      });
      await onRefresh();
      onFeedback(
        `Concurso #${activeDraw.sequence} (${drawRefInput.trim() || activeDraw.drawReference}) salvo com sucesso.`,
      );
    } catch (err) {
      onError(extractErrorMessage(err, 'Erro ao salvar concurso.'));
    } finally {
      setSavingDraw(false);
    }
  };

  const handleDeleteDraw = async () => {
    if (
      !window.confirm(
        `Excluir o concurso #${activeDraw.sequence} (${activeDraw.drawReference}) e seus jogos/bilhetes?`,
      )
    ) {
      return;
    }
    setSavingDraw(true);
    onError('');
    try {
      await api.delete(`/pools/${pool.id}/draws/${activeDraw.id}`);
      await onRefresh();
      onFeedback(`Concurso #${activeDraw.sequence} excluído.`);
    } catch (err) {
      onError(extractErrorMessage(err, 'Erro ao excluir concurso.'));
    } finally {
      setSavingDraw(false);
    }
  };

  const handleAddGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gameNumbers.trim()) return;
    setSavingGame(true);
    onError('');
    try {
      await api.post(`/pools/${pool.id}/games`, {
        label:
          gameLabel.trim() ||
          `Jogo ${String(drawGames.length + 1).padStart(2, '0')}`,
        numbers: gameNumbers,
        drawId: activeDraw.id,
      });
      setGameLabel('');
      setGameNumbers('');
      await onRefresh();
      onFeedback(`Jogo adicionado ao concurso #${activeDraw.sequence}.`);
    } catch (err) {
      onError(extractErrorMessage(err, 'Erro ao cadastrar jogo.'));
    } finally {
      setSavingGame(false);
    }
  };

  const handleRemoveGame = async (gameId: string) => {
    if (!window.confirm('Remover este jogo?')) return;
    onError('');
    try {
      await api.delete(`/pools/${pool.id}/games/${gameId}`);
      await onRefresh();
    } catch (err) {
      onError(extractErrorMessage(err, 'Erro ao remover jogo.'));
    }
  };

  const handleTeimosinha = async (
    sourceDrawId: string,
    targetDrawId: string,
    targetMode: 'SINGLE' | 'ALL_REMAINING',
  ) => {
    setCopying(true);
    onError('');
    try {
      const { data } = await api.post<{ message: string }>(
        `/pools/${pool.id}/draws/${targetDrawId}/copy-games`,
        { sourceDrawId, targetMode },
      );
      await onRefresh();
      onFeedback(data.message || 'Teimosinha aplicada com sucesso.');
    } catch (err) {
      onError(extractErrorMessage(err, 'Erro ao aplicar Teimosinha.'));
    } finally {
      setCopying(false);
    }
  };

  const handleUploadTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketFile) return;
    setSavingTicket(true);
    onError('');
    try {
      const formData = new FormData();
      formData.append('title', ticketTitle.trim() || ticketFile.name);
      formData.append('drawId', activeDraw.id);
      formData.append('file', ticketFile);
      await api.post(`/pools/${pool.id}/tickets`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setTicketTitle('');
      setTicketFile(null);
      await onRefresh();
      onFeedback(`Bilhete anexado ao concurso #${activeDraw.sequence}.`);
    } catch (err) {
      onError(extractErrorMessage(err, 'Erro ao enviar bilhete.'));
    } finally {
      setSavingTicket(false);
    }
  };

  const handleRemoveTicket = async (ticketId: string) => {
    onError('');
    try {
      await api.delete(`/pools/${pool.id}/tickets/${ticketId}`);
      await onRefresh();
    } catch (err) {
      onError(extractErrorMessage(err, 'Erro ao remover bilhete.'));
    }
  };

  const handleRevertDrawPrize = async () => {
    const isPrematurelyFinished =
      activeDraw.status === 'FINISHED' &&
      activeDraw.drawnNumbersList.length === 0;
    const msg = isPrematurelyFinished
      ? `Desfazer o lançamento do Concurso #${activeDraw.sequence} (${activeDraw.drawReference})? O prêmio será zerado, removido da carteira dos participantes e o concurso voltará para "Aguardando Sorteio" / "Aguardando Resultado".`
      : `Estornar e zerar o prêmio de ${formatCurrency(activeDraw.wonPrizeAmount)} do Concurso #${activeDraw.sequence} (${activeDraw.drawReference})? O saldo será removido da carteira dos participantes (e saques ainda pendentes serão cancelados).`;
    if (!window.confirm(msg)) return;
    setRevertingPrize(true);
    onError('');
    try {
      const { data } = await api.post<{ message: string }>(
        `/pools/${pool.id}/revert-prize`,
        { drawId: activeDraw.id },
      );
      await onRefresh();
      onFeedback(data?.message || 'Prêmio estornado com sucesso.');
    } catch (err) {
      onError(
        extractErrorMessage(err, 'Erro ao estornar prêmio deste concurso.'),
      );
    } finally {
      setRevertingPrize(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Resumo contextual no topo conforme a aba */}
      {section === 'draws' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Caixa Total da Série
            </p>
            <p className="mt-1 font-display text-lg font-extrabold text-slate-900 dark:text-white">
              {formatCurrency(totalBudget)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {formatCurrency(baseBudget)} arrecadado
              {reinvestedTotal > 0
                ? ` + ${formatCurrency(reinvestedTotal)} reinvestido`
                : ''}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Gasto em Jogos
            </p>
            <p className="mt-1 font-display text-lg font-extrabold text-amber-700 dark:text-gold-300">
              {formatCurrency(totalSpent)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {pool.games.length} jogo(s) em {draws.length} concurso(s)
            </p>
          </div>

          <div
            className={`rounded-2xl border p-4 shadow-sm dark:shadow-none ${
              availableBudget >= 0
                ? 'border-brand-200 bg-brand-50/70 dark:border-brand-500/30 dark:bg-brand-500/10'
                : 'border-rose-200 bg-rose-50/70 dark:border-rose-500/30 dark:bg-rose-500/10'
            }`}
          >
            <p className="text-[11px] font-bold uppercase tracking-wide text-brand-800 dark:text-brand-300">
              Saldo Livre Disponível
            </p>
            <p
              className={`mt-1 font-display text-lg font-extrabold ${
                availableBudget >= 0
                  ? 'text-brand-700 dark:text-brand-300'
                  : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {formatCurrency(availableBudget)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              {suggestedPerDraw !== null
                ? `Ref.: ≈ ${formatCurrency(suggestedPerDraw)} / concurso restante`
                : `${remainingDrawsCount} concurso(s) restante(s)`}
            </p>
          </div>

          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 shadow-sm dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:shadow-none">
            <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-indigo-800 dark:text-indigo-300">
              <Wallet className="h-3.5 w-3.5" />
              Prêmios p/ Carteira
            </p>
            <p className="mt-1 font-display text-lg font-extrabold text-indigo-700 dark:text-indigo-300">
              {formatCurrency(walletPrizeTotal)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              {pool.completedDrawsCount ?? 0} de {draws.length} concluído(s)
            </p>
          </div>
        </div>
      )}

      {section === 'games' && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Caixa Total p/ Jogos
            </p>
            <p className="mt-0.5 font-display text-base font-extrabold text-slate-900 dark:text-white">
              {formatCurrency(totalBudget)}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {formatCurrency(baseBudget)} arrecadado
              {reinvestedTotal > 0
                ? ` + ${formatCurrency(reinvestedTotal)} reinvestido`
                : ''}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Gasto Total na Série
            </p>
            <p className="mt-0.5 font-display text-base font-extrabold text-amber-700 dark:text-gold-300">
              {formatCurrency(totalSpent)}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {pool.games.length} jogo(s) no total
            </p>
          </div>
          <div
            className={`rounded-2xl border px-4 py-3 shadow-sm dark:shadow-none ${
              availableBudget >= 0
                ? 'border-brand-200 bg-brand-50/70 dark:border-brand-500/30 dark:bg-brand-500/10'
                : 'border-rose-200 bg-rose-50/70 dark:border-rose-500/30 dark:bg-rose-500/10'
            }`}
          >
            <p className="text-[11px] font-bold uppercase tracking-wide text-brand-800 dark:text-brand-300">
              Saldo Livre Disponível
            </p>
            <p
              className={`mt-0.5 font-display text-base font-extrabold ${
                availableBudget >= 0
                  ? 'text-brand-700 dark:text-brand-300'
                  : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {formatCurrency(availableBudget)}
            </p>
            <p className="text-[10px] text-slate-600 dark:text-slate-400">
              {suggestedPerDraw !== null
                ? `Ref.: ≈ ${formatCurrency(suggestedPerDraw)} / concurso restante`
                : `${remainingDrawsCount} concurso(s) restante(s)`}
            </p>
          </div>
        </div>
      )}

      {section === 'result' && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Progresso da Série
            </p>
            <p className="mt-0.5 font-display text-base font-extrabold text-slate-900 dark:text-white">
              {pool.completedDrawsCount ?? 0} de {draws.length} concursos
            </p>
          </div>
          <div className="rounded-2xl border border-brand-200 bg-brand-50/70 px-4 py-3 shadow-sm dark:border-brand-500/30 dark:bg-brand-500/10 dark:shadow-none">
            <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-brand-800 dark:text-brand-300">
              <Wallet className="h-3.5 w-3.5" />
              Prêmios p/ Carteira (Rateio)
            </p>
            <p className="mt-0.5 font-display text-base font-extrabold text-brand-700 dark:text-brand-300">
              {formatCurrency(walletPrizeTotal)}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 shadow-sm dark:border-gold-500/30 dark:bg-gold-500/10 dark:shadow-none">
            <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-gold-300">
              <RefreshCw className="h-3.5 w-3.5" />
              Reinvestido no Caixa
            </p>
            <p className="mt-0.5 font-display text-base font-extrabold text-amber-700 dark:text-gold-300">
              {formatCurrency(reinvestedTotal)}
            </p>
          </div>
        </div>
      )}

      {/* Seletor de Concursos (presente em todas as abas da Série) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-slate-800 dark:text-white">
              Selecione o Concurso da Série
            </h3>
          </div>
          {section === 'draws' && (
            <button
              type="button"
              onClick={() => setShowAddDraw((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Novo Concurso
            </button>
          )}
        </div>

        {section === 'draws' && showAddDraw && (
          <form
            onSubmit={handleAddDraw}
            className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 dark:border-indigo-500/30 dark:bg-indigo-500/10"
          >
            <input
              type="text"
              required
              value={newRef}
              onChange={(e) => setNewRef(e.target.value)}
              placeholder={`Referência do #${draws.length + 1} (ex: 3110)`}
              className="min-w-[180px] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <input
              type="datetime-local"
              value={newDrawAt}
              onChange={(e) => setNewDrawAt(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="submit"
              disabled={addingDraw}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {addingDraw ? 'Adicionando...' : 'Adicionar'}
            </button>
          </form>
        )}

        <div className="flex flex-wrap gap-2">
          {draws.map((d) => {
            const isSelected = d.id === activeDraw.id;
            const isNextActive =
              d.status !== 'FINISHED' &&
              draws.find((x) => x.status !== 'FINISHED')?.id === d.id;
            const pillCount =
              section === 'games'
                ? d.gamesCount
                : section === 'tickets'
                  ? d.ticketsCount
                  : null;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onSelectDraw(d.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm dark:border-indigo-400 dark:bg-indigo-500 dark:text-slate-950'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-300'
                }`}
              >
                <span>
                  #{d.sequence} • {d.drawReference}
                </span>
                {pillCount !== null && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                      isSelected
                        ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                        : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {pillCount}
                  </span>
                )}
                {d.status === 'FINISHED' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : isNextActive ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                      isSelected
                        ? 'bg-white/25 text-white dark:bg-slate-950/20 dark:text-slate-950'
                        : 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300'
                    }`}
                  >
                    Atual
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      {/* Conteúdo específico da aba selecionada */}
      <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-xl bg-indigo-600 px-3 py-1 text-xs font-extrabold text-white dark:bg-indigo-500 dark:text-slate-950">
              Concurso #{activeDraw.sequence}
            </span>
            <h4 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
              {activeDraw.drawReference}
            </h4>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${DRAW_STATUS_META[activeDraw.status].badgeClass}`}
            >
              {DRAW_STATUS_META[activeDraw.status].label}
            </span>
            {activeDraw.estimatedPrize && activeDraw.estimatedPrize > 0 && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800 dark:bg-gold-500/20 dark:text-gold-300">
                Prêmio est.: {formatCompactCurrency(activeDraw.estimatedPrize)}
              </span>
            )}
          </div>
          {section === 'draws' && draws.length > 1 && (
            <button
              type="button"
              disabled={savingDraw}
              onClick={handleDeleteDraw}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir concurso
            </button>
          )}
        </div>

        {/* ABA: CONCURSOS DA SÉRIE (Dados do Concurso) */}
        {section === 'draws' && (
          <form onSubmit={handleSaveDraw} className="space-y-4">
            <div className="grid items-end gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block whitespace-nowrap text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Concurso / Referência
                </label>
                <input
                  type="text"
                  value={drawRefInput}
                  onChange={(e) => setDrawRefInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 whitespace-nowrap text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  <Calendar className="h-3 w-3" />
                  Data / Hora do Sorteio
                </label>
                <input
                  type="datetime-local"
                  value={drawAtInput}
                  onChange={(e) => setDrawAtInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block whitespace-nowrap text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Prêmio Estimado (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Ex: 50000000"
                  value={estimatedPrizeInput}
                  onChange={(e) => setEstimatedPrizeInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Status automático: <strong>Aguardando Sorteio</strong> até a data
                do sorteio → <strong>Aguardando Resultado</strong> →{' '}
                <strong>Encerrado</strong> após o resultado.
              </p>
              <button
                type="submit"
                disabled={savingDraw}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-500 disabled:opacity-50 dark:bg-brand-500 dark:text-slate-950"
              >
                <Save className="h-3.5 w-3.5" />
                {savingDraw ? 'Salvando...' : 'Salvar Dados do Concurso'}
              </button>
            </div>
          </form>
        )}

        {/* ABA: RESULTADO E EVENTUAL PRÊMIO */}
        {section === 'result' && (
          <form onSubmit={handleSaveDraw} className="space-y-4">
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4 dark:border-gold-500/25 dark:bg-gold-500/5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-800 dark:text-gold-300">
                  <Trophy className="h-3.5 w-3.5" />
                  Resultado &amp; Eventual Prêmio — Concurso #{activeDraw.sequence}
                </span>
                <Link
                  to="/resultados"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 underline hover:text-amber-600 dark:text-gold-300"
                >
                  Lançar dezenas na Central de Resultados
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>

              {activeDraw.drawnNumbersList.length > 0 ? (
                <div className="mb-3 flex flex-wrap items-center gap-1.5">
                  {activeDraw.drawnNumbersList.map((n) => (
                    <span
                      key={n}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-600 font-display text-xs font-extrabold text-slate-950 shadow-sm"
                    >
                      {n}
                    </span>
                  ))}
                  {activeDraw.bestHitsCount !== null &&
                    activeDraw.bestHitsCount !== undefined && (
                      <span className="ml-2 rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-bold text-brand-800 dark:bg-brand-500/20 dark:text-brand-300">
                        Melhor acerto: {activeDraw.bestHitsCount}
                      </span>
                    )}
                </div>
              ) : (
                <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">
                  As dezenas sorteadas serão puxadas automaticamente quando o
                  concurso <strong>{drawRefInput || activeDraw.drawReference}</strong>{' '}
                  for cadastrado na Central de Resultados.
                </p>
              )}

              <div className="grid items-end gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block whitespace-nowrap text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400">
                    Prêmio Ganho (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0,00"
                    value={wonPrizeInput}
                    onChange={(e) => setWonPrizeInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block whitespace-nowrap text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400">
                    Destino do Prêmio deste Concurso
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDestinationInput('WALLET')}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        destinationInput === 'WALLET'
                          ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                          : 'border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400'
                      }`}
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Liberar p/ Carteira
                    </button>
                    <button
                      type="button"
                      onClick={() => setDestinationInput('REINVEST')}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        destinationInput === 'REINVEST'
                          ? 'border-amber-500 bg-amber-100 text-amber-900 dark:border-gold-400/60 dark:bg-gold-500/15 dark:text-gold-200'
                          : 'border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400'
                      }`}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Reinvestir no Caixa
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Observação deste concurso (opcional)"
                  className="min-w-[200px] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={savingDraw || revertingPrize}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-500 disabled:opacity-50 dark:bg-brand-500 dark:text-slate-950"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingDraw ? 'Salvando...' : 'Salvar Resultado / Prêmio'}
                </button>
                {(activeDraw.wonPrizeAmount > 0 ||
                  (activeDraw.status === 'FINISHED' &&
                    activeDraw.drawnNumbersList.length === 0)) && (
                  <button
                    type="button"
                    disabled={savingDraw || revertingPrize}
                    onClick={handleRevertDrawPrize}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {revertingPrize
                      ? 'Estornando...'
                      : activeDraw.drawnNumbersList.length === 0
                        ? 'Estornar e Reabrir Concurso'
                        : 'Estornar / Zerar Prêmio'}
                  </button>
                )}
              </div>
            </div>
          </form>
        )}

        {/* ABA: JOGOS DO CONCURSO */}
        {section === 'games' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h5 className="flex items-center gap-1.5 font-display text-sm font-extrabold text-slate-900 dark:text-white">
              <Sparkles className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              Jogos do Concurso #{activeDraw.sequence} ({drawGames.length})
              {activeDraw.gamesCost !== null &&
                activeDraw.gamesCost !== undefined && (
                  <span className="ml-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-gold-500/15 dark:text-gold-300">
                    {formatCurrency(activeDraw.gamesCost)}
                  </span>
                )}
            </h5>
            <div className="flex flex-wrap items-center gap-2">
              {prevDrawWithGames && activeDraw.status !== 'FINISHED' && (
                <button
                  type="button"
                  disabled={copying}
                  onClick={() =>
                    handleTeimosinha(
                      prevDrawWithGames.id,
                      activeDraw.id,
                      'SINGLE',
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:text-indigo-300"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Teimosinha: repetir do #{prevDrawWithGames.sequence}
                </button>
              )}
              {drawGames.length > 0 && remainingDrawsAfter.length > 0 && (
                <button
                  type="button"
                  disabled={copying}
                  onClick={() => {
                    if (
                      !window.confirm(
                        `Replicar os ${drawGames.length} jogo(s) deste concurso para os próximos ${remainingDrawsAfter.length} concurso(s) pendentes?`,
                      )
                    ) {
                      return;
                    }
                    handleTeimosinha(
                      activeDraw.id,
                      remainingDrawsAfter[0].id,
                      'ALL_REMAINING',
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50 dark:border-gold-500/35 dark:bg-gold-500/15 dark:text-gold-300"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Replicar p/ {remainingDrawsAfter.length} restantes
                </button>
              )}
            </div>
          </div>

          <form
            onSubmit={handleAddGame}
            className="grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/70 sm:grid-cols-12"
          >
            <input
              type="text"
              value={gameLabel}
              onChange={(e) => setGameLabel(e.target.value)}
              placeholder={`Jogo ${String(drawGames.length + 1).padStart(2, '0')}`}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:col-span-3"
            />
            <input
              type="text"
              required
              value={gameNumbers}
              onChange={(e) => setGameNumbers(e.target.value)}
              placeholder="Dezenas (ex: 04 12 23 35 48 59)"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:col-span-6"
            />
            <button
              type="submit"
              disabled={savingGame}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-50 dark:bg-brand-500 dark:text-slate-950 sm:col-span-3"
            >
              <Plus className="h-3.5 w-3.5" />
              {savingGame ? 'Salvando...' : 'Adicionar Jogo'}
            </button>
            {liveCost !== null && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:col-span-12">
                {liveNums.length} dezenas • Custo estimado:{' '}
                <strong>{formatCurrency(liveCost)}</strong> • Saldo após este
                jogo:{' '}
                <strong
                  className={
                    availableBudget - liveCost >= 0
                      ? 'text-brand-700 dark:text-brand-300'
                      : 'text-rose-600 dark:text-rose-400'
                  }
                >
                  {formatCurrency(availableBudget - liveCost)}
                </strong>
              </p>
            )}
          </form>

          {drawGames.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 py-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Nenhum jogo cadastrado neste concurso. Cadastre novas dezenas acima
              ou clique em <strong>Teimosinha</strong> para repetir de outro
              concurso.
            </p>
          ) : (
            <div className="space-y-2">
              {drawGames.map((game) => {
                const balls =
                  game.numbersList && game.numbersList.length > 0
                    ? game.numbersList
                    : game.numbers.split(/[\s,;|-]+/).filter(Boolean);
                const hasResult = activeDraw.drawnNumbersList.length > 0;
                const matchedSet = new Set(game.matchedNumbers || []);
                return (
                  <div
                    key={game.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        {game.label}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {balls.map((num, idx) => (
                          <span
                            key={`${game.id}-${idx}`}
                            className={
                              !hasResult
                                ? 'inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-[11px] font-extrabold text-white dark:bg-brand-500 dark:text-slate-950'
                                : matchedSet.has(num)
                                  ? 'inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-[11px] font-extrabold text-white ring-2 ring-amber-400'
                                  : 'inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-slate-200/70 text-[11px] font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-900'
                            }
                          >
                            {num}
                          </span>
                        ))}
                      </div>
                      {game.gameCost !== null && game.gameCost !== undefined && (
                        <span className="text-[11px] font-semibold text-amber-700 dark:text-gold-300">
                          {formatCurrency(game.gameCost)}
                        </span>
                      )}
                      {hasResult && (
                        <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-800 dark:bg-brand-500/20 dark:text-brand-300">
                          {game.hitsCount ?? 0} acerto(s)
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveGame(game.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}

        {/* ABA: BILHETES DO CONCURSO */}
        {section === 'tickets' && (
        <div className="space-y-3">
          <h5 className="flex items-center gap-1.5 font-display text-sm font-extrabold text-slate-900 dark:text-white">
            <FileImage className="h-4 w-4 text-amber-600 dark:text-gold-400" />
            Bilhetes do Concurso #{activeDraw.sequence} ({drawTickets.length})
          </h5>
          <form
            onSubmit={handleUploadTicket}
            className="grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/70 sm:grid-cols-12"
          >
            <input
              type="text"
              value={ticketTitle}
              onChange={(e) => setTicketTitle(e.target.value)}
              placeholder="Título do bilhete (opcional)"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:col-span-5"
            />
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,image/jpeg,image/png,image/webp,image/gif,application/pdf"
              required
              onChange={(e) => setTicketFile(e.target.files?.[0] || null)}
              className="rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 sm:col-span-4"
            />
            <button
              type="submit"
              disabled={savingTicket || !ticketFile}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-white hover:bg-amber-400 disabled:opacity-50 dark:bg-gold-500 dark:text-slate-950 sm:col-span-3"
            >
              <Upload className="h-3.5 w-3.5" />
              {savingTicket ? 'Enviando...' : 'Anexar Bilhete'}
            </button>
          </form>

          {drawTickets.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 py-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Nenhum bilhete anexado para este concurso ainda.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              {drawTickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/80"
                >
                  {ticket.mimeType.startsWith('image/') && (
                    <button
                      type="button"
                      onClick={() => openAuthenticatedFile(ticket.fileUrl)}
                      className="block w-full"
                    >
                      <AuthenticatedImage
                        filePath={ticket.fileUrl}
                        alt={ticket.title}
                        className="h-28 w-full object-cover"
                      />
                    </button>
                  )}
                  <div className="flex items-center justify-between gap-2 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => openAuthenticatedFile(ticket.fileUrl)}
                      className="truncate text-xs font-semibold text-slate-700 hover:underline dark:text-slate-200"
                    >
                      {ticket.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveTicket(ticket.id)}
                      className="rounded p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        )}
      </section>
    </div>
  );
}
