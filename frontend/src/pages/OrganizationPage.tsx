import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  ExternalLink,
  FileImage,
  Layers,
  Lock,
  Mail,
  MessageCircle,
  MessageSquareText,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Ticket,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { AuthenticatedImage } from '../components/AuthenticatedImage';
import { CostSharingTooltip } from '../components/CostSharingTooltip';
import {
  MultiDrawResultsPanel,
  MultiDrawSelectorBar,
} from '../components/MultiDrawManager';
import { PoolBroadcastPanel } from '../components/PoolBroadcastPanel';
import { PoolFormModal } from '../components/PoolFormModal';
import { PoolInviteGenerator } from '../components/PoolInviteGenerator';
import { RegretRightTooltip } from '../components/RegretRightTooltip';
import { SeriesCockpitPanel } from '../components/SeriesCockpitPanel';
import {
  api,
  extractErrorMessage,
  openAuthenticatedFile,
} from '../services/api';
import { AppUser, PoolDetail, PoolSummary } from '../types';
import {
  calculateCombinations,
  EFFECTIVE_POOL_STATUS_META,
  formatCurrency,
  formatDateTime,
  getUserDisplayName,
  parseNumbersInput,
  PAYMENT_STATUS_META,
} from '../utils/format';
import {
  buildPaymentWhatsAppMessage,
  buildPoolResultWhatsAppMessage,
  buildWhatsAppUrl,
  normalizeBrazilWhatsApp,
} from '../utils/whatsapp';

type OrgTab =
  | 'overview'
  | 'participants'
  | 'payments'
  | 'series'
  | 'series-games'
  | 'series-tickets'
  | 'series-result'
  | 'games'
  | 'tickets'
  | 'message'
  | 'broadcast'
  | 'result';

