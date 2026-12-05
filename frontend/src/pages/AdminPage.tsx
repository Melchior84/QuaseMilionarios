import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Copy,
  Crown,
  Dices,
  Egg,
  ExternalLink,
  FileSearch,
  Flag,
  Flame,
  GitMerge,
  Globe,
  KeyRound,
  Layers,
  LayoutTemplate,
  MessageCircle,
  MessageSquareText,
  PartyPopper,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  Ticket,
  Trash2,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { AdminBillingPanel } from '../components/AdminBillingPanel';
import { FeedbackThread } from '../components/FeedbackThread';
import { useAuth } from '../contexts/AuthContext';
import {
  api,
  extractErrorMessage,
  openAuthenticatedFile,
} from '../services/api';
import {
  AppUser,
  FeedbackStatus,
  LotteryGameType,
  OrganizerSettlementItem,
  OrganizerSettlementPair,
  OrganizerSettlementsResponse,
  PoolGroupItem,
  PoolParticipation,
  PoolSummary,
  PrizeWithdrawalRequestItem,
  TrustedDomain,
  UserFeedbackItem,
} from '../types';
import {
  FEEDBACK_CATEGORY_META,
  FEEDBACK_STATUS_META,
} from './FeedbackPage';
import {
  calculateCombinations,
  EFFECTIVE_POOL_STATUS_META,
  formatCurrency,
  formatDateTime,
  getUserDisplayName,
} from '../utils/format';
import {
  buildTempPasswordWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/whatsapp';

export function AdminPage() {
  const { user: currentUser, refreshUser } = useAuth();
  const [tab, setTab] = useState<
    | 'payments'
    | 'pools'
    | 'withdrawals'
    | 'settlements'
    | 'users'
    | 'groups'
    | 'domains'
    | 'lottery-types'
    | 'feedbacks'
    | 'home-page'
    | 'billing'
  >('payments');

  const [groups, setGroups] = useState<PoolGroupItem[]>([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [savingGroup, setSavingGroup] = useState(false);
  const [userGroupsModal, setUserGroupsModal] = useState<{
    user: AppUser;
    mode: 'approve' | 'edit';
    selectedGroupIds: string[];
  } | null>(null);
  const [savingUserGroups, setSavingUserGroups] = useState(false);

  const [adminPools, setAdminPools] = useState<PoolSummary[]>([]);
  const [adminPoolsFilter, setAdminPoolsFilter] = useState<
    'ACTIVE' | 'FINISHED' | 'ALL'
  >('ACTIVE');
  const [adminPoolsSearch, setAdminPoolsSearch] = useState('');
  const [rewindDraft, setRewindDraft] = useState<{
    poolId: string;
    targetStatus:
      | 'OPEN'
      | 'VALIDATING_PARTICIPANTS'
      | 'AWAITING_DRAW'
      | 'AWAITING_RESULT';
    newJoinDeadlineAt: string;
    reason: string;
  } | null>(null);
  const [savingRewind, setSavingRewind] = useState(false);
  const [rewindFeedback, setRewindFeedback] = useState('');

  const [pendingPayments, setPendingPayments] = useState<PoolParticipation[]>(
    [],
  );
  const [withdrawals, setWithdrawals] = useState<PrizeWithdrawalRequestItem[]>(
    [],
  );
  const [settlements, setSettlements] =
    useState<OrganizerSettlementsResponse>({
      totalPendingCount: 0,
      totalPendingAmount: 0,
      pendingPairs: [],
      items: [],
    });
  const [processingSettlementKey, setProcessingSettlementKey] = useState<
    string | null
  >(null);
  const [copiedSettlementPixKey, setCopiedSettlementPixKey] = useState<
    string | null
  >(null);
  const [processingWithdrawalId, setProcessingWithdrawalId] = useState<
    string | null
  >(null);
  const [copiedWithdrawalPixId, setCopiedWithdrawalPixId] = useState<
    string | null
  >(null);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userSearchField, setUserSearchField] = useState<
    'ALL' | 'NAME' | 'EMAIL' | 'PHONE' | 'CPF'
  >('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState<
    'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'
  >('ALL');
  const [userOnlyDuplicates, setUserOnlyDuplicates] = useState(false);
  const [showMergePanel, setShowMergePanel] = useState(false);
  const [mergeSourceId, setMergeSourceId] = useState('');
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [mergingUsers, setMergingUsers] = useState(false);
  const [mergeSuccess, setMergeSuccess] = useState('');
  const [domains, setDomains] = useState<TrustedDomain[]>([]);
  const [lotteryTypes, setLotteryTypes] = useState<LotteryGameType[]>([]);
  const [feedbacks, setFeedbacks] = useState<UserFeedbackItem[]>([]);
  const [feedbackFilter, setFeedbackFilter] = useState<FeedbackStatus | 'ALL'>(
    'OPEN',
  );
  const [statusDrafts, setStatusDrafts] = useState<
    Record<string, FeedbackStatus>
  >({});
  const [savingFeedbackId, setSavingFeedbackId] = useState<string | null>(null);
  const [expandedFeedbackIds, setExpandedFeedbackIds] = useState<
    Record<string, boolean>
  >({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [error, setError] = useState('');

  const [newDomain, setNewDomain] = useState('');
  const [newDomainDesc, setNewDomainDesc] = useState('');
  const [savingDomain, setSavingDomain] = useState(false);

  // Configuração da Página Inicial
  const [homePageVariant, setHomePageVariant] = useState<
    'CLASSIC' | 'YEAR_END' | 'SAO_JOAO' | 'INDEPENDENCE' | 'EASTER'
  >('CLASSIC');
  const [savingHomeVariant, setSavingHomeVariant] = useState(false);
  const [homeVariantFeedback, setHomeVariantFeedback] = useState('');

  // Reset de senha / senha provisória
  const [resettingUserId, setResettingUserId] = useState<string | null>(null);
  const [tempPasswordModal, setTempPasswordModal] = useState<{
    userName: string;
    email: string;
    temporaryPassword: string;
    whatsappPhone?: string | null;
  } | null>(null);
  const [copiedTempPass, setCopiedTempPass] = useState(false);

  // Form de Tipos de Jogos
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [ltName, setLtName] = useState('');
  const [ltBetPrice, setLtBetPrice] = useState('');
  const [ltMinNumbers, setLtMinNumbers] = useState('6');
  const [ltMaxNumbers, setLtMaxNumbers] = useState('15');
  const [ltDrawnNumbersCount, setLtDrawnNumbersCount] = useState('6');
  const [ltRangeMin, setLtRangeMin] = useState('1');
  const [ltRangeMax, setLtRangeMax] = useState('60');
  const [ltDescription, setLtDescription] = useState('');
  const [savingLotteryType, setSavingLotteryType] = useState(false);

  const loadAll = useCallback(async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
      setError('');
    }
    try {
      const [
        paymentsRes,
        poolsRes,
        withdrawalsRes,
        settlementsRes,
        usersRes,
        groupsRes,
        domainsRes,
        lotteryTypesRes,
        feedbacksRes,
        siteConfigRes,
      ] = await Promise.all([
        api.get<PoolParticipation[]>('/participations/pending'),
        api
          .get<PoolSummary[]>('/pools')
          .catch(() => ({ data: [] as PoolSummary[] })),
        api
          .get<PrizeWithdrawalRequestItem[]>('/wallet/admin/withdrawals')
          .catch(() => ({ data: [] as PrizeWithdrawalRequestItem[] })),
        api
          .get<OrganizerSettlementsResponse>('/wallet/admin/settlements')
          .catch(() => ({
            data: {
              totalPendingCount: 0,
              totalPendingAmount: 0,
              pendingPairs: [],
              items: [],
            } as OrganizerSettlementsResponse,
          })),
        api.get<AppUser[]>('/users'),
        api
          .get<PoolGroupItem[]>('/groups/all')
          .catch(() => ({ data: [] as PoolGroupItem[] })),
        api.get<TrustedDomain[]>('/trusted-domains'),
        api.get<LotteryGameType[]>('/lottery-types/all'),
        api
          .get<UserFeedbackItem[]>('/feedback')
          .catch(() => ({ data: [] as UserFeedbackItem[] })),
        api
          .get<{
            homePageVariant:
              | 'CLASSIC'
              | 'YEAR_END'
              | 'SAO_JOAO'
              | 'INDEPENDENCE'
              | 'EASTER';
          }>('/public/site-config')
          .catch(() => ({
            data: { homePageVariant: 'CLASSIC' as const },
          })),
      ]);
      setPendingPayments(paymentsRes.data);
      setAdminPools(poolsRes.data);
      setWithdrawals(withdrawalsRes.data);
      setSettlements(settlementsRes.data);
      setUsers(usersRes.data);
      setGroups(groupsRes.data);
      setDomains(domainsRes.data);
      setLotteryTypes(lotteryTypesRes.data);
      setFeedbacks(feedbacksRes.data);
      setStatusDrafts((prev) => {
        const next = { ...prev };
        for (const fb of feedbacksRes.data) {
          if (next[fb.id] === undefined) {
            next[fb.id] = fb.status;
          }
        }
        return next;
      });
      setHomePageVariant(siteConfigRes.data.homePageVariant);
      setLastUpdatedAt(new Date());
    } catch (err) {
      if (!silent) {
        setError(
          extractErrorMessage(err, 'Erro ao carregar dados administrativos.'),
        );
      }
    } finally {
      if (silent) {
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  // Atualização automática silenciosa a cada 20s e ao voltar o foco para a aba
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadAll(true);
      }
    }, 20_000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        loadAll(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [loadAll]);

  const toLocalDateTimeValue = (date: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };

  const computeSuggestedJoinDeadline = (pool: PoolSummary, addMinutes: number) => {
    const now = new Date();
    const drawAt = new Date(pool.drawAt);
    const maxBeforeDraw = new Date(drawAt.getTime() - 60 * 1000);
    const candidate = new Date(now.getTime() + addMinutes * 60 * 1000);
    const chosen = candidate < maxBeforeDraw ? candidate : maxBeforeDraw;
    return toLocalDateTimeValue(chosen > now ? chosen : candidate);
  };

  const handleOpenRewind = (
    pool: PoolSummary,
    targetStatus:
      | 'OPEN'
      | 'VALIDATING_PARTICIPANTS'
      | 'AWAITING_DRAW'
      | 'AWAITING_RESULT',
  ) => {
    setError('');
    setRewindFeedback('');
    const currentDeadline = new Date(pool.joinDeadlineAt);
    const now = new Date();
    const defaultDeadline =
      targetStatus === 'OPEN'
        ? currentDeadline > now
          ? toLocalDateTimeValue(currentDeadline)
          : computeSuggestedJoinDeadline(pool, 30)
        : '';
    setRewindDraft({
      poolId: pool.id,
      targetStatus,
      newJoinDeadlineAt: defaultDeadline,
      reason: '',
    });
  };

  const handleConfirmRewind = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rewindDraft) return;
    setSavingRewind(true);
    setError('');
    setRewindFeedback('');
    try {
      const payload: {
        targetStatus:
          | 'OPEN'
          | 'VALIDATING_PARTICIPANTS'
          | 'AWAITING_DRAW'
          | 'AWAITING_RESULT';
        newJoinDeadlineAt?: string;
        reason?: string;
      } = {
        targetStatus: rewindDraft.targetStatus,
        reason: rewindDraft.reason.trim() || undefined,
      };
      if (
        rewindDraft.targetStatus === 'OPEN' &&
        rewindDraft.newJoinDeadlineAt
      ) {
        payload.newJoinDeadlineAt = new Date(
          rewindDraft.newJoinDeadlineAt,
        ).toISOString();
      }
      const { data } = await api.patch<{ message: string }>(
        `/pools/${rewindDraft.poolId}/admin-status`,
        payload,
      );
      setRewindDraft(null);
      setRewindFeedback(data.message || 'Status do bolão atualizado!');
      await loadAll();
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Não foi possível retornar o status do bolão.',
        ),
      );
    } finally {
      setSavingRewind(false);
    }
  };

  const handlePaymentAction = async (
    id: string,
    action: 'confirm' | 'reject',
  ) => {
    try {
      await api.patch(`/participations/${id}/${action}`);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao atualizar pagamento.'));
    }
  };

  const handleUserApproval = async (
    id: string,
    action: 'approve' | 'reject',
  ) => {
    try {
      await api.patch(`/users/${id}/${action}`);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao atualizar aprovação.'));
    }
  };

  const handleToggleRole = async (target: AppUser) => {
    const nextRole = target.role === 'ADMIN' ? 'USER' : 'ADMIN';
    try {
      await api.patch(`/users/${target.id}/role`, { role: nextRole });
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao alterar permissão.'));
    }
  };

  const handleToggleOrganizer = async (target: AppUser) => {
    const nextRole = target.role === 'ORGANIZER' ? 'USER' : 'ORGANIZER';
    try {
      await api.patch(`/users/${target.id}/role`, { role: nextRole });
      await loadAll();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao alterar permissão de organizador.'),
      );
    }
  };

  const handleToggleAuditor = async (target: AppUser) => {
    const currentlyAuditor = Boolean(
      target.isAuditor || target.role === 'AUDITOR',
    );
    try {
      await api.patch(`/users/${target.id}/auditor`, {
        isAuditor: !currentlyAuditor,
      });
      await loadAll();
      if (target.id === currentUser?.id) {
        await refreshUser();
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao alterar perfil de auditor.'));
    }
  };

  const handleSetExclusiveAuditor = async (target: AppUser) => {
    const nextRole = target.role === 'AUDITOR' ? 'USER' : 'AUDITOR';
    try {
      await api.patch(`/users/${target.id}/role`, { role: nextRole });
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao alterar perfil do usuário.'));
    }
  };

  const handleSelectHomeVariant = async (
    variant: 'CLASSIC' | 'YEAR_END' | 'SAO_JOAO' | 'INDEPENDENCE' | 'EASTER',
  ) => {
    setSavingHomeVariant(true);
    setError('');
    setHomeVariantFeedback('');
    try {
      const { data } = await api.patch<{
        homePageVariant:
          | 'CLASSIC'
          | 'YEAR_END'
          | 'SAO_JOAO'
          | 'INDEPENDENCE'
          | 'EASTER';
      }>('/public/site-config', { homePageVariant: variant });
      setHomePageVariant(data.homePageVariant);
      setHomeVariantFeedback(
        data.homePageVariant === 'YEAR_END'
          ? 'Página inicial "Festas de Final de Ano" ativada com sucesso!'
          : data.homePageVariant === 'SAO_JOAO'
            ? 'Página inicial "Festa de São João" ativada com sucesso!'
            : data.homePageVariant === 'INDEPENDENCE'
              ? 'Página inicial "Independência do Brasil" ativada com sucesso!'
              : data.homePageVariant === 'EASTER'
                ? 'Página inicial "Páscoa" ativada com sucesso!'
                : 'Página inicial "Clássica" ativada com sucesso!',
      );
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao atualizar a página inicial ativa.'),
      );
    } finally {
      setSavingHomeVariant(false);
    }
  };

  const handleResetPassword = async (target: AppUser) => {
    const displayName = getUserDisplayName(target);
    if (
      !window.confirm(
        `Deseja zerar a senha de "${displayName}" (${target.email}) e gerar uma senha provisória? No próximo login, o usuário será obrigado a definir uma nova senha.`,
      )
    ) {
      return;
    }

    setResettingUserId(target.id);
    setError('');
    setCopiedTempPass(false);
    try {
      const { data } = await api.post<{
        userId: string;
        userName: string;
        email: string;
        temporaryPassword: string;
        message: string;
      }>(`/users/${target.id}/reset-password`);
      setTempPasswordModal({
        userName: data.userName,
        email: data.email,
        temporaryPassword: data.temporaryPassword,
        whatsappPhone: target.whatsappPhone,
      });
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao gerar senha provisória para o usuário.'),
      );
    } finally {
      setResettingUserId(null);
    }
  };

  const handleMergeUsers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mergeSourceId || !mergeTargetId || mergeSourceId === mergeTargetId) {
      return;
    }
    const sourceUser = users.find((u) => u.id === mergeSourceId);
    const targetUser = users.find((u) => u.id === mergeTargetId);
    if (!sourceUser || !targetUser) return;

    const confirmed = window.confirm(
      `Confirmar mesclagem de contas?\n\n` +
        `• Conta DUPLICADA (será absorvida e encerrada): ${getUserDisplayName(sourceUser)} (${sourceUser.email})\n` +
        `• Conta PRINCIPAL (será mantida): ${getUserDisplayName(targetUser)} (${targetUser.email})\n\n` +
        `Todas as participações em bolões, créditos de prêmio, solicitações de saque, feedbacks e dados cadastrais faltantes serão transferidos para a conta principal. Essa ação não pode ser desfeita.`,
    );
    if (!confirmed) return;

    setMergingUsers(true);
    setError('');
    setMergeSuccess('');
    try {
      const { data } = await api.post<{
        message: string;
        transferred: {
          participations: number;
          prizeCreditUsages: number;
          withdrawalRequests: number;
          feedbacks: number;
          pools: number;
        };
      }>('/users/merge', {
        sourceUserId: mergeSourceId,
        targetUserId: mergeTargetId,
      });
      setMergeSourceId('');
      setMergeTargetId('');
      setShowMergePanel(false);
      setMergeSuccess(
        `${data.message} Transferidos: ${data.transferred.participations} participação(ões), ${data.transferred.prizeCreditUsages} crédito(s), ${data.transferred.withdrawalRequests} saque(s) e ${data.transferred.feedbacks} feedback(s).`,
      );
      await loadAll();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Não foi possível mesclar as contas.'),
      );
    } finally {
      setMergingUsers(false);
    }
  };

  const handleCopyTempPassword = async () => {
    if (!tempPasswordModal) return;
    try {
      await navigator.clipboard.writeText(tempPasswordModal.temporaryPassword);
      setCopiedTempPass(true);
      window.setTimeout(() => setCopiedTempPass(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = tempPasswordModal.temporaryPassword;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedTempPass(true);
      window.setTimeout(() => setCopiedTempPass(false), 2500);
    }
  };

  const handleOpenUserGroupsModal = (
    target: AppUser,
    mode: 'approve' | 'edit',
  ) => {
    const existingIds = (target.groups || []).map((g) => g.id);
    const activeGroups = groups.filter((g) => g.active);
    const defaultIds =
      existingIds.length > 0
        ? existingIds
        : mode === 'approve' && activeGroups.length === 1
          ? [activeGroups[0].id]
          : [];
    setError('');
    setUserGroupsModal({
      user: target,
      mode,
      selectedGroupIds: defaultIds,
    });
  };

  const handleConfirmUserGroupsModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userGroupsModal) return;
    if (
      userGroupsModal.mode === 'approve' &&
      userGroupsModal.selectedGroupIds.length === 0
    ) {
      setError('Selecione pelo menos um grupo para aprovar o participante.');
      return;
    }
    setSavingUserGroups(true);
    setError('');
    try {
      if (userGroupsModal.mode === 'approve') {
        await api.patch(`/users/${userGroupsModal.user.id}/approve`, {
          groupIds: userGroupsModal.selectedGroupIds,
        });
      } else {
        await api.patch(`/users/${userGroupsModal.user.id}/groups`, {
          groupIds: userGroupsModal.selectedGroupIds,
        });
      }
      setUserGroupsModal(null);
      await loadAll();
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          userGroupsModal.mode === 'approve'
            ? 'Erro ao aprovar usuário.'
            : 'Erro ao atualizar grupos do usuário.',
        ),
      );
    } finally {
      setSavingUserGroups(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setSavingGroup(true);
    setError('');
    try {
      await api.post('/groups', {
        name: newGroupName.trim(),
        description: newGroupDesc.trim() || undefined,
      });
      setNewGroupName('');
      setNewGroupDesc('');
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao criar grupo.'));
    } finally {
      setSavingGroup(false);
    }
  };

  const handleToggleGroup = async (id: string) => {
    setError('');
    try {
      await api.patch(`/groups/${id}/toggle`);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao alterar status do grupo.'));
    }
  };

  const handleRemoveGroup = async (g: PoolGroupItem) => {
    if (
      !window.confirm(
        `Deseja excluir o grupo "${g.name}"? Usuários vinculados serão desvinculados deste grupo.`,
      )
    ) {
      return;
    }
    setError('');
    try {
      await api.delete(`/groups/${g.id}`);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao excluir grupo.'));
    }
  };

  const handleCreateDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDomain(true);
    setError('');
    try {
      await api.post('/trusted-domains', {
        domain: newDomain,
        description: newDomainDesc || undefined,
      });
      setNewDomain('');
      setNewDomainDesc('');
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao cadastrar domínio.'));
    } finally {
      setSavingDomain(false);
    }
  };

  const handleToggleDomain = async (id: string) => {
    try {
      await api.patch(`/trusted-domains/${id}/toggle`);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao alterar status do domínio.'));
    }
  };

  const handleRemoveDomain = async (id: string) => {
    try {
      await api.delete(`/trusted-domains/${id}`);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao remover domínio.'));
    }
  };

  const resetLotteryTypeForm = () => {
    setEditingTypeId(null);
    setLtName('');
    setLtBetPrice('');
    setLtMinNumbers('6');
    setLtMaxNumbers('15');
    setLtDrawnNumbersCount('6');
    setLtRangeMin('1');
    setLtRangeMax('60');
    setLtDescription('');
  };

  const handleEditLotteryType = (lt: LotteryGameType) => {
    setEditingTypeId(lt.id);
    setLtName(lt.name);
    setLtBetPrice(String(lt.betPrice));
    setLtMinNumbers(String(lt.minNumbers));
    setLtMaxNumbers(String(lt.maxNumbers));
    setLtDrawnNumbersCount(String(lt.drawnNumbersCount));
    setLtRangeMin(String(lt.numberRangeMin));
    setLtRangeMax(String(lt.numberRangeMax));
    setLtDescription(lt.description || '');
  };

  const handleSaveLotteryType = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLotteryType(true);
    setError('');
    try {
      const payload = {
        name: ltName,
        betPrice: Number(ltBetPrice),
        minNumbers: Number(ltMinNumbers),
        maxNumbers: Number(ltMaxNumbers),
        drawnNumbersCount: Number(ltDrawnNumbersCount),
        numberRangeMin: Number(ltRangeMin),
        numberRangeMax: Number(ltRangeMax),
        description: ltDescription || undefined,
      };
      if (editingTypeId) {
        await api.patch(`/lottery-types/${editingTypeId}`, payload);
      } else {
        await api.post('/lottery-types', payload);
      }
      resetLotteryTypeForm();
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao salvar tipo de jogo.'));
    } finally {
      setSavingLotteryType(false);
    }
  };

  const handleToggleLotteryType = async (id: string) => {
    try {
      await api.patch(`/lottery-types/${id}/toggle`);
      await loadAll();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao alterar status do tipo de jogo.'),
      );
    }
  };

  const handleRemoveLotteryType = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja excluir este tipo de jogo?'))
      return;
    try {
      await api.delete(`/lottery-types/${id}`);
      if (editingTypeId === id) resetLotteryTypeForm();
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao remover tipo de jogo.'));
    }
  };

  const handleReplyFeedback = async (item: UserFeedbackItem) => {
    setSavingFeedbackId(item.id);
    setError('');
    try {
      const status = statusDrafts[item.id] ?? item.status;
      await api.patch(`/feedback/${item.id}/reply`, {
        status,
      });
      await loadAll();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao atualizar o status do chamado.'),
      );
    } finally {
      setSavingFeedbackId(null);
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja excluir este feedback?')) return;
    setError('');
    try {
      await api.delete(`/feedback/${id}`);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao excluir feedback.'));
    }
  };

  const handleDeleteOpenFeedbacksByUser = async (
    userId: string,
    userName: string,
    count: number,
  ) => {
    if (
      !window.confirm(
        `Excluir TODOS os ${count} chamados em aberto de ${userName}? Essa ação não pode ser desfeita.`,
      )
    ) {
      return;
    }
    setError('');
    try {
      await api.delete(`/feedback/user/${userId}/open`);
      await loadAll();
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Erro ao excluir os chamados em aberto deste usuário.',
        ),
      );
    }
  };

  const handlePayWithdrawal = async (item: PrizeWithdrawalRequestItem) => {
    if (
      !window.confirm(
        `Confirmar que você já transferiu ${formatCurrency(item.amount)} via PIX para ${getUserDisplayName(item.user)}? Isso também marcará o prêmio como pago no bolão de origem.`,
      )
    ) {
      return;
    }
    setProcessingWithdrawalId(item.id);
    setError('');
    try {
      await api.patch(`/wallet/admin/withdrawals/${item.id}/pay`, {});
      await loadAll();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao marcar solicitação de saque como paga.'),
      );
    } finally {
      setProcessingWithdrawalId(null);
    }
  };

  const handleCancelWithdrawalByAdmin = async (
    item: PrizeWithdrawalRequestItem,
  ) => {
    const reason = window.prompt(
      `Motivo para recusar/cancelar o saque de ${getUserDisplayName(item.user)} (opcional — o valor voltará para a carteira do participante):`,
    );
    if (reason === null) return;
    setProcessingWithdrawalId(item.id);
    setError('');
    try {
      await api.patch(`/wallet/admin/withdrawals/${item.id}/cancel`, {
        adminNotes: reason.trim() || undefined,
      });
      await loadAll();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao recusar solicitação de saque.'),
      );
    } finally {
      setProcessingWithdrawalId(null);
    }
  };

  const handleCopyWithdrawalPix = async (id: string, pixKey: string) => {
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
    setCopiedWithdrawalPixId(id);
    setTimeout(
      () => setCopiedWithdrawalPixId((prev) => (prev === id ? null : prev)),
      2200,
    );
  };

  const handleSettleCredit = async (
    item: OrganizerSettlementItem,
    settled: boolean,
  ) => {
    const confirmMsg = settled
      ? `Confirmar que ${getUserDisplayName(item.fromOrganizer)} repassou ${formatCurrency(item.amount)} para ${getUserDisplayName(item.toOrganizer)}?`
      : `Deseja reabrir este repasse de ${formatCurrency(item.amount)} como pendente?`;
    if (!window.confirm(confirmMsg)) return;
    setProcessingSettlementKey(item.id);
    setError('');
    try {
      await api.patch(`/wallet/admin/settlements/${item.id}/settle`, {
        settled,
      });
      await loadAll();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao atualizar status do repasse.'),
      );
    } finally {
      setProcessingSettlementKey(null);
    }
  };

  const handleSettlePair = async (pair: OrganizerSettlementPair) => {
    const key = `${pair.fromOrganizer.id}__${pair.toOrganizer.id}`;
    if (
      !window.confirm(
        `Confirmar o repasse total de ${formatCurrency(pair.totalPendingAmount)} (${pair.itemsCount} ${pair.itemsCount === 1 ? 'lançamento' : 'lançamentos'}) de ${getUserDisplayName(pair.fromOrganizer)} para ${getUserDisplayName(pair.toOrganizer)}?`,
      )
    ) {
      return;
    }
    setProcessingSettlementKey(key);
    setError('');
    try {
      await api.patch('/wallet/admin/settlements/settle-pair', {
        fromOrganizerId: pair.fromOrganizer.id,
        toOrganizerId: pair.toOrganizer.id,
      });
      await loadAll();
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Erro ao dar baixa nos repasses entre organizadores.',
        ),
      );
    } finally {
      setProcessingSettlementKey(null);
    }
  };

  const handleCopySettlementPix = async (key: string, pixKey: string) => {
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
    setCopiedSettlementPixKey(key);
    setTimeout(
      () => setCopiedSettlementPixKey((prev) => (prev === key ? null : prev)),
      2200,
    );
  };

  const pendingWithdrawalsCount = withdrawals.filter(
    (w) => w.status === 'PENDING',
  ).length;
  const pendingUsersCount = users.filter(
    (u) => u.approvalStatus === 'PENDING',
  ).length;
  const openFeedbacksCount = feedbacks.filter(
    (f) => f.status === 'OPEN',
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
              Painel Administrativo
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Confirme pagamentos PIX, aprove cadastros e gerencie os domínios
              de confiança.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {lastUpdatedAt && (
              <span className="whitespace-nowrap text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                Atualizado às{' '}
                {lastUpdatedAt.toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            )}
            <button
              type="button"
              onClick={() => loadAll(true)}
              disabled={refreshing}
              className="inline-flex h-9 min-w-[116px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:shadow-none dark:hover:bg-slate-800"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${refreshing ? 'animate-spin text-brand-600 dark:text-brand-400' : ''}`}
              />
              <span>{refreshing ? 'Atualizando...' : 'Atualizar'}</span>
            </button>
          </div>
        </div>

        <div className="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
          <button
            onClick={() => setTab('payments')}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'payments'
                ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Receipt className="h-4 w-4" />
            <span>Pagamentos</span>
            {pendingPayments.length > 0 && (
              <span className="rounded-full bg-black/15 px-1.5 py-0.5 text-[10px] font-bold dark:bg-slate-950/30">
                {pendingPayments.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setTab('pools')}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'pools'
                ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Ticket className="h-4 w-4" />
            <span>Bolões</span>
          </button>

          <button
            onClick={() => setTab('withdrawals')}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'withdrawals'
                ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Wallet className="h-4 w-4" />
            <span>Saques</span>
            {pendingWithdrawalsCount > 0 && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                {pendingWithdrawalsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setTab('settlements')}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'settlements'
                ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <ArrowRightLeft className="h-4 w-4" />
            <span>Acertos</span>
            {settlements.totalPendingCount > 0 && (
              <span className="rounded-full bg-indigo-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {settlements.totalPendingCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'users'
                ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Usuários</span>
            {pendingUsersCount > 0 && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                {pendingUsersCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setTab('groups')}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'groups'
                ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Grupos</span>
          </button>

          <button
            onClick={() => setTab('domains')}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'domains'
                ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Globe className="h-4 w-4" />
            <span>Domínios</span>
          </button>

          <button
            onClick={() => setTab('lottery-types')}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'lottery-types'
                ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Dices className="h-4 w-4" />
            <span>Tipos de Jogos</span>
          </button>

          <button
            onClick={() => setTab('feedbacks')}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'feedbacks'
                ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <MessageSquareText className="h-4 w-4" />
            <span>Feedbacks</span>
            {openFeedbacksCount > 0 && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                {openFeedbacksCount}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setTab('home-page');
              setHomeVariantFeedback('');
            }}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'home-page'
                ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <LayoutTemplate className="h-4 w-4" />
            <span>Página Inicial</span>
          </button>

          <button
            onClick={() => setTab('billing')}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'billing'
                ? 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-slate-950'
                : 'text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10'
            }`}
          >
            <Crown className="h-4 w-4" />
            <span>Monetização</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60" />
      ) : tab === 'payments' ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
          <h2 className="mb-4 font-display text-lg font-bold text-slate-900 dark:text-white">
            Fila de Pagamentos Pendentes ({pendingPayments.length})
          </h2>

          {pendingPayments.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Tudo em dia! Nenhum pagamento aguardando confirmação no momento.
            </p>
          ) : (
            <div className="space-y-3">
              {pendingPayments.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/75 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    {p.pool && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/boloes/${p.pool.id}`}
                          className="inline-block text-xs font-bold text-brand-600 hover:underline dark:text-brand-400"
                        >
                          {p.pool.name} ({p.pool.lotteryType} •{' '}
                          {p.pool.drawReference})
                        </Link>
                        {p.pool.createdBy && (
                          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:border-gold-500/35 dark:bg-gold-500/15 dark:text-gold-300">
                            Organizador: {getUserDisplayName(p.pool.createdBy)}
                          </span>
                        )}
                      </div>
                    )}
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {getUserDisplayName(p.user)}{' '}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        ({p.user?.email}
                        {p.user?.whatsappPhone
                          ? ` • ${p.user.whatsappPhone}`
                          : ''}
                        )
                      </span>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {p.quotas} {p.quotas === 1 ? 'cota' : 'cotas'} •{' '}
                      <span className="font-bold text-amber-600 dark:text-gold-300">
                        {formatCurrency(p.totalAmount)}
                      </span>{' '}
                      • {formatDateTime(p.createdAt)}
                    </p>
                    {p.prizeCreditUsed !== undefined &&
                      p.prizeCreditUsed > 0 && (() => {
                        const pixDue =
                          p.pixAmountDue ??
                          Math.max(
                            0,
                            Number((p.totalAmount - p.prizeCreditUsed).toFixed(2)),
                          );
                        return (
                          <div className="mt-1.5 rounded-lg border border-amber-300 bg-amber-50/90 px-3 py-2 text-xs text-amber-950 dark:border-gold-500/35 dark:bg-gold-500/10 dark:text-amber-100">
                            <p className="font-bold text-amber-900 dark:text-gold-300">
                              🏆 Usando créditos de prêmio:{' '}
                              {formatCurrency(p.prizeCreditUsed)} •{' '}
                              {pixDue > 0 ? (
                                <span className="text-brand-700 dark:text-brand-300">
                                  PIX a conferir: {formatCurrency(pixDue)}
                                </span>
                              ) : (
                                <span className="text-brand-700 dark:text-brand-300">
                                  100% coberto por créditos (sem PIX adicional)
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
                    {p.pool?.paymentConfirmationDeadlineAt && (
                      <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        Confirmar PIX até:{' '}
                        {formatDateTime(p.pool.paymentConfirmationDeadlineAt)}
                      </p>
                    )}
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
                        Abrir comprovante
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handlePaymentAction(p.id, 'confirm')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Confirmar
                    </button>
                    <button
                      onClick={() => handlePaymentAction(p.id, 'reject')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                    >
                      <XCircle className="h-4 w-4" />
                      Recusar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : tab === 'pools' ? (() => {
        const TIMELINE_STEPS = [
          {
            id: 'OPEN' as const,
            shortLabel: 'Aberto',
            desc: 'Inscrições abertas',
          },
          {
            id: 'VALIDATING_PARTICIPANTS' as const,
            shortLabel: 'Validando PIX',
            desc: 'Conferência de pagamentos',
          },
          {
            id: 'AWAITING_DRAW' as const,
            shortLabel: 'Aguard. Sorteio',
            desc: 'Participantes validados',
          },
          {
            id: 'AWAITING_RESULT' as const,
            shortLabel: 'Aguard. Resultado',
            desc: 'Sorteio realizado',
          },
          {
            id: 'FINISHED' as const,
            shortLabel: 'Encerrado',
            desc: 'Resultado registrado',
          },
        ];

        const filteredAdminPools = adminPools.filter((p) => {
          const st = p.effectiveStatus;
          if (adminPoolsFilter === 'ACTIVE') {
            if (st === 'FINISHED' || st === 'CANCELLED') return false;
          } else if (adminPoolsFilter === 'FINISHED') {
            if (st !== 'FINISHED' && st !== 'CANCELLED') return false;
          }
          const q = adminPoolsSearch.trim().toLowerCase();
          if (!q) return true;
          return (
            p.name.toLowerCase().includes(q) ||
            p.lotteryType.toLowerCase().includes(q) ||
            p.drawReference.toLowerCase().includes(q) ||
            getUserDisplayName(p.createdBy).toLowerCase().includes(q)
          );
        });

        const nowMs = Date.now();

        return (
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Linha do Tempo dos Bolões ({adminPools.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Controle exclusivo de administradores: acompanhe o estágio de
                  cada bolão e clique em qualquer etapa anterior da linha do
                  tempo para retroceder o status (ex.: reabrir para atrasados ou
                  voltar à conferência de PIX). Tudo fica registrado na
                  auditoria.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-950">
                  {(
                    [
                      { id: 'ACTIVE', label: 'Ativos' },
                      { id: 'FINISHED', label: 'Encerrados' },
                      { id: 'ALL', label: 'Todos' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAdminPoolsFilter(f.id)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                        adminPoolsFilter === f.id
                          ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {rewindFeedback && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs font-semibold text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {rewindFeedback}
                </span>
                <button
                  type="button"
                  onClick={() => setRewindFeedback('')}
                  className="rounded p-0.5 hover:bg-brand-100 dark:hover:bg-brand-500/20"
                  aria-label="Fechar"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={adminPoolsSearch}
                onChange={(e) => setAdminPoolsSearch(e.target.value)}
                placeholder="Buscar bolão, loteria, concurso ou organizador..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-8 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              {adminPoolsSearch && (
                <button
                  type="button"
                  onClick={() => setAdminPoolsSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  aria-label="Limpar busca"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {filteredAdminPools.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                Nenhum bolão encontrado nesta categoria.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredAdminPools.map((p) => {
                  const statusMeta = EFFECTIVE_POOL_STATUS_META[p.effectiveStatus];
                  const currentStepIdx = TIMELINE_STEPS.findIndex(
                    (s) => s.id === p.effectiveStatus,
                  );
                  const drawPassed = nowMs >= new Date(p.drawAt).getTime();
                  const isCancelled = p.effectiveStatus === 'CANCELLED';

                  // Determina qual etapa anterior pode ser acionada pelo botão rápido
                  const canRewindTo = (
                    stepId: (typeof TIMELINE_STEPS)[number]['id'],
                    stepIdx: number,
                  ): boolean => {
                    if (isCancelled || currentStepIdx <= 0) return false;
                    if (stepIdx >= currentStepIdx) return false;
                    if (stepId === 'FINISHED') return false;
                    if (
                      (stepId === 'OPEN' ||
                        stepId === 'VALIDATING_PARTICIPANTS' ||
                        stepId === 'AWAITING_DRAW') &&
                      drawPassed
                    ) {
                      return false;
                    }
                    if (stepId === 'AWAITING_RESULT' && !drawPassed) {
                      return false;
                    }
                    return true;
                  };

                  const previousAllowedStep = (() => {
                    for (let i = currentStepIdx - 1; i >= 0; i -= 1) {
                      if (canRewindTo(TIMELINE_STEPS[i].id, i)) {
                        return TIMELINE_STEPS[i];
                      }
                    }
                    return null;
                  })();

                  const isEditingThisPool = rewindDraft?.poolId === p.id;

                  return (
                    <div
                      key={p.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/70 dark:hover:border-slate-700"
                    >
                      {/* Cabeçalho do bolão */}
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/boloes/${p.id}`}
                              className="font-display text-sm font-extrabold text-slate-900 hover:text-brand-600 hover:underline dark:text-white dark:hover:text-brand-400"
                            >
                              {p.name}
                            </Link>
                            <span className="rounded-md bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                              {p.lotteryType} • {p.drawReference}
                            </span>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                            >
                              {statusMeta.label}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {p.createdBy && (
                              <span>
                                Organizador:{' '}
                                <strong className="text-slate-700 dark:text-slate-200">
                                  {getUserDisplayName(p.createdBy)}
                                </strong>
                              </span>
                            )}
                            <span>
                              Ingresso até:{' '}
                              <strong>{formatDateTime(p.joinDeadlineAt)}</strong>
                            </span>
                            <span>
                              Sorteio:{' '}
                              <strong>{formatDateTime(p.drawAt)}</strong>
                            </span>
                            <span>
                              {p.stats.confirmedParticipantsCount} confirmado(s)
                              {' • '}
                              {p.stats.confirmedQuotas} cota(s)
                            </span>
                          </div>
                        </div>

                        {previousAllowedStep && (
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenRewind(
                                p,
                                previousAllowedStep.id as
                                  | 'OPEN'
                                  | 'VALIDATING_PARTICIPANTS'
                                  | 'AWAITING_DRAW'
                                  | 'AWAITING_RESULT',
                              )
                            }
                            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900 transition hover:bg-amber-100 dark:border-gold-500/35 dark:bg-gold-500/15 dark:text-gold-300 dark:hover:bg-gold-500/25"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Voltar para {previousAllowedStep.shortLabel}
                          </button>
                        )}
                      </div>

                      {/* Linha do Tempo visual (Stepper clicável) */}
                      {!isCancelled && (
                        <div className="mt-4 overflow-x-auto pb-1">
                          <div className="flex min-w-[540px] items-start justify-between">
                            {TIMELINE_STEPS.map((step, idx) => {
                              const isCompleted = idx < currentStepIdx;
                              const isCurrent = idx === currentStepIdx;
                              const clickable = canRewindTo(step.id, idx);
                              const isSelectedTarget =
                                isEditingThisPool &&
                                rewindDraft?.targetStatus === step.id;

                              return (
                                <React.Fragment key={step.id}>
                                  <button
                                    type="button"
                                    disabled={!clickable}
                                    onClick={() => {
                                      if (clickable) {
                                        handleOpenRewind(
                                          p,
                                          step.id as
                                            | 'OPEN'
                                            | 'VALIDATING_PARTICIPANTS'
                                            | 'AWAITING_DRAW'
                                            | 'AWAITING_RESULT',
                                        );
                                      }
                                    }}
                                    title={
                                      clickable
                                        ? `Clique para retornar este bolão para "${step.shortLabel}"`
                                        : isCurrent
                                          ? `Estágio atual: ${step.shortLabel}`
                                          : step.desc
                                    }
                                    className={`group flex flex-col items-center text-center focus:outline-none ${
                                      clickable
                                        ? 'cursor-pointer'
                                        : 'cursor-default'
                                    }`}
                                  >
                                    <span
                                      className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-extrabold transition ${
                                        isSelectedTarget
                                          ? 'scale-110 border-amber-500 bg-amber-500 text-slate-950 ring-4 ring-amber-400/30'
                                          : isCurrent
                                            ? 'border-brand-600 bg-brand-600 text-white ring-4 ring-brand-500/25 dark:border-brand-400 dark:bg-brand-500 dark:text-slate-950'
                                            : isCompleted && clickable
                                              ? 'border-brand-500 bg-brand-50 text-brand-700 group-hover:scale-105 group-hover:border-amber-500 group-hover:bg-amber-50 group-hover:text-amber-800 dark:border-brand-500/60 dark:bg-brand-500/15 dark:text-brand-300 dark:group-hover:border-gold-400 dark:group-hover:bg-gold-500/20 dark:group-hover:text-gold-300'
                                              : isCompleted
                                                ? 'border-slate-300 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                                                : 'border-slate-200 bg-white text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-600'
                                      }`}
                                    >
                                      {isCompleted ? (
                                        clickable ? (
                                          <RotateCcw className="h-3.5 w-3.5 opacity-80 group-hover:opacity-100" />
                                        ) : (
                                          <Check className="h-3.5 w-3.5" />
                                        )
                                      ) : (
                                        idx + 1
                                      )}
                                    </span>
                                    <span
                                      className={`mt-1.5 max-w-[96px] text-[11px] font-bold leading-tight ${
                                        isSelectedTarget
                                          ? 'text-amber-700 dark:text-gold-300'
                                          : isCurrent
                                            ? 'text-brand-700 dark:text-brand-300'
                                            : clickable
                                              ? 'text-slate-700 group-hover:text-amber-700 dark:text-slate-200 dark:group-hover:text-gold-300'
                                              : 'text-slate-400 dark:text-slate-500'
                                      }`}
                                    >
                                      {step.shortLabel}
                                    </span>
                                    <span className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                                      {clickable
                                        ? 'Clique p/ voltar'
                                        : isCurrent
                                          ? 'Atual'
                                          : ''}
                                    </span>
                                  </button>

                                  {idx < TIMELINE_STEPS.length - 1 && (
                                    <div
                                      className={`mx-1.5 mt-4 h-0.5 flex-1 rounded-full ${
                                        idx < currentStepIdx
                                          ? 'bg-brand-500/70 dark:bg-brand-500/50'
                                          : 'bg-slate-200 dark:bg-slate-800'
                                      }`}
                                    />
                                  )}
                                </React.Fragment>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Painel inline de confirmação de retorno de status */}
                      {isEditingThisPool && rewindDraft && (
                        <form
                          onSubmit={handleConfirmRewind}
                          className="mt-4 space-y-3 rounded-xl border border-amber-300 bg-amber-50/80 p-4 dark:border-gold-500/35 dark:bg-gold-500/10"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wide text-amber-900 dark:text-gold-300">
                                <RotateCcw className="h-3.5 w-3.5" />
                                Retornar bolão para:{' '}
                                {
                                  TIMELINE_STEPS.find(
                                    (s) => s.id === rewindDraft.targetStatus,
                                  )?.shortLabel
                                }
                              </h4>
                              <p className="mt-0.5 text-xs text-amber-950/90 dark:text-amber-100/90">
                                {rewindDraft.targetStatus === 'OPEN'
                                  ? 'O bolão voltará a aceitar novas inscrições de participantes até o novo prazo escolhido abaixo.'
                                  : rewindDraft.targetStatus ===
                                      'VALIDATING_PARTICIPANTS'
                                    ? 'A validação antecipada será desfeita e a conferência de pagamentos PIX será reaberta.'
                                    : rewindDraft.targetStatus ===
                                        'AWAITING_DRAW'
                                      ? 'O bolão retornará para Aguardando Sorteio.'
                                      : 'O encerramento será revertido para Aguardando Resultado (os números sorteados salvos neste bolão serão limpos).'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setRewindDraft(null)}
                              className="rounded-lg p-1 text-amber-700 hover:bg-amber-200/60 dark:text-gold-300 dark:hover:bg-gold-500/20"
                              aria-label="Cancelar"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>

                          {rewindDraft.targetStatus === 'OPEN' && (
                            <div className="space-y-2">
                              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                                Novo prazo limite para inscrições (antes do
                                sorteio em {formatDateTime(p.drawAt)}):
                              </label>
                              <div className="flex flex-wrap items-center gap-2">
                                {[15, 30, 60].map((mins) => (
                                  <button
                                    key={mins}
                                    type="button"
                                    onClick={() =>
                                      setRewindDraft((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              newJoinDeadlineAt:
                                                computeSuggestedJoinDeadline(
                                                  p,
                                                  mins,
                                                ),
                                            }
                                          : null,
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100 dark:border-gold-500/40 dark:bg-slate-900 dark:text-gold-300"
                                  >
                                    <Clock className="h-3 w-3" />+{mins} min
                                  </button>
                                ))}
                                <input
                                  type="datetime-local"
                                  required
                                  value={rewindDraft.newJoinDeadlineAt}
                                  onChange={(e) =>
                                    setRewindDraft((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            newJoinDeadlineAt: e.target.value,
                                          }
                                        : null,
                                    )
                                  }
                                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                />
                              </div>
                            </div>
                          )}

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Motivo do retorno (opcional — salvo na auditoria)
                            </label>
                            <input
                              type="text"
                              value={rewindDraft.reason}
                              onChange={(e) =>
                                setRewindDraft((prev) =>
                                  prev
                                    ? { ...prev, reason: e.target.value }
                                    : null,
                                )
                              }
                              placeholder="Ex: Reaberto por 30 min para incluir 2 participantes atrasados"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setRewindDraft(null)}
                              className="inline-flex h-8 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              disabled={savingRewind}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-60"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              {savingRewind
                                ? 'Aplicando...'
                                : 'Confirmar retorno de status'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })() : tab === 'withdrawals' ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Solicitações de Saque via PIX ({withdrawals.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Participantes que optaram por sacar o saldo de prêmios via PIX
                em vez de reutilizar como crédito em novos bolões.
              </p>
            </div>
            {pendingWithdrawalsCount > 0 && (
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-gold-500/15 dark:text-gold-300">
                {pendingWithdrawalsCount} pendente(s)
              </span>
            )}
          </div>

          {withdrawals.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nenhuma solicitação de saque registrada até o momento.
            </p>
          ) : (
            <div className="space-y-3">
              {withdrawals.map((w) => (
                <div
                  key={w.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/75"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {getUserDisplayName(w.user)}
                        </span>
                        <span className="font-display text-sm font-extrabold text-brand-700 dark:text-brand-300">
                          {formatCurrency(w.amount)}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            w.status === 'PENDING'
                              ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-gold-500/35 dark:bg-gold-500/15 dark:text-gold-300'
                              : w.status === 'PAID'
                                ? 'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/35 dark:bg-brand-500/15 dark:text-brand-300'
                                : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {w.status === 'PENDING'
                            ? 'Aguardando PIX'
                            : w.status === 'PAID'
                              ? 'Transferido'
                              : 'Cancelado'}
                        </span>
                        {w.sourcePool?.createdBy && (
                          <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:text-indigo-300">
                            Organizador:{' '}
                            {getUserDisplayName(w.sourcePool.createdBy)}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Origem:{' '}
                        <Link
                          to={`/boloes/${w.sourcePoolId}`}
                          className="font-semibold text-brand-700 hover:underline dark:text-brand-400"
                        >
                          {w.sourcePool.name} ({w.sourcePool.drawReference})
                        </Link>{' '}
                        • {w.user?.email}
                        {w.user?.whatsappPhone
                          ? ` • ${w.user.whatsappPhone}`
                          : ''}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Chave PIX:
                        </span>
                        <code className="rounded bg-slate-200/80 px-2 py-0.5 font-mono text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                          {w.pixKey}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopyWithdrawalPix(w.id, w.pixKey)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          {copiedWithdrawalPixId === w.id ? (
                            <>
                              <Check className="h-3 w-3 text-brand-600" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copiar PIX
                            </>
                          )}
                        </button>
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Solicitado em {formatDateTime(w.createdAt)}
                        {w.processedAt
                          ? ` • Processado em ${formatDateTime(w.processedAt)}`
                          : ''}
                      </p>
                      {w.notes && (
                        <p className="text-xs italic text-slate-500 dark:text-slate-400">
                          Obs do participante: &ldquo;{w.notes}&rdquo;
                        </p>
                      )}
                      {w.adminNotes && (
                        <p className="text-xs italic text-slate-600 dark:text-slate-300">
                          Obs do organizador: &ldquo;{w.adminNotes}&rdquo;
                        </p>
                      )}
                    </div>

                    {w.status === 'PENDING' && (
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={processingWithdrawalId === w.id}
                          onClick={() => handlePayWithdrawal(w)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Marcar como Pago
                        </button>
                        <button
                          type="button"
                          disabled={processingWithdrawalId === w.id}
                          onClick={() => handleCancelWithdrawalByAdmin(w)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Recusar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : tab === 'settlements' ? (
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Acertos entre Organizadores ({settlements.items.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Quando um participante usa créditos de um bolão de um
                organizador para entrar no bolão de outro organizador, o repasse
                entre eles fica controlado aqui.
              </p>
            </div>
            {settlements.totalPendingCount > 0 && (
              <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300">
                {settlements.totalPendingCount} pendente(s) •{' '}
                {formatCurrency(settlements.totalPendingAmount)}
              </span>
            )}
          </div>

          {settlements.pendingPairs.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                Resumo consolidado para transferência PIX
              </h3>
              <div className="space-y-3">
                {settlements.pendingPairs.map((pair) => {
                  const pairKey = `${pair.fromOrganizer.id}__${pair.toOrganizer.id}`;
                  return (
                    <div
                      key={pairKey}
                      className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10"
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                            <span>{getUserDisplayName(pair.fromOrganizer)}</span>
                            <ArrowRightLeft className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                            <span>{getUserDisplayName(pair.toOrganizer)}</span>
                            <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 font-display text-xs font-extrabold text-white dark:bg-indigo-500">
                              {formatCurrency(pair.totalPendingAmount)}
                            </span>
                            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                              ({pair.itemsCount}{' '}
                              {pair.itemsCount === 1
                                ? 'lançamento pendente'
                                : 'lançamentos pendentes'}
                              )
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                            <span>
                              Chave PIX de{' '}
                              <strong>
                                {getUserDisplayName(pair.toOrganizer)}
                              </strong>
                              :
                            </span>
                            {pair.toOrganizer.pixKey ? (
                              <>
                                <code className="rounded bg-white px-2 py-0.5 font-mono text-xs text-slate-800 dark:bg-slate-900 dark:text-slate-200">
                                  {pair.toOrganizer.pixKey}
                                </code>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopySettlementPix(
                                      pairKey,
                                      pair.toOrganizer.pixKey!,
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                                >
                                  {copiedSettlementPixKey === pairKey ? (
                                    <>
                                      <Check className="h-3 w-3 text-brand-600" />
                                      Copiado
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      Copiar PIX
                                    </>
                                  )}
                                </button>
                              </>
                            ) : (
                              <span className="italic text-amber-700 dark:text-gold-300">
                                Não cadastrada no perfil
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={processingSettlementKey === pairKey}
                          onClick={() => handleSettlePair(pair)}
                          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-600 px-3.5 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Marcar Tudo Repassado
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {settlements.items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nenhum uso de crédito entre organizadores diferentes até o
              momento.
            </p>
          ) : (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Detalhamento por lançamento
              </h3>
              {settlements.items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/75"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {getUserDisplayName(item.fromOrganizer)} →{' '}
                          {getUserDisplayName(item.toOrganizer)}
                        </span>
                        <span className="font-display text-sm font-extrabold text-brand-700 dark:text-brand-300">
                          {formatCurrency(item.amount)}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            item.settledAt
                              ? 'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/35 dark:bg-brand-500/15 dark:text-brand-300'
                              : 'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:text-indigo-300'
                          }`}
                        >
                          {item.settledAt ? 'Repassado' : 'Pendente'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Participante:{' '}
                        <strong>{getUserDisplayName(item.participant)}</strong>{' '}
                        • Origem:{' '}
                        <Link
                          to={`/boloes/${item.sourcePool.id}`}
                          className="font-semibold text-brand-700 hover:underline dark:text-brand-400"
                        >
                          {item.sourcePool.name} ({item.sourcePool.drawReference})
                        </Link>{' '}
                        → Destino:{' '}
                        <Link
                          to={`/boloes/${item.targetPool.id}`}
                          className="font-semibold text-brand-700 hover:underline dark:text-brand-400"
                        >
                          {item.targetPool.name} ({item.targetPool.drawReference})
                        </Link>
                      </p>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Registrado em {formatDateTime(item.createdAt)}
                        {item.settledAt
                          ? ` • Repassado em ${formatDateTime(item.settledAt)}`
                          : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {item.settledAt ? (
                        <button
                          type="button"
                          disabled={processingSettlementKey === item.id}
                          onClick={() => handleSettleCredit(item, false)}
                          className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          Desfazer
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={processingSettlementKey === item.id}
                          onClick={() => handleSettleCredit(item, true)}
                          className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-600 px-3 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Marcar Repassado
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : tab === 'users' ? (() => {
        const normalizeText = (value?: string | null) =>
          (value || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();
        const normalizeDigits = (value?: string | null) =>
          (value || '').replace(/\D/g, '');

        const rawQuery = userSearch.trim();
        const textQuery = normalizeText(rawQuery);
        const digitQuery = normalizeDigits(rawQuery);

        // Detecção automática de possíveis contas duplicadas (mesmo nome completo, CPF ou WhatsApp)
        const byName = new Map<string, string[]>();
        const byCpf = new Map<string, string[]>();
        const byPhone = new Map<string, string[]>();
        for (const u of users) {
          const nName = normalizeText(u.name);
          if (nName.length >= 4) {
            byName.set(nName, [...(byName.get(nName) || []), u.id]);
          }
          const dCpf = normalizeDigits(u.cpf);
          if (dCpf.length === 11) {
            byCpf.set(dCpf, [...(byCpf.get(dCpf) || []), u.id]);
          }
          const dPhone = normalizeDigits(u.whatsappPhone);
          if (dPhone.length >= 10) {
            byPhone.set(dPhone, [...(byPhone.get(dPhone) || []), u.id]);
          }
        }
        const duplicateReasonsByUserId = new Map<string, string[]>();
        const flagGroup = (map: Map<string, string[]>, reason: string) => {
          for (const ids of map.values()) {
            if (ids.length > 1) {
              for (const uid of ids) {
                const prev = duplicateReasonsByUserId.get(uid) || [];
                if (!prev.includes(reason)) {
                  duplicateReasonsByUserId.set(uid, [...prev, reason]);
                }
              }
            }
          }
        };
        flagGroup(byCpf, 'Mesmo CPF');
        flagGroup(byPhone, 'Mesmo WhatsApp');
        flagGroup(byName, 'Mesmo nome');
        const duplicateCount = duplicateReasonsByUserId.size;

        const sortedAllUsers = [...users].sort((a, b) => {
          const byDisplay = getUserDisplayName(a).localeCompare(
            getUserDisplayName(b),
            'pt-BR',
            { sensitivity: 'base' },
          );
          if (byDisplay !== 0) return byDisplay;
          return a.name.localeCompare(b.name, 'pt-BR', {
            sensitivity: 'base',
          });
        });

        const filteredUsers = sortedAllUsers.filter((u) => {
          if (
            userStatusFilter !== 'ALL' &&
            u.approvalStatus !== userStatusFilter
          ) {
            return false;
          }
          if (userOnlyDuplicates && !duplicateReasonsByUserId.has(u.id)) {
            return false;
          }
          if (!textQuery) return true;

          const matchesName =
            normalizeText(u.name).includes(textQuery) ||
            normalizeText(u.displayName).includes(textQuery);
          const matchesEmail = normalizeText(u.email).includes(textQuery);
          const matchesPhone =
            normalizeText(u.whatsappPhone).includes(textQuery) ||
            (digitQuery.length > 0 &&
              normalizeDigits(u.whatsappPhone).includes(digitQuery));
          const matchesCpf =
            normalizeText(u.cpf).includes(textQuery) ||
            (digitQuery.length > 0 &&
              normalizeDigits(u.cpf).includes(digitQuery));

          if (userSearchField === 'NAME') return matchesName;
          if (userSearchField === 'EMAIL') return matchesEmail;
          if (userSearchField === 'PHONE') return matchesPhone;
          if (userSearchField === 'CPF') return matchesCpf;
          return matchesName || matchesEmail || matchesPhone || matchesCpf;
        });

        const hasActiveUserFilters =
          Boolean(rawQuery) ||
          userSearchField !== 'ALL' ||
          userStatusFilter !== 'ALL' ||
          userOnlyDuplicates;

        return (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Usuários & Aprovações ({users.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Usuários que se cadastram com e-mail fora dos domínios de
                confiança ficam pendentes até um admin aprovar. Lista em ordem
                alfabética (A–Z).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {filteredUsers.length} de {users.length} exibido(s)
              </span>
              <button
                type="button"
                onClick={() => setShowMergePanel((prev) => !prev)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
              >
                <GitMerge className="h-3.5 w-3.5" />
                {showMergePanel ? 'Fechar mesclagem' : 'Mesclar Contas'}
              </button>
            </div>
          </div>

          {mergeSuccess && (
            <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs font-medium text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
              <span>{mergeSuccess}</span>
              <button
                type="button"
                onClick={() => setMergeSuccess('')}
                className="rounded p-0.5 text-brand-600 hover:bg-brand-100 dark:text-brand-300 dark:hover:bg-brand-500/20"
                aria-label="Fechar aviso"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {showMergePanel && (
            <form
              onSubmit={handleMergeUsers}
              className="mb-5 space-y-3.5 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-indigo-950 dark:text-indigo-200">
                    <GitMerge className="h-4 w-4" />
                    Mesclar Contas Duplicadas
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    Transfere todas as participações em bolões, créditos de
                    prêmio, saques, feedbacks e dados faltantes (CPF, WhatsApp,
                    PIX) da conta duplicada para a conta principal e encerra a
                    duplicada.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMergePanel(false)}
                  aria-label="Fechar"
                  className="rounded-lg p-1 text-slate-400 hover:bg-white/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-rose-700 dark:text-rose-300">
                    1. Conta duplicada (será absorvida e encerrada)
                  </label>
                  <select
                    required
                    value={mergeSourceId}
                    onChange={(e) => setMergeSourceId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="">Selecione a conta duplicada...</option>
                    {sortedAllUsers
                      .filter(
                        (u) =>
                          u.id !== currentUser?.id && u.id !== mergeTargetId,
                      )
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {getUserDisplayName(u)} — {u.email}
                          {u.cpf ? ` (${u.cpf})` : ''}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-brand-700 dark:text-brand-300">
                    2. Conta principal (será mantida ativa)
                  </label>
                  <select
                    required
                    value={mergeTargetId}
                    onChange={(e) => setMergeTargetId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="">Selecione a conta principal...</option>
                    {sortedAllUsers
                      .filter((u) => u.id !== mergeSourceId)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {getUserDisplayName(u)} — {u.email}
                          {u.cpf ? ` (${u.cpf})` : ''}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowMergePanel(false);
                    setMergeSourceId('');
                    setMergeTargetId('');
                  }}
                  className="inline-flex h-8 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={
                    mergingUsers ||
                    !mergeSourceId ||
                    !mergeTargetId ||
                    mergeSourceId === mergeTargetId
                  }
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60 dark:bg-indigo-500 dark:text-white dark:hover:bg-indigo-400"
                >
                  <GitMerge className="h-3.5 w-3.5" />
                  {mergingUsers ? 'Mesclando...' : 'Unificar contas'}
                </button>
              </div>
            </form>
          )}

          <div className="mb-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/70">
            <div className="grid gap-2.5 sm:grid-cols-12">
              <div className="relative sm:col-span-7">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder={
                    userSearchField === 'NAME'
                      ? 'Buscar por nome ou apelido...'
                      : userSearchField === 'EMAIL'
                        ? 'Buscar por e-mail...'
                        : userSearchField === 'PHONE'
                          ? 'Buscar por telefone / WhatsApp...'
                          : userSearchField === 'CPF'
                            ? 'Buscar por CPF...'
                            : 'Buscar por nome, apelido, e-mail, telefone ou CPF...'
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-8 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
                />
                {userSearch && (
                  <button
                    type="button"
                    onClick={() => setUserSearch('')}
                    aria-label="Limpar busca"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="sm:col-span-5">
                <select
                  value={userSearchField}
                  onChange={(e) =>
                    setUserSearchField(
                      e.target.value as
                        | 'ALL'
                        | 'NAME'
                        | 'EMAIL'
                        | 'PHONE'
                        | 'CPF',
                    )
                  }
                  aria-label="Campo de busca"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="ALL">Buscar em: Todos os campos</option>
                  <option value="NAME">Buscar por: Nome / Apelido</option>
                  <option value="EMAIL">Buscar por: E-mail</option>
                  <option value="PHONE">Buscar por: Telefone / WhatsApp</option>
                  <option value="CPF">Buscar por: CPF</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'ALL', label: 'Todos' },
                    { id: 'PENDING', label: 'Pendentes' },
                    { id: 'APPROVED', label: 'Aprovados' },
                    { id: 'REJECTED', label: 'Recusados' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setUserStatusFilter(st.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      userStatusFilter === st.id
                        ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                        : 'border border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
                {duplicateCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setUserOnlyDuplicates((prev) => !prev)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      userOnlyDuplicates
                        ? 'bg-amber-500 text-slate-950'
                        : 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-gold-500/40 dark:bg-gold-500/15 dark:text-gold-300'
                    }`}
                  >
                    <AlertTriangle className="h-3 w-3" />
                    Possíveis duplicados ({duplicateCount})
                  </button>
                )}
              </div>

              {hasActiveUserFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setUserSearch('');
                    setUserSearchField('ALL');
                    setUserStatusFilter('ALL');
                    setUserOnlyDuplicates(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                  Limpar filtros
                </button>
              )}
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
              Nenhum usuário encontrado com os filtros informados.
            </div>
          ) : (() => {
            const pendingGroup = filteredUsers.filter(
              (u) => u.approvalStatus === 'PENDING',
            );
            const approvedGroup = filteredUsers.filter(
              (u) => u.approvalStatus === 'APPROVED',
            );
            const rejectedGroup = filteredUsers.filter(
              (u) => u.approvalStatus === 'REJECTED',
            );

            const sections = [
              {
                key: 'PENDING',
                title: 'Pendentes de Aprovação',
                badgeClass:
                  'bg-amber-100 text-amber-800 dark:bg-gold-500/20 dark:text-gold-300',
                items: pendingGroup,
              },
              {
                key: 'APPROVED',
                title: 'Usuários Aprovados',
                badgeClass:
                  'bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-300',
                items: approvedGroup,
              },
              {
                key: 'REJECTED',
                title: 'Recusados',
                badgeClass:
                  'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
                items: rejectedGroup,
              },
            ].filter((sec) => sec.items.length > 0);

            return (
              <div className="space-y-6">
                {sections.map((section) => (
                  <div key={section.key} className="space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2 dark:border-slate-800">
                      <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        {section.title}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${section.badgeClass}`}
                      >
                        {section.items.length}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {section.items.map((u) => (
              <div
                key={u.id}
                className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/75 dark:hover:border-slate-700"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {getUserDisplayName(u)}
                      </span>
                      {u.displayName && u.displayName !== u.name && (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          (cadastro: {u.name})
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-600 dark:text-slate-300">
                        {u.email}
                      </span>
                      <span aria-hidden="true">•</span>
                      <span>Cadastrado em {formatDateTime(u.createdAt)}</span>
                      {u.cpf && (
                        <>
                          <span aria-hidden="true">•</span>
                          <span>CPF: {u.cpf}</span>
                        </>
                      )}
                      {u.whatsappPhone && (
                        <>
                          <span aria-hidden="true">•</span>
                          <span>WhatsApp: {u.whatsappPhone}</span>
                        </>
                      )}
                    </div>
                    {u.groups && u.groups.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        {u.groups.map((g) => (
                          <span
                            key={g.id}
                            className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                          >
                            <Layers className="h-2.5 w-2.5" />
                            {g.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {duplicateReasonsByUserId.has(u.id) && (
                      <span
                        title={`Possível conta duplicada: ${duplicateReasonsByUserId.get(u.id)?.join(', ')}`}
                        className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:border-gold-500/40 dark:bg-gold-500/15 dark:text-gold-300"
                      >
                        <AlertTriangle className="h-3 w-3" />
                        Possível duplicado (
                        {duplicateReasonsByUserId.get(u.id)?.join(', ')})
                      </span>
                    )}
                    {u.role === 'ADMIN' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-gold-500/15 dark:text-gold-300">
                        <ShieldCheck className="h-3 w-3" />
                        Admin
                      </span>
                    )}
                    {u.role === 'ORGANIZER' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-300">
                        <ClipboardList className="h-3 w-3" />
                        Organizador
                      </span>
                    )}
                    {(u.isAuditor || u.role === 'AUDITOR') && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300">
                        <FileSearch className="h-3 w-3" />
                        {u.role === 'AUDITOR' ? 'Somente Auditor' : 'Auditor'}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        u.approvalStatus === 'APPROVED'
                          ? 'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300'
                          : u.approvalStatus === 'PENDING'
                            ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
                            : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                      }`}
                    >
                      {u.approvalStatus === 'APPROVED'
                        ? 'Aprovado'
                        : u.approvalStatus === 'PENDING'
                          ? 'Pendente'
                          : 'Recusado'}
                    </span>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-2">
                    {u.approvalStatus !== 'APPROVED' && (
                      <button
                        onClick={() => handleOpenUserGroupsModal(u, 'approve')}
                        className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-600 px-3 text-xs font-bold text-white transition-colors hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Aprovar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenUserGroupsModal(u, 'edit')}
                      className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      Grupos ({u.groups?.length || 0})
                    </button>
                    {u.approvalStatus !== 'REJECTED' &&
                      u.id !== currentUser?.id && (
                        <button
                          onClick={() => handleUserApproval(u.id, 'reject')}
                          className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Recusar
                        </button>
                      )}
                    {u.id !== currentUser?.id && (
                      <button
                        onClick={() => handleResetPassword(u)}
                        disabled={resettingUserId === u.id}
                        className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 disabled:opacity-60 dark:border-gold-500/30 dark:bg-gold-500/15 dark:text-gold-300 dark:hover:bg-gold-500/25"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        {resettingUserId === u.id
                          ? 'Gerando...'
                          : 'Zerar Senha'}
                      </button>
                    )}
                    {u.id !== currentUser?.id && (
                      <button
                        type="button"
                        onClick={() => {
                          setMergeSourceId(u.id);
                          setMergeTargetId('');
                          setShowMergePanel(true);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                      >
                        <GitMerge className="h-3.5 w-3.5" />
                        Mesclar
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {u.id !== currentUser?.id && u.role !== 'ADMIN' && (
                      <button
                        onClick={() => handleToggleOrganizer(u)}
                        className={`inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
                          u.role === 'ORGANIZER'
                            ? 'border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-500/35 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        <ClipboardList className="h-3.5 w-3.5" />
                        {u.role === 'ORGANIZER'
                          ? 'Remover Organizador'
                          : 'Tornar Organizador'}
                      </button>
                    )}
                    {u.id !== currentUser?.id && (
                      <button
                        onClick={() => handleToggleRole(u)}
                        className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        {u.role === 'ADMIN' ? 'Remover Admin' : 'Tornar Admin'}
                      </button>
                    )}
                    <button
                      onClick={() => handleToggleAuditor(u)}
                      className={`inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        u.isAuditor || u.role === 'AUDITOR'
                          ? 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <FileSearch className="h-3.5 w-3.5" />
                      {u.isAuditor || u.role === 'AUDITOR'
                        ? 'Remover Auditor'
                        : 'Tornar Auditor'}
                    </button>
                    {u.id !== currentUser?.id && u.role !== 'ADMIN' && (
                      <button
                        onClick={() => handleSetExclusiveAuditor(u)}
                        className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {u.role === 'AUDITOR'
                          ? 'Mudar p/ Usuário'
                          : 'Só Auditor'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </section>
        );
      })() : tab === 'groups' ? (
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Grupos / Setores de Participantes ({groups.length})
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Separe os participantes por setor ou grupo (ex.: Infor, Intec,
              Colaboradores). Organizadores escolhem qual grupo pode ver cada
              bolão (ou &ldquo;Todos&rdquo;). A Central de Resultados continua
              aberta para todos.
            </p>
          </div>

          <form
            onSubmit={handleCreateGroup}
            className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/80 sm:grid-cols-12"
          >
            <input
              type="text"
              required
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="Nome do grupo (ex: Diseg)"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-4"
            />
            <input
              type="text"
              value={newGroupDesc}
              onChange={(e) => setNewGroupDesc(e.target.value)}
              placeholder="Descrição (opcional)"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-6"
            />
            <button
              type="submit"
              disabled={savingGroup}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400 sm:col-span-2"
            >
              <Plus className="h-4 w-4" />
              Criar
            </button>
          </form>

          {groups.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nenhum grupo cadastrado ainda.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/70 dark:divide-slate-800/80 dark:border-slate-800 dark:bg-slate-950/60">
              {groups.map((g) => (
                <div
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {g.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          g.active
                            ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {g.active ? 'Ativo' : 'Pausado'}
                      </span>
                      {g._count && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {g._count.members} participante(s) • {g._count.pools}{' '}
                          bolão(ões)
                        </span>
                      )}
                    </div>
                    {g.description && (
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {g.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleGroup(g.id)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      {g.active ? 'Pausar' : 'Ativar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveGroup(g)}
                      title="Excluir grupo"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : tab === 'domains' ? (
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Domínios de Confiança
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Qualquer usuário que entrar ou se cadastrar usando um e-mail com
              um destes domínios ativos será aprovado automaticamente. E-mails
              de outros domínios exigirão aprovação manual na aba "Usuários".
            </p>
          </div>

          <form
            onSubmit={handleCreateDomain}
            className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/80 sm:grid-cols-12"
          >
            <input
              type="text"
              required
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="Ex: studiosmelk.com.br"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-5"
            />
            <input
              type="text"
              value={newDomainDesc}
              onChange={(e) => setNewDomainDesc(e.target.value)}
              placeholder="Descrição (opcional, ex: E-mail corporativo)"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-5"
            />
            <button
              type="submit"
              disabled={savingDomain}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400 sm:col-span-2"
            >
              <Plus className="h-4 w-4" />
              Adicionar
            </button>
          </form>

          {domains.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nenhum domínio de confiança cadastrado. Todos os novos cadastros
              precisarão de aprovação manual.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/70 dark:divide-slate-800/80 dark:border-slate-800 dark:bg-slate-950/60">
              {domains.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        @{d.domain}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          d.active
                            ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {d.active ? 'Ativo' : 'Pausado'}
                      </span>
                    </div>
                    {d.description && (
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {d.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleDomain(d.id)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      {d.active ? 'Pausar' : 'Ativar'}
                    </button>
                    <button
                      onClick={() => handleRemoveDomain(d.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : tab === 'lottery-types' ? (
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Cadastro de Tipos de Jogos ({lotteryTypes.length})
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Gerencie os tipos de jogos disponíveis na abertura de bolões (ex.:
              Mega da Virada, Quina Friday, Loteca Especial, além das loterias
              consagradas), definindo valor do jogo e quantidade mínima/máxima
              de dezenas.
            </p>
          </div>

          <form
            onSubmit={handleSaveLotteryType}
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/80"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                {editingTypeId ? 'Editar Tipo de Jogo' : 'Novo Tipo de Jogo'}
              </p>
              {editingTypeId && (
                <button
                  type="button"
                  onClick={resetLotteryTypeForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-12">
              <input
                type="text"
                required
                value={ltName}
                onChange={(e) => setLtName(e.target.value)}
                placeholder="Nome (ex: Quina Friday, Loteca Especial)"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-4"
              />
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={ltBetPrice}
                onChange={(e) => setLtBetPrice(e.target.value)}
                placeholder="Aposta simples (R$)"
                title="Valor da aposta mínima (quantidade mínima de dezenas)"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-2"
              />
              <input
                type="number"
                min="1"
                max="100"
                required
                value={ltMinNumbers}
                onChange={(e) => setLtMinNumbers(e.target.value)}
                placeholder="Mín. dez."
                title="Quantidade mínima de dezenas por jogo"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-2"
              />
              <input
                type="number"
                min="1"
                max="100"
                required
                value={ltMaxNumbers}
                onChange={(e) => setLtMaxNumbers(e.target.value)}
                placeholder="Máx. dez."
                title="Quantidade máxima de dezenas por jogo"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-2"
              />
              <button
                type="submit"
                disabled={savingLotteryType}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400 sm:col-span-2"
              >
                <Plus className="h-4 w-4" />
                {editingTypeId ? 'Salvar' : 'Cadastrar'}
              </button>
              <input
                type="number"
                min="0"
                max="999"
                required
                value={ltRangeMin}
                onChange={(e) => setLtRangeMin(e.target.value)}
                placeholder="Nº inicial (ex: 1)"
                title="Menor número permitido no volante (ex: 01 na Mega-Sena, 00 na Lotomania)"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-2"
              />
              <input
                type="number"
                min="1"
                max="999"
                required
                value={ltRangeMax}
                onChange={(e) => setLtRangeMax(e.target.value)}
                placeholder="Nº final (ex: 60)"
                title="Maior número permitido no volante (ex: 60 na Mega-Sena)"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-2"
              />
              <input
                type="number"
                min="1"
                max="100"
                required
                value={ltDrawnNumbersCount}
                onChange={(e) => setLtDrawnNumbersCount(e.target.value)}
                placeholder="Qtd. sorteada (ex: 6)"
                title="Quantidade exata de números sorteados no resultado oficial (ex: 6 na Mega-Sena, 5 na Quina, 15 na Lotofácil)"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-3"
              />
              <input
                type="text"
                value={ltDescription}
                onChange={(e) => setLtDescription(e.target.value)}
                placeholder="Descrição / observação (opcional)"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 sm:col-span-5"
              />
            </div>

            {Number(ltBetPrice) > 0 &&
              Number(ltMinNumbers) >= 1 &&
              Number(ltMaxNumbers) >= Number(ltMinNumbers) && (
                <div className="rounded-lg border border-brand-200/80 bg-brand-50/60 px-3 py-2 text-[11px] text-brand-900 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-200">
                  <span className="font-bold">Tabela automática de combinações: </span>
                  {Array.from(
                    {
                      length: Math.min(
                        Number(ltMaxNumbers) - Number(ltMinNumbers) + 1,
                        8,
                      ),
                    },
                    (_, i) => Number(ltMinNumbers) + i,
                  )
                    .map((n) => {
                      const combs = calculateCombinations(
                        n,
                        Number(ltMinNumbers),
                      );
                      return `${n} dez: ${formatCurrency(combs * Number(ltBetPrice))} (${combs}x)`;
                    })
                    .join(' • ')}
                  {Number(ltMaxNumbers) - Number(ltMinNumbers) + 1 > 8
                    ? ` • ... • ${ltMaxNumbers} dez: ${formatCurrency(calculateCombinations(Number(ltMaxNumbers), Number(ltMinNumbers)) * Number(ltBetPrice))}`
                    : ''}
                </div>
              )}
          </form>

          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/70 dark:divide-slate-800/80 dark:border-slate-800 dark:bg-slate-950/60">
            {lotteryTypes.map((lt) => (
              <div
                key={lt.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {lt.name}
                    </span>
                    <span className="rounded-lg bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                      {formatCurrency(lt.betPrice)}
                    </span>
                    <span className="rounded-lg bg-slate-200/80 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {lt.minNumbers === lt.maxNumbers
                        ? `${lt.minNumbers} dezenas`
                        : `${lt.minNumbers} a ${lt.maxNumbers} dezenas`}
                    </span>
                    <span className="rounded-lg bg-slate-200/80 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      Volante: {String(lt.numberRangeMin).padStart(2, '0')} a{' '}
                      {String(lt.numberRangeMax).padStart(2, '0')}
                    </span>
                    <span className="rounded-lg bg-amber-100/80 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-gold-500/15 dark:text-gold-300">
                      Sorteio: {lt.drawnNumbersCount}{' '}
                      {lt.drawnNumbersCount === 1 ? 'número' : 'números'}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        lt.active
                          ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {lt.active ? 'Ativo' : 'Pausado'}
                    </span>
                  </div>
                  {lt.description && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {lt.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleEditLotteryType(lt)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button
                    onClick={() => handleToggleLotteryType(lt.id)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {lt.active ? 'Pausar' : 'Ativar'}
                  </button>
                  <button
                    onClick={() => handleRemoveLotteryType(lt.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : tab === 'feedbacks' ? (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Feedbacks, Bugs e Solicitações ({feedbacks.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Acompanhe e responda os envios feitos pelos participantes. Sua
                resposta aparece automaticamente na tela de Feedback do usuário.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'OPEN', label: 'Abertos' },
                  { id: 'IN_REVIEW', label: 'Em análise' },
                  { id: 'RESOLVED', label: 'Resolvidos' },
                  { id: 'CLOSED', label: 'Encerrados' },
                  { id: 'ALL', label: 'Todos' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFeedbackFilter(f.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    feedbackFilter === f.id
                      ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const visible =
              feedbackFilter === 'ALL'
                ? feedbacks
                : feedbacks.filter((fb) => fb.status === feedbackFilter);
            if (visible.length === 0) {
              return (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                  Nenhum registro encontrado para este filtro.
                </div>
              );
            }
            return (
              <div className="space-y-4">
                {visible.map((item) => {
                  const catMeta = FEEDBACK_CATEGORY_META[item.category];
                  const statusMeta = FEEDBACK_STATUS_META[item.status];
                  const messagesCount = item.messages?.length ?? 0;
                  const isExpanded = Boolean(expandedFeedbackIds[item.id]);
                  const toggleFeedback = () =>
                    setExpandedFeedbackIds((prev) => ({
                      ...prev,
                      [item.id]: !prev[item.id],
                    }));
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/75"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={toggleFeedback}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${catMeta.className}`}
                            >
                              {catMeta.label}
                            </span>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                            >
                              {statusMeta.label}
                            </span>
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {item.user
                                ? getUserDisplayName(item.user)
                                : 'Participante'}
                            </span>
                            {item.user?.email && (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                ({item.user.email})
                              </span>
                            )}
                            {messagesCount > 0 && (
                              <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                {messagesCount}{' '}
                                {messagesCount === 1 ? 'mensagem' : 'mensagens'}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            Enviado em {formatDateTime(item.createdAt)}
                          </p>
                          <h3 className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                            {item.subject}
                          </h3>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          {item.userId &&
                            (item.status === 'OPEN' ||
                              item.status === 'IN_REVIEW') && (() => {
                              const userOpenCount = feedbacks.filter(
                                (f) =>
                                  f.userId === item.userId &&
                                  (f.status === 'OPEN' ||
                                    f.status === 'IN_REVIEW'),
                              ).length;
                              if (userOpenCount < 2) return null;
                              return (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteOpenFeedbacksByUser(
                                      item.userId,
                                      item.user
                                        ? getUserDisplayName(item.user)
                                        : 'este usuário',
                                      userOpenCount,
                                    )
                                  }
                                  title={`Excluir todos os ${userOpenCount} chamados em aberto deste usuário`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Limpar {userOpenCount} abertos
                                </button>
                              );
                            })()}
                          <button
                            type="button"
                            onClick={() => handleDeleteFeedback(item.id)}
                            title="Excluir registro"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={toggleFeedback}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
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
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <>
                          <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            {item.message}
                          </p>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900/80">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                Status do chamado:
                              </span>
                              <select
                                value={statusDrafts[item.id] ?? item.status}
                                onChange={(e) =>
                                  setStatusDrafts((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value as FeedbackStatus,
                                  }))
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                              >
                                <option value="OPEN">Aberto</option>
                                <option value="IN_REVIEW">Em análise</option>
                                <option value="RESOLVED">Resolvido</option>
                                <option value="CLOSED">Encerrado</option>
                              </select>
                            </div>
                            <button
                              type="button"
                              disabled={savingFeedbackId === item.id}
                              onClick={() => handleReplyFeedback(item)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-300 bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 hover:bg-brand-100 disabled:opacity-60 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300 dark:hover:bg-brand-500/25"
                            >
                              <Check className="h-3.5 w-3.5" />
                              {savingFeedbackId === item.id
                                ? 'Salvando...'
                                : 'Atualizar Status'}
                            </button>
                          </div>

                          <FeedbackThread feedback={item} onChanged={loadAll} />
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </section>
      ) : tab === 'billing' ? (
        <AdminBillingPanel users={users} />
      ) : (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Página Inicial Pública (/)
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Escolha qual modelo de página inicial será exibido para visitantes
              antes do login. A alteração entra em vigor imediatamente e fica
              registrada na auditoria.
            </p>
          </div>

          {homeVariantFeedback && (
            <div className="flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs font-semibold text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{homeVariantFeedback}</span>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {/* Opção 1: Clássica */}
            <div
              className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                homePageVariant === 'CLASSIC'
                  ? 'border-brand-500 bg-brand-50/40 ring-2 ring-brand-500/20 dark:border-brand-400 dark:bg-brand-500/10'
                  : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60'
              }`}
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">
                      <LayoutTemplate className="h-5 w-5" />
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Clássica (Padrão)
                    </h3>
                  </div>
                  {homePageVariant === 'CLASSIC' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-brand-500 dark:text-slate-950">
                      <CheckCircle2 className="h-3 w-3" />
                      Ativa no site
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Visual institucional limpo e direto ao ponto, ideal para uso
                  durante todo o ano. Exibe estatísticas reais, bolões em
                  andamento, passo a passo, pilares de segurança, aviso +18,
                  cláusula de Rateio de Custos e LGPD.
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <a
                  href="/preview/home/classic"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Pré-visualizar
                </a>
                {homePageVariant !== 'CLASSIC' && (
                  <button
                    type="button"
                    disabled={savingHomeVariant}
                    onClick={() => handleSelectHomeVariant('CLASSIC')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                  >
                    {savingHomeVariant
                      ? 'Salvando...'
                      : 'Ativar como Página Inicial'}
                  </button>
                )}
              </div>
            </div>

            {/* Opção 2: Festas de Final de Ano */}
            <div
              className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                homePageVariant === 'YEAR_END'
                  ? 'border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/20 dark:border-gold-400 dark:bg-gold-500/10'
                  : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60'
              }`}
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-gold-500/20 dark:text-gold-300">
                      <PartyPopper className="h-5 w-5" />
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Festas de Final de Ano
                    </h3>
                  </div>
                  {homePageVariant === 'YEAR_END' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-slate-950 dark:bg-gold-400">
                      <CheckCircle2 className="h-3 w-3" />
                      Ativa no site
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Visual festivo e bem-humorado de virada de ano (paleta
                  dourado/esmeralda, textos divertidos de fim de ano), mantendo
                  100% das informações reais, aviso +18, cláusula de Rateio de
                  Custos Operacionais e conformidade LGPD.
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <a
                  href="/preview/home/year-end"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Pré-visualizar
                </a>
                {homePageVariant !== 'YEAR_END' && (
                  <button
                    type="button"
                    disabled={savingHomeVariant}
                    onClick={() => handleSelectHomeVariant('YEAR_END')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60 dark:bg-gold-400 dark:hover:bg-gold-300"
                  >
                    {savingHomeVariant
                      ? 'Salvando...'
                      : 'Ativar como Página Inicial'}
                  </button>
                )}
              </div>
            </div>

            {/* Opção 3: Festa de São João */}
            <div
              className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                homePageVariant === 'SAO_JOAO'
                  ? 'border-orange-500 bg-orange-50/50 ring-2 ring-orange-500/20 dark:border-orange-400 dark:bg-orange-500/10'
                  : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60'
              }`}
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-amber-300">
                      <Flame className="h-5 w-5" />
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Festa de São João
                    </h3>
                  </div>
                  {homePageVariant === 'SAO_JOAO' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-orange-600 px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-orange-500 dark:text-slate-950">
                      <CheckCircle2 className="h-3 w-3" />
                      Ativa no site
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Visual junino divertido com bandeirinhas coloridas e clima de
                  arraiá/fogueira (ideal para a Quina de São João), mantendo
                  100% das informações reais, aviso +18, Rateio de Custos e
                  LGPD.
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <a
                  href="/preview/home/sao-joao"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Pré-visualizar
                </a>
                {homePageVariant !== 'SAO_JOAO' && (
                  <button
                    type="button"
                    disabled={savingHomeVariant}
                    onClick={() => handleSelectHomeVariant('SAO_JOAO')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-60 dark:bg-orange-500 dark:text-slate-950 dark:hover:bg-orange-400"
                  >
                    {savingHomeVariant
                      ? 'Salvando...'
                      : 'Ativar como Página Inicial'}
                  </button>
                )}
              </div>
            </div>

            {/* Opção 4: Independência do Brasil */}
            <div
              className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                homePageVariant === 'INDEPENDENCE'
                  ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20 dark:border-emerald-400 dark:bg-emerald-500/10'
                  : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60'
              }`}
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-yellow-300">
                      <Flag className="h-5 w-5" />
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Independência do Brasil
                    </h3>
                  </div>
                  {homePageVariant === 'INDEPENDENCE' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-emerald-500 dark:text-slate-950">
                      <CheckCircle2 className="h-3 w-3" />
                      Ativa no site
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Visual verde, amarelo e azul de 7 de Setembro com humor
                  temático (ideal para a Lotofácil da Independência), mantendo
                  100% das informações reais, aviso +18, Rateio de Custos e
                  LGPD.
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <a
                  href="/preview/home/independence"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Pré-visualizar
                </a>
                {homePageVariant !== 'INDEPENDENCE' && (
                  <button
                    type="button"
                    disabled={savingHomeVariant}
                    onClick={() => handleSelectHomeVariant('INDEPENDENCE')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-blue-700 px-3.5 py-2 text-xs font-bold text-white hover:brightness-105 disabled:opacity-60"
                  >
                    {savingHomeVariant
                      ? 'Salvando...'
                      : 'Ativar como Página Inicial'}
                  </button>
                )}
              </div>
            </div>

            {/* Opção 5: Páscoa */}
            <div
              className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                homePageVariant === 'EASTER'
                  ? 'border-purple-500 bg-purple-50/50 ring-2 ring-purple-500/20 dark:border-purple-400 dark:bg-purple-500/10'
                  : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60'
              }`}
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300">
                      <Egg className="h-5 w-5" />
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Páscoa
                    </h3>
                  </div>
                  {homePageVariant === 'EASTER' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-purple-600 px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-purple-500 dark:text-slate-950">
                      <CheckCircle2 className="h-3 w-3" />
                      Ativa no site
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Visual alegre em tons lilás, fúcsia e dourado com humor de
                  Páscoa (ideal para a Dupla de Páscoa), mantendo 100% das
                  informações reais, aviso +18, Rateio de Custos e LGPD.
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <a
                  href="/preview/home/easter"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Pré-visualizar
                </a>
                {homePageVariant !== 'EASTER' && (
                  <button
                    type="button"
                    disabled={savingHomeVariant}
                    onClick={() => handleSelectHomeVariant('EASTER')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-500 px-3.5 py-2 text-xs font-bold text-white hover:brightness-105 disabled:opacity-60"
                  >
                    {savingHomeVariant
                      ? 'Salvando...'
                      : 'Ativar como Página Inicial'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {userGroupsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmUserGroupsModal}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {userGroupsModal.mode === 'approve'
                      ? 'Aprovar e Definir Grupo'
                      : 'Grupos do Participante'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {getUserDisplayName(userGroupsModal.user)} •{' '}
                    {userGroupsModal.user.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUserGroupsModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {userGroupsModal.mode === 'approve'
                  ? 'Selecione o(s) grupo(s) de que este participante faz parte para liberar o acesso:'
                  : 'Marque os grupos aos quais este participante terá acesso aos bolões:'}
              </p>

              <div className="space-y-2">
                {groups
                  .filter((g) => g.active)
                  .map((g) => {
                    const checked = userGroupsModal.selectedGroupIds.includes(
                      g.id,
                    );
                    return (
                      <label
                        key={g.id}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                          checked
                            ? 'border-indigo-400 bg-indigo-50/80 text-indigo-900 dark:border-indigo-500/50 dark:bg-indigo-500/15 dark:text-indigo-200'
                            : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setUserGroupsModal((prev) => {
                                if (!prev) return null;
                                const nextIds = e.target.checked
                                  ? [...prev.selectedGroupIds, g.id]
                                  : prev.selectedGroupIds.filter(
                                      (id) => id !== g.id,
                                    );
                                return { ...prev, selectedGroupIds: nextIds };
                              });
                            }}
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div>
                            <span className="block font-bold">{g.name}</span>
                            {g.description && (
                              <span className="block text-[11px] font-normal opacity-75">
                                {g.description}
                              </span>
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setUserGroupsModal(null)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={
                  savingUserGroups ||
                  (userGroupsModal.mode === 'approve' &&
                    userGroupsModal.selectedGroupIds.length === 0)
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {savingUserGroups
                  ? 'Salvando...'
                  : userGroupsModal.mode === 'approve'
                    ? 'Aprovar com grupo(s)'
                    : 'Salvar grupos'}
              </button>
            </div>
          </form>
        </div>
      )}

      {tempPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-gold-500/15 dark:text-gold-300">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Senha Provisória Gerada
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {tempPasswordModal.userName} • {tempPasswordModal.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTempPasswordModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Envie esta senha provisória ao usuário. No próximo login, ele
                será <strong>obrigado a definir uma nova senha pessoal</strong>{' '}
                antes de acessar o sistema.
              </p>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 dark:border-gold-500/35 dark:bg-gold-500/10">
                <code className="select-all font-mono text-lg font-extrabold tracking-widest text-slate-900 dark:text-white">
                  {tempPasswordModal.temporaryPassword}
                </code>
                <button
                  type="button"
                  onClick={handleCopyTempPassword}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                >
                  {copiedTempPass ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar
                    </>
                  )}
                </button>
              </div>

              <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                Por segurança, esta senha não fica armazenada em texto puro e
                não poderá ser visualizada novamente após fechar esta janela.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <a
                href={buildWhatsAppUrl(
                  buildTempPasswordWhatsAppMessage({
                    userName: tempPasswordModal.userName,
                    email: tempPasswordModal.email,
                    temporaryPassword: tempPasswordModal.temporaryPassword,
                  }),
                  tempPasswordModal.whatsappPhone,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {tempPasswordModal.whatsappPhone
                  ? 'Enviar no WhatsApp'
                  : 'Compartilhar no WhatsApp'}
              </a>
              <button
                type="button"
                onClick={() => setTempPasswordModal(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                Entendi, fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
