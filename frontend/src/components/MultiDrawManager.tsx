import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Copy,
  Layers,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Trophy,
  Wallet,
} from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import {
  DrawPrizeDestination,
  PoolDetail,
  PoolDraw,
  PoolDrawStatus,
} from '../types';
import {
  formatCurrency,
  formatDateTime,
  toDatetimeLocalValue,
} from '../utils/format';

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

interface MultiDrawSelectorBarProps {
  pool: PoolDetail;
  selectedDrawId: string | null;
  onSelectDraw: (drawId: string | null) => void;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
  mode: 'games' | 'tickets';
}

export function MultiDrawSelectorBar({
  pool,
  selectedDrawId,
  onSelectDraw,
  onRefresh,
  onFeedback,
  onError,
  mode,
}: MultiDrawSelectorBarProps) {
  const draws = pool.draws || [];
  const [addingDraw, setAddingDraw] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newRef, setNewRef] = useState('');
  const [newDrawAt, setNewDrawAt] = useState('');
  const [copying, setCopying] = useState(false);

  const selectedDraw = draws.find((d) => d.id === selectedDrawId) || null;
  const selectedIndex = selectedDraw
    ? draws.findIndex((d) => d.id === selectedDraw.id)
    : -1;
  const prevDrawWithGames =
    selectedIndex > 0
      ? [...draws.slice(0, selectedIndex)]
          .reverse()
          .find((d) => d.gamesCount > 0) || null
      : null;
  const remainingDrawsAfterSelected =
    selectedDraw && selectedIndex >= 0
      ? draws.filter(
          (d) => d.sequence > selectedDraw.sequence && d.status !== 'FINISHED',
        )
      : [];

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
      setShowAddForm(false);
      await onRefresh();
      if (data?.id) onSelectDraw(data.id);
      onFeedback(`Concurso "${data.drawReference}" adicionado à série.`);
    } catch (err) {
      onError(extractErrorMessage(err, 'Erro ao adicionar concurso.'));
    } finally {
      setAddingDraw(false);
    }
  };

  const handleCopyGames = async (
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
      onFeedback(data.message || 'Jogos copiados no modo Teimosinha.');
    } catch (err) {
      onError(extractErrorMessage(err, 'Erro ao aplicar Teimosinha.'));
    } finally {
      setCopying(false);
    }
  };

  if (draws.length === 0) {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-950/50">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <Layers className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          <span>
            Bolão de concurso único ({pool.drawReference}). Quer jogar o saldo
            em mais concursos?
          </span>
        </div>
        {!showAddForm ? (
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-brand-300 bg-white px-2.5 py-1 text-xs font-bold text-brand-700 hover:bg-brand-50 dark:border-brand-500/30 dark:bg-slate-900 dark:text-brand-300 dark:hover:bg-brand-500/10"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar próximo concurso
          </button>
        ) : (
          <form
            onSubmit={handleAddDraw}
            className="mt-2 flex w-full flex-wrap items-center gap-2"
          >
            <input
              type="text"
              required
              value={newRef}
              onChange={(e) => setNewRef(e.target.value)}
              placeholder="Ref. do 2º concurso (ex: 3101)"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <input
              type="datetime-local"
              value={newDrawAt}
              onChange={(e) => setNewDrawAt(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={addingDraw}
              className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-50"
            >
              {addingDraw ? 'Salvando...' : 'Criar Série'}
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400"
            >
              Cancelar
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="mb-5 rounded-2xl border border-brand-200/80 bg-brand-50/40 p-4 dark:border-brand-500/25 dark:bg-brand-500/5">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          <span className="text-xs font-extrabold uppercase tracking-wide text-brand-800 dark:text-brand-300">
            Série Multi-Concurso ({pool.completedDrawsCount ?? 0}/{draws.length}{' '}
            concluídos)
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-lg border border-brand-300 bg-white px-2.5 py-1 text-[11px] font-bold text-brand-700 hover:bg-brand-50 dark:border-brand-500/30 dark:bg-slate-900 dark:text-brand-300"
        >
          <Plus className="h-3 w-3" />
          Adicionar Concurso
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddDraw}
          className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900"
        >
          <input
            type="text"
            required
            value={newRef}
            onChange={(e) => setNewRef(e.target.value)}
            placeholder={`Ref. do concurso #${draws.length + 1} (ex: 3105)`}
            className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <input
            type="datetime-local"
            value={newDrawAt}
            onChange={(e) => setNewDrawAt(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <button
            type="submit"
            disabled={addingDraw}
            className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-50"
          >
            {addingDraw ? 'Adicionando...' : 'Salvar'}
          </button>
        </form>
      )}

      {/* Pills dos concursos */}
      <div className="flex flex-wrap gap-1.5">
        {draws.map((d) => {
          const isSelected = selectedDrawId === d.id;
          const count = mode === 'games' ? d.gamesCount : d.ticketsCount;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => onSelectDraw(d.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                isSelected
                  ? 'border-brand-600 bg-brand-600 text-white shadow-sm dark:border-brand-400 dark:bg-brand-500 dark:text-slate-950'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <span>
                #{d.sequence} • {d.drawReference}
              </span>
              {d.status === 'FINISHED' && (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 opacity-85" />
              )}
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                  isSelected
                    ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onSelectDraw(null)}
          className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            selectedDrawId === null
              ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
              : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
          }`}
        >
          Todos
        </button>
      </div>

      {/* Info e botões Teimosinha para o concurso selecionado */}
      {selectedDraw && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-brand-200/70 pt-3 dark:border-brand-500/20">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-bold text-slate-900 dark:text-white">
              Concurso #{selectedDraw.sequence} ({selectedDraw.drawReference})
            </span>
            {selectedDraw.drawAt && (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <Calendar className="h-3 w-3" />
                {formatDateTime(selectedDraw.drawAt)}
              </span>
            )}
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${DRAW_STATUS_META[selectedDraw.status].badgeClass}`}
            >
              {DRAW_STATUS_META[selectedDraw.status].label}
            </span>
            {mode === 'games' &&
              selectedDraw.gamesCost !== null &&
              selectedDraw.gamesCost !== undefined && (
                <span className="text-[11px] font-semibold text-amber-700 dark:text-gold-300">
                  • Custo nesta rodada: {formatCurrency(selectedDraw.gamesCost)}
                </span>
              )}
          </div>

          {mode === 'games' && (
            <div className="flex flex-wrap items-center gap-2">
              {prevDrawWithGames && selectedDraw.status !== 'FINISHED' && (
                <button
                  type="button"
                  disabled={copying}
                  onClick={() =>
                    handleCopyGames(
                      prevDrawWithGames.id,
                      selectedDraw.id,
                      'SINGLE',
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:text-indigo-300"
                >
                  <Copy className="h-3 w-3" />
                  Teimosinha: repetir do #{prevDrawWithGames.sequence}
                </button>
              )}
              {selectedDraw.gamesCount > 0 &&
                remainingDrawsAfterSelected.length > 0 && (
                  <button
                    type="button"
                    disabled={copying}
                    onClick={() => {
                      if (
                        !window.confirm(
                          `Repetir os ${selectedDraw.gamesCount} jogo(s) do concurso #${selectedDraw.sequence} para os próximos ${remainingDrawsAfterSelected.length} concurso(s) pendentes?`,
                        )
                      ) {
                        return;
                      }
                      handleCopyGames(
                        selectedDraw.id,
                        remainingDrawsAfterSelected[0].id,
                        'ALL_REMAINING',
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50 dark:border-gold-500/35 dark:bg-gold-500/15 dark:text-gold-300"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Teimosinha p/ todos os {remainingDrawsAfterSelected.length}{' '}
                    restantes
                  </button>
                )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface MultiDrawResultsPanelProps {
  pool: PoolDetail;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function MultiDrawResultsPanel({
  pool,
  onRefresh,
  onFeedback,
  onError,
}: MultiDrawResultsPanelProps) {
  const draws = pool.draws || [];
  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        drawReference: string;
        drawAt: string;
        status: PoolDrawStatus;
        wonPrizeAmount: string;
        prizeDestination: DrawPrizeDestination;
        resultNotes: string;
      }
    >
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const getDraft = (d: PoolDraw) =>
    drafts[d.id] || {
      drawReference: d.drawReference,
      drawAt: d.drawAt ? toDatetimeLocalValue(d.drawAt) : '',
      status: d.status,
      wonPrizeAmount: d.wonPrizeAmount > 0 ? String(d.wonPrizeAmount) : '',
      prizeDestination: d.prizeDestination,
      resultNotes: d.resultNotes || '',
    };

  const setField = (
    d: PoolDraw,
    patch: Partial<{
      drawReference: string;
      drawAt: string;
      status: PoolDrawStatus;
      wonPrizeAmount: string;
      prizeDestination: DrawPrizeDestination;
      resultNotes: string;
    }>,
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [d.id]: { ...getDraft(d), ...patch },
    }));
  };

  const handleSaveDraw = async (d: PoolDraw) => {
    const draft = getDraft(d);
    setSavingId(d.id);
    onError('');
    try {
      await api.patch(`/pools/${pool.id}/draws/${d.id}`, {
        drawReference: draft.drawReference.trim() || d.drawReference,
        drawAt: draft.drawAt ? new Date(draft.drawAt).toISOString() : null,
        status: draft.status,
        wonPrizeAmount: draft.wonPrizeAmount
          ? Number(draft.wonPrizeAmount.replace(',', '.'))
          : 0,
        prizeDestination: draft.prizeDestination,
        resultNotes: draft.resultNotes.trim() || null,
      });
      await onRefresh();
      onFeedback(
        `Concurso #${d.sequence} (${draft.drawReference}) atualizado com sucesso.`,
      );
    } catch (err) {
      onError(extractErrorMessage(err, 'Erro ao salvar concurso.'));
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteDraw = async (d: PoolDraw) => {
    if (
      !window.confirm(
        `Excluir o concurso #${d.sequence} (${d.drawReference}) e seus jogos/bilhetes vinculados?`,
      )
    ) {
      return;
    }
    setSavingId(d.id);
    onError('');
    try {
      await api.delete(`/pools/${pool.id}/draws/${d.id}`);
      await onRefresh();
      onFeedback(`Concurso #${d.sequence} removido.`);
    } catch (err) {
      onError(extractErrorMessage(err, 'Erro ao excluir concurso.'));
    } finally {
      setSavingId(null);
    }
  };

  const walletTotal = pool.walletPrizeTotal ?? 0;
  const reinvestedTotal = pool.reinvestedPrizeTotal ?? 0;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/70">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Progresso da Série
          </p>
          <p className="mt-1 font-display text-lg font-extrabold text-slate-900 dark:text-white">
            {pool.completedDrawsCount ?? 0} de {draws.length} concursos
          </p>
        </div>
        <div className="rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-3 dark:border-brand-500/30 dark:bg-brand-500/10">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand-800 dark:text-brand-300">
            <Wallet className="h-3.5 w-3.5" />
            Prêmios p/ Carteira (Rateio)
          </p>
          <p className="mt-1 font-display text-lg font-extrabold text-brand-700 dark:text-brand-300">
            {formatCurrency(walletTotal)}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 dark:border-gold-500/30 dark:bg-gold-500/10">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:text-gold-300">
            <RefreshCw className="h-3.5 w-3.5" />
            Reinvestido no Caixa
          </p>
          <p className="mt-1 font-display text-lg font-extrabold text-amber-700 dark:text-gold-300">
            {formatCurrency(reinvestedTotal)}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {draws.map((d) => {
          const draft = getDraft(d);
          const isSaving = savingId === d.id;
          return (
            <div
              key={d.id}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 text-xs font-extrabold text-white dark:bg-slate-100 dark:text-slate-950">
                    Concurso #{d.sequence}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${DRAW_STATUS_META[d.status].badgeClass}`}
                  >
                    {DRAW_STATUS_META[d.status].label}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {d.gamesCount} jogo(s) • {d.ticketsCount} bilhete(s)
                  </span>
                  {d.bestHitsCount !== null && d.bestHitsCount !== undefined && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-gold-500/20 dark:text-gold-300">
                      <Trophy className="h-3 w-3" />
                      Melhor acerto: {d.bestHitsCount}
                    </span>
                  )}
                </div>
                {draws.length > 1 && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleDeleteDraw(d)}
                    title="Excluir concurso"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              {d.drawnNumbersList.length > 0 ? (
                <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-brand-200/80 bg-brand-50/60 px-3 py-2 dark:border-brand-500/25 dark:bg-brand-500/10">
                  <span className="mr-1 text-[11px] font-bold uppercase text-brand-800 dark:text-brand-300">
                    Dezenas sorteadas:
                  </span>
                  {d.drawnNumbersList.map((n) => (
                    <span
                      key={n}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-[11px] font-extrabold text-white dark:bg-brand-500 dark:text-slate-950"
                    >
                      {n}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">
                  Dezenas ainda não lançadas na Central de Resultados para a
                  referência <strong>{draft.drawReference}</strong>.
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Referência / Concurso
                  </label>
                  <input
                    type="text"
                    value={draft.drawReference}
                    onChange={(e) =>
                      setField(d, { drawReference: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Data / Hora do Sorteio
                  </label>
                  <input
                    type="datetime-local"
                    value={draft.drawAt}
                    onChange={(e) => setField(d, { drawAt: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Status do Concurso
                  </label>
                  <select
                    value={draft.status}
                    onChange={(e) =>
                      setField(d, { status: e.target.value as PoolDrawStatus })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="SCHEDULED">Agendado</option>
                    <option value="AWAITING_RESULT">Aguardando Resultado</option>
                    <option value="FINISHED">Finalizado</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Prêmio Ganho neste Concurso (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0,00"
                    value={draft.wonPrizeAmount}
                    onChange={(e) =>
                      setField(d, { wonPrizeAmount: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Destino do Prêmio deste Concurso
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setField(d, { prizeDestination: 'WALLET' })
                      }
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        draft.prizeDestination === 'WALLET'
                          ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                          : 'border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                      }`}
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Liberar p/ Carteira
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setField(d, { prizeDestination: 'REINVEST' })
                      }
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        draft.prizeDestination === 'REINVEST'
                          ? 'border-amber-500 bg-amber-50 text-amber-800 dark:border-gold-400/60 dark:bg-gold-500/15 dark:text-gold-200'
                          : 'border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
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
                  value={draft.resultNotes}
                  onChange={(e) => setField(d, { resultNotes: e.target.value })}
                  placeholder="Observações deste concurso (ex: 1 Quadra reinvestida no próximo sorteio)"
                  className="min-w-[200px] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSaveDraw(d)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-500 disabled:opacity-50 dark:bg-brand-500 dark:text-slate-950"
                >
                  <Save className="h-3.5 w-3.5" />
                  {isSaving ? 'Salvando...' : 'Salvar Concurso'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