async function convertWebpToJpeg(file: File): Promise<File> {
  const isWebp =
    file.type === 'image/webp' || file.name.toLowerCase().endsWith('.webp');
  if (!isWebp) return file;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Falha ao carregar imagem WEBP.'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);

    const qualities = [0.88, 0.72, 0.55];
    let blob: Blob | null = null;
    for (const q of qualities) {
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', q),
      );
      if (blob && blob.size <= 500 * 1024) break;
    }

    if (!blob || blob.size > 500 * 1024) return file;
    const newName = file.name.replace(/\.webp$/i, '') + '.jpg';
    return new File([blob], newName, { type: 'image/jpeg' });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function OrganizationPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedPoolId = searchParams.get('bolao') || '';

  const [pools, setPools] = useState<PoolSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [filter, setFilter] = useState<'ACTIVE' | 'ALL' | 'FINISHED'>('ACTIVE');
  const [formatFilter, setFormatFilter] = useState<'ALL' | 'SINGLE' | 'SERIES'>(
    'ALL',
  );

  const [pool, setPool] = useState<PoolDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [activeTab, setActiveTab] = useState<OrgTab>('overview');

  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  // Jogos
  const [selectedDrawId, setSelectedDrawId] = useState<string | null>(null);
  const [editingGameId, setEditingGameId] = useState<string | null>(null);

  useEffect(() => {
    const draws = pool?.draws || [];
    if (draws.length === 0) {
      setSelectedDrawId(null);
      if (
        activeTab === 'series' ||
        activeTab === 'series-games' ||
        activeTab === 'series-tickets' ||
        activeTab === 'series-result'
      ) {
        setActiveTab('overview');
      }
      return;
    }
    if (
      activeTab === 'games' ||
      activeTab === 'tickets' ||
      activeTab === 'result'
    ) {
      setActiveTab(
        activeTab === 'games'
          ? 'series-games'
          : activeTab === 'tickets'
            ? 'series-tickets'
            : 'series-result',
      );
    }
    setSelectedDrawId((prev) => {
      if (prev && draws.some((d) => d.id === prev)) return prev;
      const nextPending = draws.find((d) => d.status !== 'FINISHED');
      return (nextPending || draws[0]).id;
    });
  }, [pool?.id, pool?.draws]);
  const [gameLabel, setGameLabel] = useState('');
  const [gameNumbers, setGameNumbers] = useState('');
  const [savingGame, setSavingGame] = useState(false);

  // Bilhetes
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketFile, setTicketFile] = useState<File | null>(null);
  const [savingTicket, setSavingTicket] = useState(false);

  // Fechamento / e-mails
  const [emailActionLoading, setEmailActionLoading] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closingNotesInput, setClosingNotesInput] = useState('');
  const [savingClosingNotes, setSavingClosingNotes] = useState(false);

  // Premiação / Resultado do Sorteio (dezenas vêm da Central de Resultados)
  const [resultNotesInput, setResultNotesInput] = useState('');
  const [wonPrizeInput, setWonPrizeInput] = useState('');
  const [savingResult, setSavingResult] = useState(false);
  const [updatingPayoutUserId, setUpdatingPayoutUserId] = useState<
    string | null
  >(null);
  const [copiedPixUserId, setCopiedPixUserId] = useState<string | null>(null);

  // Inclusão manual de participante (quando o PIX foi feito fora do fluxo)
  const [showManualAdd, setShowManualAdd] = useState(false);
  const [approvedUsers, setApprovedUsers] = useState<AppUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [manualUserSearch, setManualUserSearch] = useState('');
  const [manualUserId, setManualUserId] = useState('');
  const [manualQuotas, setManualQuotas] = useState(1);
  const [manualStatus, setManualStatus] = useState<'CONFIRMED' | 'PENDING'>(
    'CONFIRMED',
  );
  const [manualNotes, setManualNotes] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  const loadPools = useCallback(async (silent = false) => {
    if (!silent) setLoadingList(true);
    try {
      const { data } = await api.get<PoolSummary[]>('/pools', {
        params: { mine: 'true' },
      });
      setPools(data);
      setLastUpdatedAt(new Date());
      return data;
    } catch (err) {
      if (!silent) {
        setError(extractErrorMessage(err, 'Erro ao carregar os bolões.'));
      }
      return [] as PoolSummary[];
    } finally {
      if (!silent) setLoadingList(false);
    }
  }, []);

  const loadPoolDetail = useCallback(
    async (poolId: string, silent = false) => {
      if (!poolId) {
        setPool(null);
        return;
      }
      if (!silent) setLoadingDetail(true);
      try {
        const { data } = await api.get<PoolDetail>(`/pools/${poolId}`);
        setPool(data);
        if (!silent) {
          setClosingNotesInput(data.closingNotes || '');
          setResultNotesInput(data.resultNotes || '');
          setWonPrizeInput(
            data.wonPrizeAmount && data.wonPrizeAmount > 0
              ? String(data.wonPrizeAmount)
              : '',
          );
          setError('');
        }
        setLastUpdatedAt(new Date());
      } catch (err) {
        if (!silent) {
          setError(
            extractErrorMessage(
              err,
              'Não foi possível carregar os dados do bolão.',
            ),
          );
          setPool(null);
        }
      } finally {
        if (!silent) setLoadingDetail(false);
      }
    },
    [],
  );

  useEffect(() => {
    loadPools(false);
  }, [loadPools]);

  useEffect(() => {
    if (loadingList) return;
    if (selectedPoolId && !pools.some((item) => item.id === selectedPoolId)) {
      setSearchParams({}, { replace: true });
      setPool(null);
    }
  }, [selectedPoolId, pools, loadingList, setSearchParams]);

  useEffect(() => {
    if (selectedPoolId) {
      setEditingGameId(null);
      setGameLabel('');
      setGameNumbers('');
      setTicketTitle('');
      setTicketFile(null);
      setShowManualAdd(false);
      setManualUserId('');
      setManualUserSearch('');
      setManualQuotas(1);
      setManualStatus('CONFIRMED');
      setManualNotes('');
      setFeedback('');
      loadPoolDetail(selectedPoolId, false);
    } else {
      setPool(null);
    }
  }, [selectedPoolId, loadPoolDetail]);

  const refreshSelected = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      try {
        await Promise.all([
          loadPools(silent),
          selectedPoolId
            ? loadPoolDetail(selectedPoolId, silent)
            : Promise.resolve(),
        ]);
      } finally {
        if (silent) setRefreshing(false);
      }
    },
    [loadPools, loadPoolDetail, selectedPoolId],
  );

  // Atualização automática silenciosa a cada 20s e ao voltar o foco para a aba
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshSelected(true);
      }
    }, 20_000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        refreshSelected(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [refreshSelected]);

  const handleSelectPool = (id: string) => {
    setSearchParams({ bolao: id });
  };

  const handlePaymentAction = async (
    participationId: string,
    action: 'confirm' | 'reject' | 'revert',
  ) => {
    setError('');
    setFeedback('');
    try {
      await api.patch(`/participations/${participationId}/${action}`);
      await refreshSelected();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao atualizar pagamento.'));
    }
  };

  const handleToggleManualAdd = async () => {
    const nextOpen = !showManualAdd;
    setShowManualAdd(nextOpen);
    if (nextOpen && approvedUsers.length === 0) {
      setLoadingUsers(true);
      try {
        const { data } = await api.get<AppUser[]>('/users', {
          params: { status: 'APPROVED' },
        });
        const sorted = [...data].sort((a, b) =>
          getUserDisplayName(a).localeCompare(getUserDisplayName(b), 'pt-BR', {
            sensitivity: 'base',
          }),
        );
        setApprovedUsers(sorted);
      } catch (err) {
        setError(
          extractErrorMessage(
            err,
            'Não foi possível carregar a lista de usuários aprovados.',
          ),
        );
      } finally {
        setLoadingUsers(false);
      }
    }
  };

  const handleManualAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pool || !manualUserId) return;
    setSavingManual(true);
    setError('');
    setFeedback('');
    try {
      await api.post(`/pools/${pool.id}/participations/manual`, {
        userId: manualUserId,
        quotas: pool.allowMultipleQuotas ? manualQuotas : 1,
        paymentStatus: manualStatus,
        notes: manualNotes.trim() || undefined,
      });
      const addedUser = approvedUsers.find((u) => u.id === manualUserId);
      const addedName = addedUser ? getUserDisplayName(addedUser) : 'Participante';
      setManualUserId('');
      setManualUserSearch('');
      setManualQuotas(1);
      setManualStatus('CONFIRMED');
      setManualNotes('');
      setShowManualAdd(false);
      setFeedback(
        `${addedName} incluído(a) manualmente com status ${manualStatus === 'CONFIRMED' ? 'Confirmado' : 'Pendente'}!`,
      );
      await refreshSelected();
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Não foi possível incluir o participante manualmente.',
        ),
      );
    } finally {
      setSavingManual(false);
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

  const handleSaveGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pool) return;
    setSavingGame(true);
    setError('');
    setFeedback('');
    try {
      const payload = {
        label:
          gameLabel.trim() ||
          `Jogo ${String(pool.games.length + 1).padStart(2, '0')}`,
        numbers: gameNumbers,
        ...(pool.draws && pool.draws.length > 0 && selectedDrawId
          ? { drawId: selectedDrawId }
          : {}),
      };
      if (editingGameId) {
        await api.patch(`/pools/${pool.id}/games/${editingGameId}`, payload);
        setFeedback('Jogo atualizado com sucesso.');
      } else {
        await api.post(`/pools/${pool.id}/games`, payload);
        setFeedback('Jogo cadastrado com sucesso.');
      }
      handleCancelEditGame();
      await refreshSelected();
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          editingGameId ? 'Erro ao atualizar jogo.' : 'Erro ao adicionar jogo.',
        ),
      );
    } finally {
      setSavingGame(false);
    }
  };

  const handleRemoveGame = async (gameId: string) => {
    if (!pool) return;
    if (!window.confirm('Tem certeza que deseja excluir este jogo?')) return;
    setError('');
    try {
      await api.delete(`/pools/${pool.id}/games/${gameId}`);
      if (editingGameId === gameId) handleCancelEditGame();
      await refreshSelected();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao remover jogo.'));
    }
  };

  const handleUploadTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pool || !ticketFile) return;
    setSavingTicket(true);
    setError('');
    setFeedback('');
    try {
      const fileToUpload = await convertWebpToJpeg(ticketFile);
      const formData = new FormData();
      formData.append('title', ticketTitle.trim() || fileToUpload.name);
      if (pool.draws && pool.draws.length > 0 && selectedDrawId) {
        formData.append('drawId', selectedDrawId);
      }
      formData.append('file', fileToUpload);
      await api.post(`/pools/${pool.id}/tickets`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setTicketTitle('');
      setTicketFile(null);
      setFeedback('Bilhete anexado com sucesso.');
      await refreshSelected();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao enviar bilhete.'));
    } finally {
      setSavingTicket(false);
    }
  };

  const handleRemoveTicket = async (ticketId: string) => {
    if (!pool) return;
    setError('');
    try {
      await api.delete(`/pools/${pool.id}/tickets/${ticketId}`);
      await refreshSelected();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao remover bilhete.'));
    }
  };

  const handleClosePool = () => {
    if (!pool) return;
    setClosingNotesInput(pool.closingNotes || '');
    setShowCloseModal(true);
  };

  const handleConfirmClosePool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pool) return;
    setEmailActionLoading(true);
    setFeedback('');
    setError('');
    try {
      await api.patch(`/pools/${pool.id}`, {
        status: 'CLOSED',
        closingNotes: closingNotesInput.trim(),
      });
      setShowCloseModal(false);
      setFeedback(
        'Bolão fechado para novas participações! Quando desejar notificar os participantes e o organizador, acesse a aba "Divulgação".',
      );
      await refreshSelected();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao fechar o bolão.'));
    } finally {
      setEmailActionLoading(false);
    }
  };

  const handleSaveClosingNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pool) return;
    setSavingClosingNotes(true);
    setFeedback('');
    setError('');
    try {
      await api.patch(`/pools/${pool.id}`, {
        closingNotes: closingNotesInput.trim(),
      });
      setFeedback(
        'Recado de fechamento salvo! Ele aparecerá na tela do bolão e será incluído no E-mail de Resumo.',
      );
      await refreshSelected();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao salvar o recado de fechamento.'),
      );
    } finally {
      setSavingClosingNotes(false);
    }
  };

  const handleValidateParticipants = async () => {
    if (!pool) return;
    const pendingCount = pool.stats.pendingPaymentsCount || 0;
    const confirmMsg =
      pendingCount > 0
        ? `Ainda existem ${pendingCount} pagamento(s) pendente(s) que serão marcados como expirados. Deseja validar os participantes antecipadamente e avançar o bolão para "Aguardando Sorteio"?`
        : 'Todos os pagamentos estão conferidos! Deseja validar os participantes antecipadamente e avançar o bolão para "Aguardando Sorteio"?';

    if (!window.confirm(confirmMsg)) {
      return;
    }
    setEmailActionLoading(true);
    setFeedback('');
    setError('');
    try {
      await api.post(`/pools/${pool.id}/validate-participants`);
      setFeedback(
        'Participantes validados com sucesso! O bolão agora está com status "Aguardando Sorteio".',
      );
      await refreshSelected();
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Erro ao validar participantes antecipadamente.',
        ),
      );
    } finally {
      setEmailActionLoading(false);
    }
  };

  const handleDeletePool = async () => {
    if (!pool) return;
    if (!window.confirm('Tem certeza que deseja excluir este bolão?')) return;
    setError('');
    try {
      await api.delete(`/pools/${pool.id}`);
      await loadPools();
      setSearchParams({}, { replace: true });
      setPool(null);
      setFeedback('Bolão excluído com sucesso.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao excluir bolão.'));
    }
  };

  const handleRevertPoolPrize = async () => {
    if (!pool || !pool.wonPrizeAmount || pool.wonPrizeAmount <= 0) return;
    if (
      !window.confirm(
        `Estornar e zerar o prêmio de ${formatCurrency(pool.wonPrizeAmount)} deste bolão? O saldo será removido da carteira dos participantes (e saques ainda pendentes serão cancelados).`,
      )
    ) {
      return;
    }
    setSavingResult(true);
    setError('');
    setFeedback('');
    try {
      const { data } = await api.post<{ message: string }>(
        `/pools/${pool.id}/revert-prize`,
        {},
      );
      await refreshSelected();
      setFeedback(data?.message || 'Prêmio estornado com sucesso.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao estornar premiação.'));
    } finally {
      setSavingResult(false);
    }
  };

  const handleSaveResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pool) return;
    setSavingResult(true);
    setFeedback('');
    setError('');
    try {
      const parsedWonPrize = wonPrizeInput.trim()
        ? Number(wonPrizeInput.replace(',', '.'))
        : 0;
      await api.patch(`/pools/${pool.id}/result`, {
        resultNotes: resultNotesInput || undefined,
        wonPrizeAmount:
          Number.isFinite(parsedWonPrize) && parsedWonPrize > 0
            ? parsedWonPrize
            : 0,
      });
      setFeedback(
        'Premiação atualizada com sucesso!',
      );
      await refreshSelected();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao registrar resultado.'));
    } finally {
      setSavingResult(false);
    }
  };

  const handleTogglePrizePayout = async (userId: string, nextPaid: boolean) => {
    if (!pool) return;
    setUpdatingPayoutUserId(userId);
    setError('');
    setFeedback('');
    try {
      await api.patch(`/pools/${pool.id}/prize-payout/${userId}`, {
        paid: nextPaid,
      });
      await refreshSelected();
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Erro ao atualizar o status de pagamento do prêmio.',
        ),
      );
    } finally {
      setUpdatingPayoutUserId(null);
    }
  };

  const handleCopyPixKey = async (userId: string, pixKey: string) => {
    try {
      await navigator.clipboard.writeText(pixKey);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = pixKey;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedPixUserId(userId);
    window.setTimeout(() => {
      setCopiedPixUserId((prev) => (prev === userId ? null : prev));
    }, 2200);
  };

  const statusFilteredPools = pools.filter((item) => {
    const st = item.effectiveStatus;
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

  const seriesCountInList = statusFilteredPools.filter(
    (item) => (item.plannedDrawsCount ?? 1) > 1,
  ).length;
  const singleCountInList = statusFilteredPools.length - seriesCountInList;

  const filteredPools = statusFilteredPools.filter((item) => {
    const isSeries = (item.plannedDrawsCount ?? 1) > 1;
    if (formatFilter === 'SERIES') return isSeries;
    if (formatFilter === 'SINGLE') return !isSeries;
    return true;
  });

  // Validações ao vivo do bolão selecionado
  const ltConfig = pool?.lotteryTypeConfig ?? null;
  const parsedGameInput = parseNumbersInput(gameNumbers);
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

  const isPaymentConfirmationOpen = pool?.isPaymentConfirmationOpen ?? true;
  const statusMeta = pool
    ? EFFECTIVE_POOL_STATUS_META[pool.effectiveStatus]
    : null;

  return (
    <div className="space-y-6">
      {/* Cabeçalho do Painel de Organização */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-amber-200/80 bg-gradient-to-br from-white via-white to-amber-50/60 p-6 shadow-sm dark:border-gold-500/25 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/20 dark:shadow-none sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-md shadow-amber-500/20 dark:bg-gold-500 dark:text-slate-950">
            <ClipboardList className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
              Painel de Organização
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
              Central exclusiva do organizador: abra bolões, confira pagamentos
              PIX, cadastre jogos, anexe bilhetes, acompanhe a contabilidade e
              divulgue resultados.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => refreshSelected(true)}
              disabled={refreshing}
              className="inline-flex h-11 min-w-[120px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:shadow-none dark:hover:bg-slate-800"
            >
              <RefreshCw
                className={`h-4 w-4 shrink-0 ${refreshing ? 'animate-spin text-brand-600 dark:text-brand-400' : ''}`}
              />
              <span>{refreshing ? 'Atualizando...' : 'Atualizar'}</span>
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand-600 px-5 text-sm font-bold text-white shadow-lg shadow-brand-600/20 transition hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:shadow-brand-500/20 dark:hover:bg-brand-400"
            >
              <Plus className="h-5 w-5" />
              <span>Abrir Novo Bolão</span>
            </button>
          </div>
          <span className="min-h-[16px] whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {lastUpdatedAt
              ? `Atualizado às ${lastUpdatedAt.toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}`
              : ''}
          </span>
        </div>
      </section>

      {feedback && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
          {feedback}
        </div>
      )}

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

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Coluna Esquerda: Lista de Bolões para gerenciar */}
        <aside className="space-y-3 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Bolões ({filteredPools.length})
            </h2>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
              {(
                [
                  { id: 'ACTIVE', label: 'Ativos' },
                  { id: 'ALL', label: 'Todos' },
                  { id: 'FINISHED', label: 'Encerr.' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setFilter(t.id);
                    if (selectedPoolId) {
                      setSearchParams({}, { replace: true });
                      setPool(null);
                    }
                  }}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    filter === t.id
                      ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            {(
              [
                {
                  id: 'ALL',
                  label: `Todos (${statusFilteredPools.length})`,
                  activeClass:
                    'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950',
                },
                {
                  id: 'SINGLE',
                  label: `Avulsos (${singleCountInList})`,
                  activeClass:
                    'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950',
                },
                {
                  id: 'SERIES',
                  label: `Séries (${seriesCountInList})`,
                  activeClass:
                    'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-slate-950',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setFormatFilter(opt.id);
                  if (selectedPoolId) {
                    setSearchParams({}, { replace: true });
                    setPool(null);
                  }
                }}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                  formatFilter === opt.id
                    ? opt.activeClass
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {loadingList ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60"
                />
              ))}
            </div>
          ) : filteredPools.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-6 text-center dark:border-slate-800 dark:bg-slate-900/40">
              <Ticket className="mx-auto mb-2 h-8 w-8 text-slate-400 dark:text-slate-600" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Nenhum bolão nesta categoria
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Clique em "Abrir Novo Bolão" para criar o próximo sorteio.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredPools.map((item) => {
                const isSelected = item.id === selectedPoolId;
                const isSeriesItem = (item.plannedDrawsCount ?? 1) > 1;
                const itemStatus =
                  EFFECTIVE_POOL_STATUS_META[item.effectiveStatus];
                const pendingCount = item.stats.pendingPaymentsCount || 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectPool(item.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-all ${
                      isSelected
                        ? isSeriesItem
                          ? 'border-indigo-500 bg-indigo-50/70 shadow-sm dark:border-indigo-400 dark:bg-indigo-500/10'
                          : 'border-brand-500 bg-brand-50/70 shadow-sm dark:border-brand-400 dark:bg-brand-500/10'
                        : isSeriesItem
                          ? 'border-indigo-200/80 bg-white hover:border-indigo-300 dark:border-indigo-500/30 dark:bg-slate-900/70 dark:hover:border-indigo-400/60'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span
                        className={`text-[11px] font-bold ${
                          isSeriesItem
                            ? 'text-indigo-700 dark:text-indigo-300'
                            : 'text-brand-700 dark:text-brand-300'
                        }`}
                      >
                        {item.lotteryType} • {item.drawReference}
                        {isSeriesItem
                          ? ` • Série (${item.plannedDrawsCount})`
                          : ''}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${itemStatus.className}`}
                      >
                        {itemStatus.label}
                      </span>
                    </div>
                    <p className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                      {item.name}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        {item.stats.confirmedQuotas} cota(s) •{' '}
                        <strong className="text-slate-800 dark:text-slate-200">
                          {formatCurrency(item.stats.totalRaised)}
                        </strong>
                      </span>
                      {pendingCount > 0 && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-gold-500/20 dark:text-gold-300">
                          {pendingCount} pendente(s)
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Coluna Direita: Gestão Completa do Bolão Selecionado */}
        <div className="lg:col-span-8">
          {loadingDetail ? (
            <div className="space-y-4">
              <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70" />
              <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70" />
            </div>
          ) : !pool ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900/50">
              <ClipboardList className="mx-auto mb-3 h-10 w-10 text-slate-400 dark:text-slate-600" />
              <h2 className="font-display text-lg font-bold text-slate-800 dark:text-slate-200">
                Selecione um bolão ao lado
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Escolha um bolão para gerenciar pagamentos, jogos, bilhetes,
                convites e resultado, ou abra um novo bolão.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Cabeçalho e Ações Rápidas do Bolão */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                        {pool.lotteryType} •{' '}
                        {(() => {
                          const draws = pool.draws || [];
                          if (draws.length === 0) return pool.drawReference;
                          const cur =
                            draws.find((d) => d.status !== 'FINISHED') ||
                            draws[draws.length - 1];
                          return `#${cur.sequence} • ${cur.drawReference}`;
                        })()}
                      </span>
                      {statusMeta && (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                      {pool.name}
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Sorteio:{' '}
                        {(() => {
                          const draws = pool.draws || [];
                          if (draws.length === 0) {
                            return formatDateTime(pool.drawAt);
                          }
                          const cur =
                            draws.find((d) => d.status !== 'FINISHED') ||
                            draws[draws.length - 1];
                          return cur.drawAt
                            ? formatDateTime(cur.drawAt)
                            : 'Data a definir';
                        })()}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        Ingresso até {formatDateTime(pool.joinDeadlineAt)}
                      </span>
                    </div>
                  </div>

                  <Link
                    to={`/boloes/${pool.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <span>Ver como participante</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  {pool.status === 'OPEN' && (
                    <button
                      onClick={handleClosePool}
                      disabled={emailActionLoading}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-400 disabled:opacity-60 dark:bg-gold-500 dark:text-slate-950 dark:hover:bg-gold-400"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      {emailActionLoading ? 'Fechando...' : 'Fechar Bolão'}
                    </button>
                  )}
                  {pool.effectiveStatus === 'VALIDATING_PARTICIPANTS' && (
                    <button
                      onClick={handleValidateParticipants}
                      disabled={emailActionLoading}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Validar Participantes
                    </button>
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
              </section>

              {/* Navegação por Abas do Bolão */}
              <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
                {(() => {
                  const isSeries = (pool.draws?.length ?? 0) > 0;
                  const tabItems: Array<{
                    id: OrgTab;
                    label: string;
                    icon: typeof ClipboardList;
                    badge?: number | string;
                    badgeWarn?: boolean;
                  }> = [
                    {
                      id: 'overview',
                      label: 'Contabilidade & Convite',
                      icon: ClipboardList,
                    },
                    {
                      id: 'participants',
                      label: 'Participantes',
                      icon: Users,
                      badge: pool.stats.confirmedParticipantsCount,
                    },
                    {
                      id: 'payments',
                      label: 'Pagamentos',
                      icon: Receipt,
                      badge: pool.stats.pendingPaymentsCount || 0,
                      badgeWarn: true,
                    },
                    ...(isSeries
                      ? [
                          {
                            id: 'series' as OrgTab,
                            label: 'Concursos da Série',
                            icon: Layers,
                            badge: (() => {
                              const total = pool.draws?.length ?? 0;
                              const nextPending = pool.draws?.find(
                                (d) => d.status !== 'FINISHED',
                              );
                              const step =
                                pool.effectiveStatus === 'FINISHED'
                                  ? total
                                  : (nextPending?.sequence ??
                                    Math.min(
                                      total,
                                      (pool.completedDrawsCount ?? 0) + 1,
                                    ));
                              return `${step}/${total}`;
                            })(),
                          },
                          {
                            id: 'series-games' as OrgTab,
                            label: 'Jogos do Concurso',
                            icon: Sparkles,
                            badge: pool.games.length,
                          },
                          {
                            id: 'series-tickets' as OrgTab,
                            label: 'Bilhetes do Concurso',
                            icon: FileImage,
                            badge: pool.tickets.length,
                          },
                        ]
                      : [
                          {
                            id: 'games' as OrgTab,
                            label: 'Jogos',
                            icon: Sparkles,
                            badge: pool.games.length,
                          },
                          {
                            id: 'tickets' as OrgTab,
                            label: 'Bilhetes',
                            icon: FileImage,
                            badge: pool.tickets.length,
                          },
                        ]),
                    {
                      id: 'message',
                      label: 'Recado Organizador',
                      icon: MessageSquareText,
                    },
                    ...(isSeries
                      ? [
                          {
                            id: 'series-result' as OrgTab,
                            label: 'Resultado e Eventual Prêmio',
                            icon: Trophy,
                          },
                        ]
                      : [
                          {
                            id: 'result' as OrgTab,
                            label: 'Resultado',
                            icon: Trophy,
                          },
                        ]),
                    {
                      id: 'broadcast',
                      label: 'Divulgação',
                      icon: Mail,
                    },
                  ];

                  return tabItems.map((t) => {
                  const Icon = t.icon;
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{t.label}</span>
                      {t.badge !== undefined &&
                        (typeof t.badge === 'string' || t.badge > 0) && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                              active
                                ? 'bg-black/15 text-white dark:bg-slate-950/25 dark:text-slate-950'
                                : t.badgeWarn
                                  ? 'bg-amber-100 text-amber-800 dark:bg-gold-500/20 dark:text-gold-300'
                                  : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {t.badge}
                          </span>
                        )}
                    </button>
                  );
                  });
                })()}
              </div>

              {activeTab === 'broadcast' && (
                <PoolBroadcastPanel
                  pool={pool}
                  selectedDrawId={selectedDrawId}
                  onSelectDraw={setSelectedDrawId}
                  onFeedback={setFeedback}
                  onError={setError}
                />
              )}

              {(activeTab === 'series' ||
                activeTab === 'series-games' ||
                activeTab === 'series-tickets' ||
                activeTab === 'series-result') && (
                <SeriesCockpitPanel
                  pool={pool}
                  section={
                    activeTab === 'series'
                      ? 'draws'
                      : activeTab === 'series-games'
                        ? 'games'
                        : activeTab === 'series-tickets'
                          ? 'tickets'
                          : 'result'
                  }
                  selectedDrawId={selectedDrawId}
                  onSelectDraw={setSelectedDrawId}
                  onRefresh={refreshSelected}
                  onFeedback={setFeedback}
                  onError={setError}
                />
              )}

              {/* ABA 1: CONTABILIDADE & CONVITE */}
              {activeTab === 'overview' && (
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
                  <h3 className="mb-4 font-display text-base font-bold text-slate-900 dark:text-white">
                    Contabilidade do Bolão
                  </h3>

                  {(() => {
                    const hasFee = Boolean(
                      pool.hasServiceFee && (pool.serviceFee || 0) > 0,
                    );
                    const totalQuotasAmount =
                      pool.stats.totalQuotasAmount ?? pool.stats.totalRaised;
                    const reinvestedTotal = pool.reinvestedPrizeTotal ?? 0;
                    const totalCashForGames = Number(
                      (totalQuotasAmount + reinvestedTotal).toFixed(2),
                    );
                    const totalServiceFee = pool.stats.totalServiceFee ?? 0;
                    const hasGamesCost =
                      pool.totalGamesCost !== null &&
                      pool.totalGamesCost !== undefined;
                    const totalSpent = hasGamesCost
                      ? pool.totalGamesCost!
                      : null;
                    const balance =
                      totalSpent !== null
                        ? Number((totalCashForGames - totalSpent).toFixed(2))
                        : null;

                    const balanceStyle =
                      balance === null
                        ? {
                            card: 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/70',
                            label: 'text-slate-500 dark:text-slate-400',
                            value: 'text-slate-700 dark:text-slate-300',
                            title: 'Saldo do Caixa',
                            formatted: '—',
                            helper:
                              'Cadastre o valor da aposta em Tipos de Jogos',
                          }
                        : balance > 0
                          ? {
                              card: 'border-brand-200 bg-brand-50/70 dark:border-brand-500/30 dark:bg-brand-500/10',
                              label: 'text-brand-700 dark:text-brand-300',
                              value: 'text-brand-700 dark:text-brand-300',
                              title: 'Sobrou no Caixa',
                              formatted: `+ ${formatCurrency(balance)}`,
                              helper: hasFee
                                ? 'Cotas acima do valor gasto nos jogos'
                                : 'Arrecadado acima do valor gasto nos jogos',
                            }
                          : balance < 0
                            ? {
                                card: 'border-rose-200 bg-rose-50/70 dark:border-rose-500/30 dark:bg-rose-500/10',
                                label: 'text-rose-700 dark:text-rose-300',
                                value: 'text-rose-700 dark:text-rose-300',
                                title: 'Faltou no Caixa',
                                formatted: `- ${formatCurrency(Math.abs(balance))}`,
                                helper: hasFee
                                  ? 'Gasto nos jogos acima do valor das cotas'
                                  : 'Valor gasto nos jogos acima do arrecadado',
                              }
                            : {
                                card: 'border-brand-200 bg-brand-50/50 dark:border-brand-500/25 dark:bg-brand-500/10',
                                label: 'text-brand-700 dark:text-brand-300',
                                value: 'text-brand-700 dark:text-brand-300',
                                title: 'Caixa Zerado',
                                formatted: formatCurrency(0),
                                helper: hasFee
                                  ? 'Valor das cotas igual ao gasto nos jogos'
                                  : 'Arrecadado igual ao valor gasto nos jogos',
                              };

                    return (
                      <div
                        className={`mb-6 grid gap-3 ${hasFee ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'}`}
                      >
                        <div className="rounded-xl border border-brand-200/80 bg-brand-50/50 p-4 dark:border-brand-500/25 dark:bg-brand-500/10">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-brand-700 dark:text-brand-300">
                            {reinvestedTotal > 0
                              ? 'Caixa Total (Cotas + Reinvest.)'
                              : hasFee
                                ? 'Arrecadado (Cotas)'
                                : 'Total Arrecadado (Confirmado)'}
                          </p>
                          <p className="mt-1 font-display text-xl font-extrabold text-brand-700 dark:text-brand-300">
                            {formatCurrency(totalCashForGames)}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                            {reinvestedTotal > 0
                              ? `${formatCurrency(totalQuotasAmount)} (cotas) + ${formatCurrency(reinvestedTotal)} reinvestido`
                              : `${pool.stats.confirmedParticipantsCount} participante(s) • ${pool.stats.confirmedQuotas} cota(s)`}
                          </p>
                        </div>

                        {hasFee && (
                          <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/60 p-4 dark:border-indigo-500/25 dark:bg-indigo-500/10">
                            <p className="inline-flex items-center text-[11px] font-bold uppercase tracking-wide text-indigo-800 dark:text-indigo-300">
                              Rateio de Custos
                              <CostSharingTooltip align="center" />
                            </p>
                            <p className="mt-1 font-display text-xl font-extrabold text-indigo-700 dark:text-indigo-300">
                              {formatCurrency(totalServiceFee)}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                              {formatCurrency(pool.serviceFee || 0)}/cota • PIX
                              total: {formatCurrency(pool.stats.totalRaised)}
                            </p>
                          </div>
                        )}

                        <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-4 dark:border-gold-500/25 dark:bg-gold-500/10">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-gold-300">
                            Total Gasto nos Jogos
                          </p>
                          <p className="mt-1 font-display text-xl font-extrabold text-amber-700 dark:text-gold-300">
                            {totalSpent !== null
                              ? formatCurrency(totalSpent)
                              : '—'}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                            {pool.games.length}{' '}
                            {pool.games.length === 1
                              ? 'jogo registrado'
                              : 'jogos registrados'}
                          </p>
                        </div>

                        <div
                          className={`rounded-xl border p-4 ${balanceStyle.card}`}
                        >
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

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/70">
                      <p className="font-semibold uppercase text-slate-500 dark:text-slate-400">
                        {(pool.draws?.length ?? 0) > 0
                          ? 'Série / Valor da Cota'
                          : 'Prêmio Estimado / Cota'}
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                        {(pool.draws?.length ?? 0) > 0
                          ? `Série (${pool.draws?.length} concursos)`
                          : formatCurrency(pool.prizeAmount)}{' '}
                        • Cota: {formatCurrency(pool.quotaPrice)}
                        {pool.hasServiceFee && (pool.serviceFee || 0) > 0 && (
                          <>
                            {' + Rateio de Custos '}
                            {formatCurrency(pool.serviceFee || 0)}
                            <CostSharingTooltip align="center" />
                            {' = '}
                            {formatCurrency(
                              pool.effectiveQuotaPrice ?? pool.quotaPrice,
                            )}
                          </>
                        )}{' '}
                        (
                        {pool.allowMultipleQuotas
                          ? 'Múltiplas cotas'
                          : 'Cota única'}
                        )
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/70">
                      <p className="font-semibold uppercase text-slate-500 dark:text-slate-400">
                        Prazo Confirmação PIX (+1h)
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                        {formatDateTime(pool.paymentConfirmationDeadlineAt)}
                      </p>
                    </div>
                  </div>
                </section>
              )}

              {/* ABA 2: PARTICIPANTES CONFIRMADOS */}
              {activeTab === 'participants' && (
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Participantes Confirmados (Ordem Alfabética)
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Lista oficial dos participantes com pagamento PIX
                        confirmado neste bolão.
                      </p>
                    </div>
                    <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                      {pool.stats.confirmedParticipantsCount} amigo(s) •{' '}
                      {pool.stats.confirmedQuotas} cota(s)
                    </span>
                  </div>

                  {(() => {
                    const confirmedList = (pool.allParticipations || [])
                      .filter((p) => p.paymentStatus === 'CONFIRMED')
                      .sort((a, b) =>
                        getUserDisplayName(a.user).localeCompare(
                          getUserDisplayName(b.user),
                          'pt-BR',
                          { sensitivity: 'base' },
                        ),
                      );

                    if (confirmedList.length === 0) {
                      return (
                        <p className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                          Nenhum participante confirmado ainda. Confirme os
                          pagamentos PIX na aba Pagamentos.
                        </p>
                      );
                    }

                    return (
                      <div className="divide-y divide-slate-200/70 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 dark:divide-slate-800/80 dark:border-slate-800 dark:bg-slate-950/60">
                        {confirmedList.map((p, idx) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-white/80 dark:hover:bg-slate-900/50"
                          >
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                                {idx + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                                    {getUserDisplayName(p.user)}
                                  </span>
                                  {p.user?.displayName &&
                                    p.user.displayName !== p.user.name && (
                                      <span className="text-xs text-slate-500 dark:text-slate-400">
                                        (cadastro: {p.user.name})
                                      </span>
                                    )}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                                  {p.user?.email && (
                                    <span className="font-medium text-slate-600 dark:text-slate-300">
                                      {p.user.email}
                                    </span>
                                  )}
                                  {p.user?.whatsappPhone && (
                                    <>
                                      <span aria-hidden="true">•</span>
                                      <span className="font-medium text-brand-700 dark:text-brand-300">
                                        WhatsApp: {p.user.whatsappPhone}
                                      </span>
                                    </>
                                  )}
                                  <span aria-hidden="true">•</span>
                                  <span>
                                    Confirmado em{' '}
                                    {p.confirmedAt
                                      ? formatDateTime(p.confirmedAt)
                                      : '—'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="min-w-[92px] shrink-0 text-right">
                              <span className="inline-block whitespace-nowrap rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 dark:bg-slate-800 dark:text-brand-300">
                                {p.quotas} {p.quotas === 1 ? 'cota' : 'cotas'}
                              </span>
                              <p className="mt-1 whitespace-nowrap font-display text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">
                                {formatCurrency(p.totalAmount)}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </section>
              )}

              {/* ABA 3: PAGAMENTOS */}
              {activeTab === 'payments' && (
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Confirmação Manual de Pagamentos PIX
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Prazo limite:{' '}
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {formatDateTime(pool.paymentConfirmationDeadlineAt)}
                        </span>{' '}
                        (1h após o fechamento).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-gold-500/15 dark:text-gold-300">
                        {pool.stats.pendingPaymentsCount || 0} pendente(s)
                      </span>
                      {pool.status !== 'FINISHED' &&
                        pool.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            onClick={handleToggleManualAdd}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-xs font-bold text-white shadow-sm transition hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            {showManualAdd
                              ? 'Fechar inclusão'
                              : 'Incluir Participante'}
                          </button>
                        )}
                    </div>
                  </div>

                  {showManualAdd &&
                    pool.status !== 'FINISHED' &&
                    pool.status !== 'CANCELLED' && (() => {
                      const searchTerm = manualUserSearch.trim().toLowerCase();
                      const activeUserIds = new Set(
                        (pool.allParticipations || [])
                          .filter(
                            (p) =>
                              p.paymentStatus === 'PENDING' ||
                              p.paymentStatus === 'CONFIRMED',
                          )
                          .map((p) => p.userId),
                      );
                      const filteredUsers = approvedUsers.filter((u) => {
                        if (!searchTerm) return true;
                        return (
                          u.name.toLowerCase().includes(searchTerm) ||
                          (u.displayName || '')
                            .toLowerCase()
                            .includes(searchTerm) ||
                          u.email.toLowerCase().includes(searchTerm)
                        );
                      });
                      const unitPrice =
                        pool.effectiveQuotaPrice ?? pool.quotaPrice;
                      const previewQuotas = pool.allowMultipleQuotas
                        ? manualQuotas
                        : 1;
                      const previewTotal = Number(
                        (unitPrice * previewQuotas).toFixed(2),
                      );

                      return (
                        <form
                          onSubmit={handleManualAddSubmit}
                          className="mb-5 space-y-3.5 rounded-xl border border-brand-200 bg-brand-50/50 p-4 dark:border-brand-500/30 dark:bg-brand-500/10"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="flex items-center gap-1.5 font-display text-sm font-bold text-brand-900 dark:text-brand-200">
                                <UserPlus className="h-4 w-4" />
                                Incluir Participante Manualmente
                              </h4>
                              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                                Use quando alguém já fez o PIX no seu banco mas
                                esqueceu de registrar a cota no sistema.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowManualAdd(false)}
                              className="rounded-lg p-1 text-slate-400 hover:bg-white/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
                              aria-label="Fechar"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Participante (usuários aprovados)
                              </label>
                              <input
                                type="text"
                                value={manualUserSearch}
                                onChange={(e) =>
                                  setManualUserSearch(e.target.value)
                                }
                                placeholder="Filtrar por nome, apelido ou e-mail..."
                                className="mb-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                              />
                              <select
                                required
                                value={manualUserId}
                                onChange={(e) =>
                                  setManualUserId(e.target.value)
                                }
                                disabled={loadingUsers}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                              >
                                <option value="">
                                  {loadingUsers
                                    ? 'Carregando usuários...'
                                    : filteredUsers.length === 0
                                      ? 'Nenhum usuário encontrado'
                                      : `Selecione um usuário (${filteredUsers.length})`}
                                </option>
                                {filteredUsers.map((u) => {
                                  const alreadyIn =
                                    !pool.allowMultipleQuotas &&
                                    activeUserIds.has(u.id);
                                  const labelName = getUserDisplayName(u);
                                  return (
                                    <option
                                      key={u.id}
                                      value={u.id}
                                      disabled={alreadyIn}
                                    >
                                      {labelName}
                                      {u.displayName && u.displayName !== u.name
                                        ? ` (${u.name})`
                                        : ''}{' '}
                                      — {u.email}
                                      {alreadyIn ? ' [já participa]' : ''}
                                    </option>
                                  );
                                })}
                              </select>
                            </div>

                            <div>
                              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Quantidade de cotas
                              </label>
                              {pool.allowMultipleQuotas ? (
                                <input
                                  type="number"
                                  min={1}
                                  max={100}
                                  required
                                  value={manualQuotas}
                                  onChange={(e) =>
                                    setManualQuotas(
                                      Math.max(
                                        1,
                                        Math.min(
                                          100,
                                          Number(e.target.value) || 1,
                                        ),
                                      ),
                                    )
                                  }
                                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                />
                              ) : (
                                <div className="rounded-lg border border-slate-200 bg-white/80 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                                  1 cota (Cota única)
                                </div>
                              )}
                              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                                Valor total:{' '}
                                <strong className="text-brand-700 dark:text-brand-300">
                                  {formatCurrency(previewTotal)}
                                </strong>
                              </p>
                            </div>

                            <div>
                              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Status do pagamento
                              </label>
                              <select
                                value={manualStatus}
                                onChange={(e) =>
                                  setManualStatus(
                                    e.target.value as 'CONFIRMED' | 'PENDING',
                                  )
                                }
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                              >
                                <option value="CONFIRMED">
                                  Confirmado (PIX já recebido)
                                </option>
                                <option value="PENDING">
                                  Pendente (aguardando PIX)
                                </option>
                              </select>
                            </div>

                            <div className="sm:col-span-2">
                              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Observação (opcional)
                              </label>
                              <input
                                type="text"
                                value={manualNotes}
                                onChange={(e) => setManualNotes(e.target.value)}
                                placeholder="Ex: PIX recebido direto no banco"
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setShowManualAdd(false)}
                              className="inline-flex h-8 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              disabled={savingManual || !manualUserId}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                            >
                              <Check className="h-3.5 w-3.5" />
                              {savingManual
                                ? 'Incluindo...'
                                : 'Confirmar inclusão'}
                            </button>
                          </div>
                        </form>
                      );
                    })()}

                  {!pool.allParticipations ||
                  pool.allParticipations.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      Nenhuma solicitação de participação registrada neste bolão
                      ainda.
                    </p>
                  ) : (() => {
                    const sortByName = (
                      a: (typeof pool.allParticipations)[number],
                      b: (typeof pool.allParticipations)[number],
                    ) =>
                      getUserDisplayName(a.user).localeCompare(
                        getUserDisplayName(b.user),
                        'pt-BR',
                        { sensitivity: 'base' },
                      );

                    const pendingGroup = pool.allParticipations
                      .filter((p) => p.paymentStatus === 'PENDING')
                      .sort(sortByName);
                    const confirmedGroup = pool.allParticipations
                      .filter((p) => p.paymentStatus === 'CONFIRMED')
                      .sort(sortByName);
                    const othersGroup = pool.allParticipations
                      .filter(
                        (p) =>
                          p.paymentStatus !== 'PENDING' &&
                          p.paymentStatus !== 'CONFIRMED',
                      )
                      .sort(sortByName);

                    const paymentSections = [
                      {
                        key: 'PENDING',
                        title: 'Pendentes de Confirmação (A–Z)',
                        badgeClass:
                          'bg-amber-100 text-amber-800 dark:bg-gold-500/20 dark:text-gold-300',
                        items: pendingGroup,
                      },
                      {
                        key: 'CONFIRMED',
                        title: 'Pagamentos Confirmados (A–Z)',
                        badgeClass:
                          'bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-300',
                        items: confirmedGroup,
                      },
                      {
                        key: 'OTHERS',
                        title: 'Recusados / Expirados / Estornados (A–Z)',
                        badgeClass:
                          'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
                        items: othersGroup,
                      },
                    ].filter((sec) => sec.items.length > 0);

                    return (
                      <div className="space-y-6">
                        {paymentSections.map((section) => (
                          <div key={section.key} className="space-y-3">
                            <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2 dark:border-slate-800">
                              <h4 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                                {section.title}
                              </h4>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${section.badgeClass}`}
                              >
                                {section.items.length}
                              </span>
                            </div>

                            <div className="space-y-3">
                              {section.items.map((p) => {
                        const meta = PAYMENT_STATUS_META[p.paymentStatus];
                        const isFullCredit =
                          (p.prizeCreditUsed ?? 0) > 0 &&
                          (p.pixAmountDue ??
                            Math.max(
                              0,
                              p.totalAmount - (p.prizeCreditUsed ?? 0),
                            )) === 0;
                        const isRefunded = p.paymentStatus === 'REFUNDED';
                        const canConfirm =
                          !isRefunded &&
                          p.paymentStatus !== 'CONFIRMED' &&
                          isPaymentConfirmationOpen;
                        const canReject =
                          !isRefunded &&
                          p.paymentStatus !== 'REJECTED' &&
                          p.paymentStatus !== 'EXPIRED';
                        const canRevert =
                          !isRefunded &&
                          p.paymentStatus !== 'PENDING' &&
                          isPaymentConfirmationOpen;
                        const whatsappNumber = normalizeBrazilWhatsApp(
                          p.user?.whatsappPhone,
                        );
                        const canWhatsApp =
                          Boolean(whatsappNumber) &&
                          (p.paymentStatus === 'PENDING' ||
                            p.paymentStatus === 'CONFIRMED');
                        const whatsappUrl = canWhatsApp
                          ? buildWhatsAppUrl(
                              buildPaymentWhatsAppMessage({
                                participantName: getUserDisplayName(p.user),
                                poolName: pool.name,
                                poolId: pool.id,
                                quotas: p.quotas,
                                totalAmount: p.totalAmount,
                                pixDue:
                                  p.pixAmountDue ??
                                  Math.max(
                                    0,
                                    Number(
                                      (
                                        p.totalAmount -
                                        (p.prizeCreditUsed ?? 0)
                                      ).toFixed(2),
                                    ),
                                  ),
                                status: p.paymentStatus as
                                  | 'PENDING'
                                  | 'CONFIRMED',
                              }),
                              p.user?.whatsappPhone,
                            )
                          : null;
                        const hasActions =
                          canConfirm ||
                          canReject ||
                          canRevert ||
                          canWhatsApp ||
                          Boolean(p.receiptUrl);

                        return (
                          <div
                            key={p.id}
                            className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/75 dark:hover:border-slate-700"
                          >
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                                    {getUserDisplayName(p.user)}
                                  </span>
                                  {p.user?.displayName &&
                                    p.user.displayName !== p.user.name && (
                                      <span className="text-xs text-slate-500 dark:text-slate-400">
                                        (cadastro: {p.user.name})
                                      </span>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                                  <span className="font-medium text-slate-600 dark:text-slate-300">
                                    {p.user?.email}
                                  </span>
                                  {p.user?.whatsappPhone && (
                                    <>
                                      <span aria-hidden="true">•</span>
                                      <span className="font-medium text-brand-700 dark:text-brand-300">
                                        WhatsApp: {p.user.whatsappPhone}
                                      </span>
                                    </>
                                  )}
                                </div>

                                <p className="text-xs text-slate-600 dark:text-slate-300">
                                  <span className="font-bold text-brand-700 dark:text-brand-300">
                                    {p.quotas}{' '}
                                    {p.quotas === 1 ? 'cota' : 'cotas'}
                                  </span>{' '}
                                  • Total:{' '}
                                  <span className="font-bold">
                                    {formatCurrency(p.totalAmount)}
                                  </span>{' '}
                                  • Solicitado em {formatDateTime(p.createdAt)}
                                </p>
                              </div>

                              <span
                                className={`inline-flex shrink-0 items-center self-start rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                              >
                                {meta.label}
                              </span>
                            </div>

                            {p.prizeCreditUsed !== undefined &&
                              p.prizeCreditUsed > 0 && (() => {
                                const pixDue =
                                  p.pixAmountDue ??
                                  Math.max(
                                    0,
                                    Number(
                                      (
                                        p.totalAmount - p.prizeCreditUsed
                                      ).toFixed(2),
                                    ),
                                  );
                                return (
                                  <div className="mt-2.5 rounded-lg border border-amber-300 bg-amber-50/90 px-3 py-2 text-xs text-amber-950 dark:border-gold-500/35 dark:bg-gold-500/10 dark:text-amber-100">
                                    <p className="font-bold text-amber-900 dark:text-gold-300">
                                      🏆 Usando créditos de prêmio:{' '}
                                      {formatCurrency(p.prizeCreditUsed)} •{' '}
                                      {pixDue > 0 ? (
                                        <span className="text-brand-700 dark:text-brand-300">
                                          PIX a conferir:{' '}
                                          {formatCurrency(pixDue)}
                                        </span>
                                      ) : (
                                        <span className="text-brand-700 dark:text-brand-300">
                                          100% coberto por créditos (sem PIX
                                          adicional)
                                        </span>
                                      )}
                                    </p>
                                    {p.prizeCreditUsages &&
                                      p.prizeCreditUsages.length > 0 && (
                                        <div className="mt-1 space-y-1 text-[11px] text-amber-800/90 dark:text-amber-200/90">
                                          {p.prizeCreditUsages.map((u) => (
                                            <div
                                              key={u.id}
                                              className="flex flex-wrap items-center gap-1.5"
                                            >
                                              <span>
                                                Origem:{' '}
                                                <strong>
                                                  {u.sourcePool
                                                    ? `${u.sourcePool.name} (${u.sourcePool.drawReference})`
                                                    : 'Bolão premiado'}
                                                </strong>{' '}
                                                ({formatCurrency(u.amount)})
                                              </span>
                                              {u.isCrossOrganizer && (
                                                <span
                                                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                                    u.settledAt
                                                      ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-500/35 dark:bg-brand-500/15 dark:text-brand-300'
                                                      : 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:text-indigo-300'
                                                  }`}
                                                >
                                                  {u.settledAt
                                                    ? `✓ Repassado por ${getUserDisplayName(u.sourcePool?.createdBy)}`
                                                    : `A receber do organizador ${getUserDisplayName(u.sourcePool?.createdBy)}`}
                                                </span>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                  </div>
                                );
                              })()}

                            {p.notes && (
                              <p className="mt-2 text-xs italic text-slate-500 dark:text-slate-400">
                                Obs: &ldquo;{p.notes}&rdquo;
                              </p>
                            )}

                            {isRefunded && (
                              <div className="mt-2.5 rounded-lg border border-sky-200 bg-sky-50/90 px-3 py-2 text-xs text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200">
                                <p className="font-semibold">
                                  ↩️ Participante exerceu o direito ao
                                  arrependimento
                                  <RegretRightTooltip align="left" />
                                  {p.refundedAt
                                    ? ` em ${formatDateTime(p.refundedAt)}`
                                    : ''}
                                  . O valor pago foi devolvido como crédito na
                                  carteira dele.
                                </p>
                                {p.refundReason && (
                                  <p className="mt-0.5 text-[11px] italic">
                                    Motivo: &ldquo;{p.refundReason}&rdquo;
                                  </p>
                                )}
                              </div>
                            )}

                            {hasActions && (
                              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-800/80">
                                <div className="flex flex-wrap items-center gap-2">
                                  {p.receiptUrl && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openAuthenticatedFile(
                                          p.receiptUrl!,
                                        ).catch((err) =>
                                          setError(
                                            extractErrorMessage(
                                              err,
                                              'Não foi possível abrir o comprovante.',
                                            ),
                                          ),
                                        )
                                      }
                                      className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-200 bg-sky-50 px-3 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-100 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300 dark:hover:bg-sky-500/20"
                                    >
                                      <Receipt className="h-3.5 w-3.5" />
                                      Ver comprovante
                                      <ExternalLink className="h-3 w-3" />
                                    </button>
                                  )}
                                  {whatsappUrl && (
                                    <a
                                      href={whatsappUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title={
                                        p.paymentStatus === 'PENDING'
                                          ? 'Enviar lembrete do PIX pelo WhatsApp'
                                          : 'Enviar confirmação pelo WhatsApp'
                                      }
                                      className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                                    >
                                      <MessageCircle className="h-3.5 w-3.5" />
                                      {p.paymentStatus === 'PENDING'
                                        ? 'Lembrar PIX (WhatsApp)'
                                        : 'Avisar no WhatsApp'}
                                    </a>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  {canConfirm && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handlePaymentAction(p.id, 'confirm')
                                      }
                                      className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      {isFullCredit
                                        ? 'Confirmar Créditos'
                                        : 'Confirmar PIX'}
                                    </button>
                                  )}
                                  {canReject && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handlePaymentAction(p.id, 'reject')
                                      }
                                      className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                                    >
                                      <XCircle className="h-3.5 w-3.5" />
                                      Recusar
                                    </button>
                                  )}
                                  {canRevert && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handlePaymentAction(p.id, 'revert')
                                      }
                                      title="Voltar para pendente"
                                      className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                                    >
                                      <RotateCcw className="h-3.5 w-3.5" />
                                      Voltar p/ Pendente
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </section>
              )}

              {/* ABA 3: JOGOS */}
              {activeTab === 'games' && (() => {
                const draws = pool.draws || [];
                const activeDraw =
                  draws.length > 0
                    ? draws.find((d) => d.id === selectedDrawId) || null
                    : null;
                const baseBudgetForGames =
                  pool.stats.totalQuotasAmount ?? pool.stats.totalRaised;
                const reinvestedBudget = pool.reinvestedPrizeTotal ?? 0;
                const budgetForGames = Number(
                  (baseBudgetForGames + reinvestedBudget).toFixed(2),
                );
                const spentOnGames = pool.totalGamesCost ?? 0;
                const availableForGames = Number(
                  (budgetForGames - spentOnGames).toFixed(2),
                );
                const visibleGames =
                  draws.length > 0 && selectedDrawId
                    ? pool.games.filter((g) => g.drawId === selectedDrawId)
                    : pool.games;
                const remainingDrawsCount = draws.filter(
                  (d) => d.status !== 'FINISHED',
                ).length;
                const suggestedPerRemainingDraw =
                  remainingDrawsCount > 0 && availableForGames > 0
                    ? Number((availableForGames / remainingDrawsCount).toFixed(2))
                    : null;
                const editingGameObj = editingGameId
                  ? pool.games.find((g) => g.id === editingGameId)
                  : null;
                const editingGameOldCost = editingGameObj?.gameCost ?? 0;
                const projectedAvailableAfterLive =
                  liveGameCost !== null
                    ? Number(
                        (
                          availableForGames +
                          editingGameOldCost -
                          liveGameCost
                        ).toFixed(2),
                      )
                    : null;
                const remainingSimpleBets =
                  ltConfig && ltConfig.betPrice > 0 && availableForGames > 0
                    ? Math.floor(availableForGames / ltConfig.betPrice)
                    : 0;

                return (
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Jogos / Dezenas Apostadas ({visibleGames.length}
                      {activeDraw ? ` em #${activeDraw.sequence}` : ''})
                    </h3>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        availableForGames >= 0
                          ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                      }`}
                    >
                      {availableForGames >= 0
                        ? `Disponível: ${formatCurrency(availableForGames)}`
                        : `Excedente: ${formatCurrency(availableForGames)}`}
                    </span>
                  </div>

                  <MultiDrawSelectorBar
                    pool={pool}
                    selectedDrawId={selectedDrawId}
                    onSelectDraw={setSelectedDrawId}
                    onRefresh={refreshSelected}
                    onFeedback={setFeedback}
                    onError={setError}
                    mode="games"
                  />

                  {/* Resumo financeiro para montagem dos jogos */}
                  <div className="mb-5 grid gap-2.5 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/70">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {reinvestedBudget > 0
                          ? 'Caixa Total p/ Jogos'
                          : 'Arrecadado p/ Jogos'}
                      </p>
                      <p className="mt-0.5 font-display text-base font-extrabold text-slate-900 dark:text-white">
                        {formatCurrency(budgetForGames)}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {pool.stats.confirmedQuotas} cota(s) confirmada(s)
                        {reinvestedBudget > 0
                          ? ` + ${formatCurrency(reinvestedBudget)} reinvestido`
                          : ''}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/70">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Custo Total dos Jogos
                      </p>
                      <p className="mt-0.5 font-display text-base font-extrabold text-amber-700 dark:text-gold-300">
                        {formatCurrency(spentOnGames)}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {pool.games.length}{' '}
                        {pool.games.length === 1
                          ? 'jogo cadastrado'
                          : 'jogos cadastrados'}
                      </p>
                    </div>
                    <div
                      className={`rounded-xl border px-3.5 py-2.5 ${
                        availableForGames >= 0
                          ? 'border-brand-200 bg-brand-50/80 dark:border-brand-500/30 dark:bg-brand-500/10'
                          : 'border-rose-200 bg-rose-50/80 dark:border-rose-500/30 dark:bg-rose-500/10'
                      }`}
                    >
                      <p
                        className={`text-[11px] font-semibold uppercase tracking-wide ${
                          availableForGames >= 0
                            ? 'text-brand-800 dark:text-brand-300'
                            : 'text-rose-800 dark:text-rose-300'
                        }`}
                      >
                        {availableForGames >= 0
                          ? 'Saldo Livre Disponível'
                          : 'Acima do Caixa'}
                      </p>
                      <p
                        className={`mt-0.5 font-display text-base font-extrabold ${
                          availableForGames >= 0
                            ? 'text-brand-700 dark:text-brand-300'
                            : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {formatCurrency(availableForGames)}
                      </p>
                      <p className="text-[10px] text-slate-600 dark:text-slate-400">
                        {availableForGames < 0
                          ? 'Custo dos jogos ultrapassa o caixa'
                          : suggestedPerRemainingDraw !== null &&
                              draws.length > 1
                            ? `Ref.: ≈ ${formatCurrency(suggestedPerRemainingDraw)} / concurso restante`
                            : remainingSimpleBets > 0
                              ? `≈ ${remainingSimpleBets} ${remainingSimpleBets === 1 ? 'aposta simples' : 'apostas simples'}`
                              : 'Saldo zerado ou menor que 1 aposta'}
                      </p>
                    </div>
                  </div>

                  <form
                    onSubmit={handleSaveGame}
                    className="mb-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/80"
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
                        disabled={
                          savingGame || (gameCount > 0 && !isGameInputValid)
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400 sm:col-span-3"
                      >
                        <Plus className="h-4 w-4" />
                        {editingGameId ? 'Salvar Jogo' : 'Adicionar'}
                      </button>
                    </div>

                    {invalidRangeNumbers.length > 0 && ltConfig && (
                      <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                        Dezena(s) fora do volante de {ltConfig.name}:{' '}
                        <strong>{invalidRangeNumbers.join(', ')}</strong>.
                        Permitido apenas do{' '}
                        {String(ltConfig.numberRangeMin).padStart(2, '0')} ao{' '}
                        {String(ltConfig.numberRangeMax).padStart(2, '0')}.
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
                        Informe pelo menos {ltConfig.minNumbers} dezenas
                        distintas para {ltConfig.name} (faltam{' '}
                        {ltConfig.minNumbers - gameCount}).
                      </p>
                    )}
                    {ltConfig && isGameCountAboveMax && (
                      <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                        O máximo permitido para {ltConfig.name} são{' '}
                        {ltConfig.maxNumbers} dezenas (você informou {gameCount}
                        ).
                      </p>
                    )}
                    {ltConfig && liveGameCost !== null && (
                      <div className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-xs text-brand-900 dark:border-brand-500/25 dark:bg-brand-500/10 dark:text-brand-200">
                        <strong>{gameCount} dezenas</strong> em {ltConfig.name}{' '}
                        equivalem a{' '}
                        <strong>
                          {liveCombinations.toLocaleString('pt-BR')}{' '}
                          {liveCombinations === 1
                            ? 'jogo simples'
                            : 'jogos simples'}
                        </strong>{' '}
                        × {formatCurrency(ltConfig.betPrice)} ={' '}
                        <strong className="text-brand-700 dark:text-gold-300">
                          {formatCurrency(liveGameCost)}
                        </strong>
                        {projectedAvailableAfterLive !== null && (
                          <>
                            {' '}
                            • Saldo após este jogo:{' '}
                            <strong
                              className={
                                projectedAvailableAfterLive >= 0
                                  ? 'text-brand-700 dark:text-brand-300'
                                  : 'text-rose-600 dark:text-rose-400'
                              }
                            >
                              {formatCurrency(projectedAvailableAfterLive)}
                            </strong>
                          </>
                        )}
                      </div>
                    )}
                  </form>

                  {visibleGames.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                      {activeDraw
                        ? `Nenhum jogo cadastrado no concurso #${activeDraw.sequence} (${activeDraw.drawReference}) ainda.`
                        : 'Nenhum jogo cadastrado neste bolão ainda.'}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {visibleGames.map((game) => {
                        const gameDraw = game.drawId
                          ? draws.find((d) => d.id === game.drawId)
                          : null;
                        const hasResult = gameDraw
                          ? gameDraw.drawnNumbersList.length > 0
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
                                  const isHit =
                                    hasResult && matchedSet.has(num);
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
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
                );
              })()}

              {/* ABA 4: BILHETES */}
              {activeTab === 'tickets' && (() => {
                const ticketDraws = pool.draws || [];
                const visibleTickets =
                  ticketDraws.length > 0 && selectedDrawId
                    ? pool.tickets.filter((t) => t.drawId === selectedDrawId)
                    : pool.tickets;
                return (
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
                  <h3 className="mb-4 font-display text-base font-bold text-slate-900 dark:text-white">
                    Bilhetes Registrados ({visibleTickets.length})
                  </h3>

                  <MultiDrawSelectorBar
                    pool={pool}
                    selectedDrawId={selectedDrawId}
                    onSelectDraw={setSelectedDrawId}
                    onRefresh={refreshSelected}
                    onFeedback={setFeedback}
                    onError={setError}
                    mode="tickets"
                  />

                  <form
                    onSubmit={handleUploadTicket}
                    className="mb-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/80"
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
                            setError(
                              'O bilhete excede o limite máximo de 500 KB.',
                            );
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

                  {visibleTickets.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                      Nenhum bilhete anexado ainda.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {visibleTickets.map((ticket) => {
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
                                  openAuthenticatedFile(ticket.fileUrl).catch(
                                    (err) =>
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
                                  openAuthenticatedFile(ticket.fileUrl).catch(
                                    (err) =>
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
                                  openAuthenticatedFile(ticket.fileUrl).catch(
                                    (err) =>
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
                              <button
                                onClick={() => handleRemoveTicket(ticket.id)}
                                title="Remover bilhete"
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
                );
              })()}

              {/* ABA: RECADO DO ORGANIZADOR */}
              {activeTab === 'message' && (
                <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
                  <div>
                    <h3 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                      <MessageSquareText className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                      Recado do Organizador
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Escreva informações importantes sobre o bolão (registro
                      das apostas, sobra de caixa, orientações ou mensagem de
                      boa sorte). O texto aparece em destaque na tela do bolão e
                      segue automaticamente no <strong>E-mail de Resumo</strong>
                      .
                    </p>
                  </div>

                  <form onSubmit={handleSaveClosingNotes} className="space-y-4">
                    <textarea
                      rows={5}
                      value={closingNotesInput}
                      onChange={(e) => setClosingNotesInput(e.target.value)}
                      placeholder="Ex.: Jogos registrados na lotérica central. Sobrou R$ 10,00 que ficará de crédito para o próximo bolão. Boa sorte a todos!"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
                    />

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {closingNotesInput.trim() && (
                        <button
                          type="button"
                          onClick={() => setClosingNotesInput('')}
                          disabled={savingClosingNotes}
                          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          Limpar texto
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={savingClosingNotes}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                      >
                        <MessageSquareText className="h-3.5 w-3.5" />
                        {savingClosingNotes ? 'Salvando...' : 'Salvar Recado'}
                      </button>
                    </div>
                  </form>

                  {closingNotesInput.trim() && (
                    <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Prévia na tela do bolão
                      </p>
                      <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-4 dark:border-sky-500/30 dark:bg-sky-500/10">
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
                            <MessageSquareText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-display text-xs font-bold uppercase tracking-wide text-sky-900 dark:text-sky-200">
                              Recado do Organizador
                            </p>
                            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-sky-950 dark:text-sky-100">
                              {closingNotesInput.trim()}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* ABA 5: RESULTADO */}
              {activeTab === 'result' && (
                <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm dark:border-gold-500/30 dark:bg-slate-900/80 dark:shadow-none">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {pool.draws && pool.draws.length > 0
                        ? 'Resultados por Concurso & Destino dos Prêmios'
                        : 'Resultado do Sorteio e Conferência'}
                    </h3>
                    {pool.drawnNumbersList &&
                      pool.drawnNumbersList.length > 0 && (
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-gold-500/20 dark:text-gold-300">
                          Maior pontuação: {pool.bestHitsCount ?? 0}{' '}
                          {(pool.bestHitsCount ?? 0) === 1
                            ? 'acerto'
                            : 'acertos'}
                        </span>
                      )}
                  </div>

                  {pool.draws && pool.draws.length > 0 && (
                    <div className="mb-6">
                      <MultiDrawResultsPanel
                        pool={pool}
                        onRefresh={refreshSelected}
                        onFeedback={setFeedback}
                        onError={setError}
                      />
                    </div>
                  )}

                  {pool.drawnNumbersList &&
                  pool.drawnNumbersList.length > 0 ? (
                    <>
                      <div className="mb-5 space-y-3">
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
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>
                            {pool.resultRecordedAt
                              ? `Consumido da Central de Resultados em ${formatDateTime(pool.resultRecordedAt)}`
                              : 'Consumido da Central de Resultados'}
                          </span>
                          <Link
                            to="/resultados"
                            className="inline-flex items-center gap-1 font-semibold text-amber-700 underline hover:text-amber-600 dark:text-gold-300 dark:hover:text-gold-200"
                          >
                            Gerenciar dezenas na Central de Resultados
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>

                      <form
                        onSubmit={handleSaveResult}
                        className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/80"
                      >
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                          Eventuais Prêmios e Divulgação
                        </p>

                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 dark:border-brand-500/25 dark:bg-brand-500/10">
                          <label className="mb-1.5 block text-xs font-bold text-emerald-900 dark:text-brand-200">
                            Prêmio Recebido pelo Bolão (R$) — opcional (preencha
                            se o bolão foi contemplado)
                          </label>
                          <div className="grid gap-3 sm:grid-cols-2 sm:items-center">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={wonPrizeInput}
                              onChange={(e) => setWonPrizeInput(e.target.value)}
                              placeholder="Ex: 1500.00 (deixe vazio se não houve prêmio)"
                              className="w-full rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
                            />
                            {Number(wonPrizeInput) > 0 &&
                              pool.stats.confirmedQuotas > 0 && (
                                <div className="rounded-xl border border-brand-200 bg-white/90 px-3 py-2 text-xs text-slate-700 dark:border-brand-500/30 dark:bg-slate-950/70 dark:text-slate-200">
                                  <span className="block text-[10px] font-bold uppercase tracking-wide text-brand-700 dark:text-brand-300">
                                    Prévia do rateio ({pool.stats.confirmedQuotas}{' '}
                                    {pool.stats.confirmedQuotas === 1
                                      ? 'cota confirmada'
                                      : 'cotas confirmadas'}
                                    )
                                  </span>
                                  <strong className="font-display text-sm text-brand-700 dark:text-brand-300">
                                    {formatCurrency(
                                      Number(wonPrizeInput) /
                                        pool.stats.confirmedQuotas,
                                    )}
                                  </strong>{' '}
                                  por cota
                                </div>
                              )}
                          </div>
                        </div>

                        <input
                          type="text"
                          value={resultNotesInput}
                          onChange={(e) => setResultNotesInput(e.target.value)}
                          placeholder="Observação sobre a premiação (opcional, ex: Acertamos 1 quadra!)"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
                        />

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="submit"
                            disabled={savingResult}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-400 disabled:opacity-60 dark:bg-gold-500 dark:text-slate-950 dark:hover:bg-gold-400"
                          >
                            <Trophy className="h-3.5 w-3.5" />
                            {savingResult
                              ? 'Salvando...'
                              : 'Salvar Premiação'}
                          </button>

                          {pool.wonPrizeAmount && pool.wonPrizeAmount > 0 && (
                            <button
                              type="button"
                              disabled={savingResult}
                              onClick={handleRevertPoolPrize}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Estornar / Zerar Prêmio
                            </button>
                          )}

                          <a
                            href={buildWhatsAppUrl(
                              buildPoolResultWhatsAppMessage({
                                poolName: pool.name,
                                lotteryType: pool.lotteryType,
                                drawReference: pool.drawReference,
                                drawnNumbersList: pool.drawnNumbersList || [],
                                bestHitsCount: pool.bestHitsCount ?? 0,
                                wonPrizeAmount: pool.wonPrizeAmount,
                                poolId: pool.id,
                              }),
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            Compartilhar no WhatsApp
                          </a>
                        </div>
                      </form>
                    </>
                  ) : (
                    <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-5 text-center dark:border-gold-500/30 dark:bg-gold-500/10">
                      <Trophy className="mx-auto mb-2 h-8 w-8 text-amber-500 dark:text-gold-400" />
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        Aguardando resultado na Central de Resultados
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        O cadastro das dezenas sorteadas agora é feito
                        exclusivamente na <strong>Central de Resultados</strong>{' '}
                        para <strong>{pool.lotteryType}</strong> ({pool.drawReference}
                        ). Assim que lançado lá, aparecerá aqui automaticamente
                        para informar eventuais prêmios e enviar o e-mail aos
                        participantes.
                      </p>
                      <Link
                        to="/resultados"
                        className="mt-3.5 inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-400 dark:bg-gold-500 dark:text-slate-950 dark:hover:bg-gold-400"
                      >
                        <Trophy className="h-3.5 w-3.5" />
                        Ir para a Central de Resultados
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  )}

                  {/* Rateio do Prêmio por Cotista (quando premiado) */}
                  {pool.wonPrizeAmount &&
                    pool.wonPrizeAmount > 0 &&
                    pool.prizeDistribution &&
                    pool.prizeDistribution.length > 0 &&
                    (() => {
                      const paidCount = pool.prizeDistribution.filter(
                        (i) => i.prizePaid,
                      ).length;
                      const totalCount = pool.prizeDistribution.length;
                      const totalCreditUsedAmount = Number(
                        pool.prizeDistribution
                          .reduce(
                            (sum, i) => sum + (i.creditUsedAmount ?? 0),
                            0,
                          )
                          .toFixed(2),
                      );
                      const totalPaidAmount = Number(
                        pool.prizeDistribution
                          .filter((i) => i.prizePaid)
                          .reduce((sum, i) => sum + i.prizeShare, 0)
                          .toFixed(2),
                      );
                      const remainingAmount = Number(
                        pool.prizeDistribution
                          .reduce(
                            (sum, i) =>
                              sum +
                              (i.remainingPrizeToPay ??
                                (i.prizePaid ? 0 : i.prizeShare)),
                            0,
                          )
                          .toFixed(2),
                      );
                      return (
                        <div className="mt-6 space-y-4 rounded-2xl border border-brand-300 bg-brand-50/50 p-5 dark:border-brand-500/30 dark:bg-brand-500/10">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h4 className="flex items-center gap-2 font-display text-base font-extrabold text-brand-800 dark:text-brand-300">
                                <Trophy className="h-4 w-4 text-amber-500 dark:text-gold-400" />
                                Rateio e Pagamento do Prêmio por Cotista
                              </h4>
                              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                                Divisão proporcional às{' '}
                                <strong>{pool.stats.confirmedQuotas}</strong>{' '}
                                cota(s) confirmada(s) •{' '}
                                <strong className="text-brand-700 dark:text-brand-300">
                                  {paidCount}/{totalCount} pago(s)
                                </strong>
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <span className="rounded-xl border border-brand-200 bg-white px-3 py-1.5 text-xs font-bold text-brand-800 dark:border-brand-500/30 dark:bg-slate-950/70 dark:text-brand-300">
                                Prêmio Total:{' '}
                                {formatCurrency(pool.wonPrizeAmount)}
                              </span>
                              {pool.prizePerQuota && (
                                <span className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 dark:border-gold-500/30 dark:bg-gold-500/15 dark:text-gold-300">
                                  Por Cota: {formatCurrency(pool.prizePerQuota)}
                                </span>
                              )}
                              <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                                Pago: {formatCurrency(totalPaidAmount)}
                              </span>
                              {totalCreditUsedAmount > 0 && (
                                <span className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300">
                                  Em créditos:{' '}
                                  {formatCurrency(totalCreditUsedAmount)}
                                </span>
                              )}
                              <span className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                                Falta: {formatCurrency(remainingAmount)}
                              </span>
                            </div>
                          </div>

                          <div className="overflow-x-auto rounded-xl border border-brand-200/80 bg-white dark:border-slate-800 dark:bg-slate-950/70">
                            <table className="w-full text-left text-xs">
                              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                                <tr>
                                  <th className="px-4 py-2.5">Cotista</th>
                                  <th className="px-4 py-2.5">Chave PIX</th>
                                  <th className="px-4 py-2.5 text-center">
                                    Cotas
                                  </th>
                                  <th className="px-4 py-2.5 text-right">
                                    Prêmio a Receber
                                  </th>
                                  <th className="px-4 py-2.5 text-right">
                                    Pagamento
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                                {pool.prizeDistribution.map((item) => (
                                  <tr key={item.userId}>
                                    <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">
                                      <div>{item.displayName}</div>
                                      <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                                        {item.percentage.toFixed(2)}% do bolão
                                      </span>
                                    </td>
                                    <td className="px-4 py-2.5">
                                      {item.pixKey ? (
                                        <div className="flex items-center gap-1.5">
                                          <code className="max-w-[180px] truncate rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                                            {item.pixKey}
                                          </code>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleCopyPixKey(
                                                item.userId,
                                                item.pixKey!,
                                              )
                                            }
                                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                                          >
                                            {copiedPixUserId === item.userId ? (
                                              <>
                                                <Check className="h-3 w-3 text-brand-600" />
                                                Copiado
                                              </>
                                            ) : (
                                              <>
                                                <Copy className="h-3 w-3" />
                                                Copiar
                                              </>
                                            )}
                                          </button>
                                        </div>
                                      ) : (
                                        <span className="text-[11px] italic text-slate-400 dark:text-slate-500">
                                          Não informada
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-4 py-2.5 text-center text-slate-600 dark:text-slate-300">
                                      {item.quotas}
                                    </td>
                                    <td className="px-4 py-2.5 text-right">
                                      <div className="font-display text-sm font-extrabold text-brand-700 dark:text-brand-300">
                                        {formatCurrency(item.prizeShare)}
                                      </div>
                                      {item.creditUsedAmount !== undefined &&
                                        item.creditUsedAmount > 0 && (
                                          <div className="mt-0.5 space-y-0.5 text-[10px]">
                                            <span className="block font-semibold text-sky-700 dark:text-sky-300">
                                              Crédito usado:{' '}
                                              {formatCurrency(
                                                item.creditUsedAmount,
                                              )}
                                            </span>
                                            <span className="block font-bold text-amber-700 dark:text-gold-300">
                                              Restante p/ PIX:{' '}
                                              {formatCurrency(
                                                item.remainingPrizeToPay ?? 0,
                                              )}
                                            </span>
                                            {item.creditUsedTargets
                                              ?.filter((t) => t.isCrossOrganizer)
                                              .map((t, idx) => (
                                                <span
                                                  key={t.usageId || `${t.poolId}-${idx}`}
                                                  className={`mt-0.5 inline-block rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                                                    t.settledAt
                                                      ? 'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300'
                                                      : 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:text-indigo-300'
                                                  }`}
                                                >
                                                  {t.settledAt
                                                    ? `✓ Repassado ${formatCurrency(t.amount)} → ${t.targetOrganizerName}`
                                                    : `Repassar ${formatCurrency(t.amount)} → ${t.targetOrganizerName} (${t.poolName})`}
                                                </span>
                                              ))}
                                          </div>
                                        )}
                                    </td>
                                    <td className="px-4 py-2.5 text-right">
                                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                                        {item.prizePaid ? (
                                          <>
                                            <span
                                              title={
                                                item.prizePaidAt
                                                  ? `Pago em ${formatDateTime(item.prizePaidAt)}`
                                                  : undefined
                                              }
                                              className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
                                            >
                                              <CheckCircle2 className="h-3 w-3" />
                                              Pago
                                            </span>
                                            <button
                                              type="button"
                                              disabled={
                                                updatingPayoutUserId ===
                                                item.userId
                                              }
                                              onClick={() =>
                                                handleTogglePrizePayout(
                                                  item.userId,
                                                  false,
                                                )
                                              }
                                              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                                            >
                                              Desfazer
                                            </button>
                                          </>
                                        ) : (
                                          <>
                                            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-gold-500/30 dark:bg-gold-500/10 dark:text-gold-300">
                                              Pendente
                                            </span>
                                            <button
                                              type="button"
                                              disabled={
                                                updatingPayoutUserId ===
                                                item.userId
                                              }
                                              onClick={() =>
                                                handleTogglePrizePayout(
                                                  item.userId,
                                                  true,
                                                )
                                              }
                                              className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-brand-500 disabled:opacity-50 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                                            >
                                              <Check className="h-3 w-3" />
                                              {updatingPayoutUserId ===
                                              item.userId
                                                ? 'Salvando...'
                                                : 'Marcar Pago'}
                                            </button>
                                          </>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    })()}
                </section>
              )}
            </div>
          )}
        </div>
      </div>

      {showCreateModal && (
        <PoolFormModal
          onClose={() => setShowCreateModal(false)}
          onSaved={async () => {
            await loadPools();
          }}
        />
      )}

      {showEditModal && pool && (
        <PoolFormModal
          pool={pool}
          onClose={() => setShowEditModal(false)}
          onSaved={refreshSelected}
        />
      )}

      {showCloseModal && pool && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-gold-500/15 dark:text-gold-300">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Fechar Bolão para Novas Apostas
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {pool.name} • {pool.lotteryType}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCloseModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmClosePool} className="mt-4 space-y-4">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Ao fechar o bolão, não serão aceitas novas participações. Nenhum
                e-mail será enviado agora — após cadastrar os jogos, acesse a
                aba <strong>Divulgação</strong> para conferir a prévia e enviar
                os e-mails.
              </p>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <MessageSquareText className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  Recado / Aviso do Organizador (opcional)
                </label>
                <textarea
                  rows={4}
                  value={closingNotesInput}
                  onChange={(e) => setClosingNotesInput(e.target.value)}
                  placeholder="Escreva algo importante para os participantes (ex.: onde os jogos foram registrados, sobra de caixa, orientações ou uma mensagem de boa sorte)..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Esse texto aparecerá em destaque na tela do bolão e será
                  enviado junto no E-mail de Resumo (você também poderá editá-lo
                  depois antes de enviar o e-mail).
                </p>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCloseModal(false)}
                  disabled={emailActionLoading}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={emailActionLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white hover:bg-amber-400 disabled:opacity-60 dark:bg-gold-500 dark:text-slate-950 dark:hover:bg-gold-400"
                >
                  <Lock className="h-3.5 w-3.5" />
                  {emailActionLoading ? 'Fechando...' : 'Confirmar Fechamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
