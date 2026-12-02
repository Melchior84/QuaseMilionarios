import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Ticket,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import { DrawResultItem, LotteryGameType } from '../types';
import {
  formatCurrency,
  formatDateTime,
  getUserDisplayName,
  parseNumbersInput,
} from '../utils/format';
import {
  buildCentralResultWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/whatsapp';

export function ResultsCenterPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [results, setResults] = useState<DrawResultItem[]>([]);
  const [lotteryTypes, setLotteryTypes] = useState<LotteryGameType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Filtros
  const [selectedTypeFilter, setSelectedTypeFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyWithPools, setOnlyWithPools] = useState(false);
  const [onlyMyPools, setOnlyMyPools] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  // Formulário (somente ADMIN)
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [lotteryType, setLotteryType] = useState('');
  const [drawReference, setDrawReference] = useState('');
  const [drawDate, setDrawDate] = useState('');
  const [drawnNumbers, setDrawnNumbers] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [resultsRes, typesRes] = await Promise.all([
        api.get<DrawResultItem[]>('/results'),
        api.get<LotteryGameType[]>('/lottery-types').catch(() => ({
          data: [] as LotteryGameType[],
        })),
      ]);
      setResults(resultsRes.data);
      setLotteryTypes(typesRes.data);
      setLotteryType((prev) => prev || typesRes.data[0]?.name || 'Mega-Sena');
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao carregar a Central de Resultados.'),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const resetForm = () => {
    setEditingId(null);
    setLotteryType(lotteryTypes[0]?.name || 'Mega-Sena');
    setDrawReference('');
    setDrawDate('');
    setDrawnNumbers('');
    setNotes('');
  };

  const handleStartEdit = (item: DrawResultItem) => {
    setEditingId(item.id);
    setLotteryType(item.lotteryType);
    setDrawReference(item.drawReference);
    setDrawDate(
      item.drawDate ? new Date(item.drawDate).toISOString().slice(0, 10) : '',
    );
    setDrawnNumbers(item.drawnNumbers);
    setNotes(item.notes || '');
    setShowForm(true);
    setError('');
    setFeedback('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectedConfig =
    lotteryTypes.find((lt) => lt.name === lotteryType) || null;
  const parsedNumbers = parseNumbersInput(drawnNumbers);
  const numbersCount = parsedNumbers.unique.length;
  const invalidRangeNumbers = selectedConfig
    ? parsedNumbers.unique.filter((token) => {
        if (!/^\d+$/.test(token)) return true;
        const val = Number(token);
        return (
          val < selectedConfig.numberRangeMin ||
          val > selectedConfig.numberRangeMax
        );
      })
    : [];
  const isCountMismatch = Boolean(
    selectedConfig &&
      numbersCount > 0 &&
      numbersCount !== selectedConfig.drawnNumbersCount,
  );
  const isFormValid =
    Boolean(lotteryType.trim()) &&
    Boolean(drawReference.trim()) &&
    numbersCount > 0 &&
    !parsedNumbers.hasDuplicates &&
    !isCountMismatch &&
    invalidRangeNumbers.length === 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const payload = {
        lotteryType: lotteryType.trim(),
        drawReference: drawReference.trim(),
        drawDate: drawDate ? new Date(`${drawDate}T20:00:00`).toISOString() : undefined,
        drawnNumbers: drawnNumbers.trim(),
        notes: notes.trim() || undefined,
      };

      const { data } = editingId
        ? await api.patch<{
            syncedPoolsCount: number;
            syncedPools: Array<{ id: string; name: string }>;
          }>(`/results/${editingId}`, payload)
        : await api.post<{
            syncedPoolsCount: number;
            syncedPools: Array<{ id: string; name: string }>;
          }>('/results', payload);

      const syncMsg =
        data.syncedPoolsCount > 0
          ? ` Sincronizado automaticamente com ${data.syncedPoolsCount} bolão(ões): ${data.syncedPools.map((p) => p.name).join(', ')}.`
          : ' Nenhum bolão correspondente encontrado ainda — se algum bolão for criado para este sorteio, consumirá este resultado automaticamente.';

      setFeedback(
        `${editingId ? 'Resultado atualizado' : 'Resultado cadastrado'} na Central!${syncMsg}`,
      );
      resetForm();
      setShowForm(false);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao salvar resultado.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: DrawResultItem) => {
    const confirmed = window.confirm(
      `Deseja excluir o resultado de ${item.lotteryType} (${item.drawReference}) da Central?\n\nOs bolões que já consumiram este resultado manterão o histórico salvo.`,
    );
    if (!confirmed) return;
    setError('');
    setFeedback('');
    try {
      await api.delete(`/results/${item.id}`);
      if (editingId === item.id) {
        resetForm();
        setShowForm(false);
      }
      setFeedback('Resultado removido da Central.');
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao excluir resultado.'));
    }
  };

  const availableTypesInResults = Array.from(
    new Set(results.map((r) => r.lotteryType)),
  ).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const filteredResults = results
    .filter((item) => {
      if (
        selectedTypeFilter !== 'ALL' &&
        item.lotteryType !== selectedTypeFilter
      ) {
        return false;
      }
      if (onlyWithPools && item.linkedPools.length === 0) {
        return false;
      }
      if (onlyMyPools && !item.userParticipatesInAnyPool) {
        return false;
      }
      const q = searchTerm.trim().toLowerCase();
      if (!q) return true;
      return (
        item.lotteryType.toLowerCase().includes(q) ||
        item.drawReference.toLowerCase().includes(q) ||
        item.drawnNumbers.toLowerCase().includes(q) ||
        item.linkedPools.some((p) => p.name.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      const timeA = new Date(a.drawDate || a.createdAt).getTime();
      const timeB = new Date(b.drawDate || b.createdAt).getTime();
      if (timeB !== timeA) return timeB - timeA;
      const numA = Number(a.drawKey);
      const numB = Number(b.drawKey);
      if (!Number.isNaN(numA) && !Number.isNaN(numB) && numB !== numA) {
        return numB - numA;
      }
      return (
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    });

  const myResultsCount = results.filter(
    (r) => r.userParticipatesInAnyPool,
  ).length;

  const totalLinkedPools = results.reduce(
    (sum, r) => sum + r.linkedPools.length,
    0,
  );

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-200/80 bg-gradient-to-br from-white via-amber-50/40 to-brand-50/50 p-6 shadow-sm dark:border-gold-500/25 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/20 dark:shadow-none sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 shadow-md shadow-amber-500/25">
              <Trophy className="h-6 w-6" />
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:border-gold-500/30 dark:bg-gold-500/10 dark:text-gold-300">
                <Sparkles className="h-3 w-3" />
                {results.length}{' '}
                {results.length === 1
                  ? 'concurso registrado'
                  : 'concursos registrados'}
                {totalLinkedPools > 0 && (
                  <span> • {totalLinkedPools} bolão(ões) sincronizado(s)</span>
                )}
              </div>
              <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
                Central de Resultados
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                Consulte as dezenas oficiais de cada concurso. Todo resultado
                lançado aqui alimenta automaticamente os bolões correspondentes
                e confere os acertos de cada jogo.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:shadow-none dark:hover:bg-slate-800"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Atualizar
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  if (showForm && editingId) {
                    resetForm();
                  } else {
                    setShowForm((prev) => !prev);
                  }
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-600 px-4 text-xs font-bold text-white shadow-md shadow-brand-600/20 transition hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
              >
                <Plus className="h-4 w-4" />
                {showForm && !editingId
                  ? 'Fechar formulário'
                  : 'Lançar Resultado'}
              </button>
            )}
          </div>
        </div>
      </section>

      {feedback && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs font-medium text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback('')}
            className="rounded p-0.5 hover:bg-brand-100 dark:hover:bg-brand-500/20"
            aria-label="Fechar"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Formulário Admin para lançar / editar resultado */}
      {isAdmin && showForm && (
        <section className="rounded-2xl border border-brand-200 bg-white p-6 shadow-sm dark:border-brand-500/30 dark:bg-slate-900/80 dark:shadow-none">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {editingId
                  ? 'Editar Resultado na Central'
                  : 'Lançar Novo Resultado de Concurso'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ao salvar, qualquer bolão com o mesmo Tipo de Jogo e Concurso
                será atualizado e conferido automaticamente.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tipo de Jogo *
                </label>
                {lotteryTypes.length > 0 ? (
                  <select
                    required
                    value={lotteryType}
                    onChange={(e) => setLotteryType(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {lotteryTypes.map((lt) => (
                      <option key={lt.id} value={lt.name}>
                        {lt.name} ({lt.drawnNumbersCount} dezenas)
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={lotteryType}
                    onChange={(e) => setLotteryType(e.target.value)}
                    placeholder="Ex: Mega-Sena"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Concurso / Referência *
                </label>
                <input
                  type="text"
                  required
                  value={drawReference}
                  onChange={(e) => setDrawReference(e.target.value)}
                  placeholder="Ex: Concurso 2810 ou 2810"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Data do Sorteio (opcional)
                </label>
                <input
                  type="date"
                  value={drawDate}
                  onChange={(e) => setDrawDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Dezenas Sorteadas *
                </label>
                {selectedConfig && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Esperado: <strong>{selectedConfig.drawnNumbersCount}</strong>{' '}
                    dezenas ({String(selectedConfig.numberRangeMin).padStart(2, '0')}{' '}
                    a {String(selectedConfig.numberRangeMax).padStart(2, '0')})
                  </span>
                )}
              </div>
              <input
                type="text"
                required
                value={drawnNumbers}
                onChange={(e) => setDrawnNumbers(e.target.value)}
                placeholder="Ex: 04 12 23 35 48 59 (separe por espaço, vírgula ou hífen)"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-mono text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />

              {numbersCount > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {parsedNumbers.unique.map((num, idx) => (
                    <span
                      key={`${num}-${idx}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-600 font-display text-xs font-extrabold text-slate-950 shadow-sm ring-1 ring-amber-300/70"
                    >
                      {num}
                    </span>
                  ))}
                  <span className="ml-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    ({numbersCount} dezenas)
                  </span>
                </div>
              )}

              {parsedNumbers.hasDuplicates && (
                <p className="mt-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  Existem dezenas repetidas — informe apenas números distintos.
                </p>
              )}
              {isCountMismatch && selectedConfig && (
                <p className="mt-1.5 text-xs font-semibold text-amber-700 dark:text-gold-300">
                  {selectedConfig.name} exige exatamente{' '}
                  {selectedConfig.drawnNumbersCount} dezenas (informadas:{' '}
                  {numbersCount}).
                </p>
              )}
              {invalidRangeNumbers.length > 0 && selectedConfig && (
                <p className="mt-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  Fora do volante ({selectedConfig.numberRangeMin}–
                  {selectedConfig.numberRangeMax}):{' '}
                  {invalidRangeNumbers.join(', ')}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Observações do concurso (opcional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Acumulou para o próximo sorteio / Resultado oficial Caixa"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(false);
                }}
                className="inline-flex h-9 items-center rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || !isFormValid}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
              >
                <CheckCircle2 className="h-4 w-4" />
                {saving
                  ? 'Salvando e sincronizando...'
                  : editingId
                    ? 'Atualizar e ressincronizar bolões'
                    : 'Salvar e sincronizar bolões'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Barra de filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar concurso, loteria ou bolão..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-8 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                aria-label="Limpar busca"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={selectedTypeFilter}
            onChange={(e) => setSelectedTypeFilter(e.target.value)}
            aria-label="Filtrar por tipo de jogo"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="ALL">Todas as loterias</option>
            {availableTypesInResults.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
            <input
              type="checkbox"
              checked={onlyWithPools}
              onChange={(e) => setOnlyWithPools(e.target.checked)}
              className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Apenas com bolões nossos
          </label>

          <label
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              onlyMyPools
                ? 'border-brand-400 bg-brand-50 text-brand-800 dark:border-brand-500/40 dark:bg-brand-500/15 dark:text-brand-200'
                : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
            }`}
          >
            <input
              type="checkbox"
              checked={onlyMyPools}
              onChange={(e) => setOnlyMyPools(e.target.checked)}
              className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Apenas bolões que participo ({myResultsCount})
          </label>
        </div>

        <span className="text-xs text-slate-500 dark:text-slate-400">
          Exibindo{' '}
          <strong className="text-slate-900 dark:text-white">
            {filteredResults.length}
          </strong>{' '}
          resultado(s)
        </span>
      </div>

      {/* Lista de Resultados */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white/80 dark:border-slate-800 dark:bg-slate-900/60"
            />
          ))}
        </div>
      ) : filteredResults.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/60 px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900/40">
          <Trophy className="mx-auto mb-3 h-10 w-10 text-slate-400 dark:text-slate-600" />
          <h2 className="font-display text-lg font-bold text-slate-800 dark:text-slate-200">
            Nenhum resultado encontrado
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isAdmin
              ? 'Clique em "Lançar Resultado" acima para cadastrar um concurso e sincronizar automaticamente os bolões.'
              : 'Os resultados oficiais dos concursos aparecerão aqui assim que forem lançados.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredResults.map((item) => {
            const isExpanded = Boolean(expandedIds[item.id]);
            const visibleLinkedPools = item.linkedPools.filter(
              (p) => !onlyMyPools || p.userParticipates,
            );

            return (
              <article
                key={item.id}
                className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition dark:bg-slate-900/75 dark:shadow-none ${
                  isExpanded
                    ? 'border-amber-300 dark:border-gold-500/40'
                    : item.userParticipatesInAnyPool
                      ? 'border-brand-300/80 hover:border-brand-400 dark:border-brand-500/35 dark:hover:border-brand-500/50'
                      : 'border-slate-200 hover:border-amber-300/80 dark:border-slate-800 dark:hover:border-gold-500/35'
                }`}
              >
                {/* Linha compacta da lista: Tipo de jogo + Concurso + Bolinhas + Expandir */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setExpandedIds((prev) => ({
                      ...prev,
                      [item.id]: !prev[item.id],
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedIds((prev) => ({
                        ...prev,
                        [item.id]: !prev[item.id],
                      }));
                    }
                  }}
                  aria-expanded={isExpanded}
                  className="flex cursor-pointer flex-col gap-3 px-4 py-3.5 transition hover:bg-slate-50/80 dark:hover:bg-slate-800/30 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="flex flex-wrap items-center gap-2 lg:min-w-[260px]">
                    <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                      {item.lotteryType}
                    </span>
                    <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-800 dark:bg-gold-500/15 dark:text-gold-300">
                      {item.drawReference}
                    </span>
                    {item.drawDate && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <Calendar className="h-3 w-3" />
                        {new Date(item.drawDate).toLocaleDateString('pt-BR')}
                      </span>
                    )}
                  </div>

                  {/* Bolinhas na linha */}
                  <div className="flex flex-1 flex-wrap items-center gap-1.5">
                    {item.drawnNumbersList.map((num, idx) => (
                      <span
                        key={`${item.id}-${idx}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-600 font-display text-xs font-extrabold text-slate-950 shadow-sm ring-1 ring-amber-300/70"
                      >
                        {num}
                      </span>
                    ))}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 lg:justify-end">
                    <div className="flex items-center gap-1.5">
                      {item.userParticipatesInAnyPool && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-800 dark:bg-brand-500/20 dark:text-brand-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Você participou
                        </span>
                      )}
                      {visibleLinkedPools.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          <Ticket className="h-3 w-3" />
                          {visibleLinkedPools.length}{' '}
                          {visibleLinkedPools.length === 1
                            ? 'bolão'
                            : 'bolões'}
                        </span>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {isExpanded ? (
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
                </div>

                {/* Conteúdo completo do card ao expandir */}
                {isExpanded && (
                  <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-4 dark:border-slate-800/80 dark:bg-slate-950/40">
                    {item.notes && (
                      <p className="mb-3.5 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950 dark:border-gold-500/25 dark:bg-gold-500/10 dark:text-amber-100">
                        <strong>Obs.:</strong> {item.notes}
                      </p>
                    )}

                    {/* Bolões vinculados a este sorteio */}
                    <div>
                      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        <Ticket className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                        Bolões vinculados ({visibleLinkedPools.length})
                      </p>

                      {visibleLinkedPools.length === 0 ? (
                        <p className="text-xs text-slate-400 dark:text-slate-500">
                          Nenhum bolão cadastrado para este concurso.
                        </p>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {visibleLinkedPools.map((p) => (
                            <Link
                              key={p.id}
                              to={`/boloes/${p.id}`}
                              className={`group flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition hover:border-brand-400 hover:bg-brand-50/50 dark:hover:border-brand-500/40 ${
                                p.userParticipates
                                  ? 'border-brand-300/80 bg-brand-50/40 dark:border-brand-500/30 dark:bg-brand-500/10'
                                  : 'border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900/70'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="truncate font-bold text-slate-900 group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300">
                                    {p.name}
                                  </p>
                                  {p.userParticipates && (
                                    <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-800 dark:bg-brand-500/20 dark:text-brand-300">
                                      <CheckCircle2 className="h-2.5 w-2.5" />
                                      {p.myConfirmedQuotas &&
                                      p.myConfirmedQuotas > 0
                                        ? `Sua participação (${p.myConfirmedQuotas} ${p.myConfirmedQuotas === 1 ? 'cota' : 'cotas'})`
                                        : 'Sua cota (em análise)'}
                                    </span>
                                  )}
                                </div>
                                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  {p.organizer
                                    ? `Org.: ${getUserDisplayName(p.organizer)} • `
                                    : ''}
                                  {p.gamesCount}{' '}
                                  {p.gamesCount === 1 ? 'jogo' : 'jogos'} •
                                  Máx.:{' '}
                                  <strong>
                                    {p.bestHitsCount}{' '}
                                    {p.bestHitsCount === 1
                                      ? 'acerto'
                                      : 'acertos'}
                                  </strong>
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-1.5">
                                {p.wonPrizeAmount && p.wonPrizeAmount > 0 && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
                                    <Trophy className="h-3 w-3" />
                                    {formatCurrency(p.wonPrizeAmount)}
                                  </span>
                                )}
                                <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600" />
                              </div>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Rodapé expandido: metadados + ações */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-800">
                      <p className="text-[11px] text-slate-400 dark:text-slate-500">
                        Atualizado em {formatDateTime(item.updatedAt)}
                        {item.recordedBy
                          ? ` por ${getUserDisplayName(item.recordedBy)}`
                          : ''}
                      </p>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={buildWhatsAppUrl(
                            buildCentralResultWhatsAppMessage({
                              lotteryType: item.lotteryType,
                              drawReference: item.drawReference,
                              drawnNumbersList: item.drawnNumbersList,
                              notes: item.notes,
                            }),
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Compartilhar no WhatsApp
                        </a>

                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleStartEdit(item)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Excluir
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
