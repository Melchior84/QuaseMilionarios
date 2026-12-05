import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Crown,
  ExternalLink,
  Gift,
  Pencil,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import {
  AdminBillingOverviewResponse,
  AppUser,
  SubscriptionPlanItem,
  SubscriptionStatus,
  SubscriptionTier,
} from '../types';
import { formatCurrency, formatDateTime, getUserDisplayName } from '../utils/format';

export function AdminBillingPanel({ users }: { users: AppUser[] }) {
  const [overview, setOverview] = useState<AdminBillingOverviewResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Config form
  const [monetizationEnabled, setMonetizationEnabled] = useState(false);
  const [freeTrialDays, setFreeTrialDays] = useState('0');
  const [freeModeNotice, setFreeModeNotice] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  // Plan edit
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [editPlanName, setEditPlanName] = useState('');
  const [editPlanPrice, setEditPlanPrice] = useState('');
  const [editPlanDesc, setEditPlanDesc] = useState('');
  const [editPlanActive, setEditPlanActive] = useState(true);
  const [savingPlan, setSavingPlan] = useState(false);

  // Grant subscription / cortesia
  const [grantUserId, setGrantUserId] = useState('');
  const [grantTier, setGrantTier] = useState<SubscriptionTier>('PARTICIPANT');
  const [grantStatus, setGrantStatus] = useState<SubscriptionStatus>('EXEMPT');
  const [grantPlanId, setGrantPlanId] = useState('');
  const [grantPeriodEnd, setGrantPeriodEnd] = useState('');
  const [grantReason, setGrantReason] = useState('');
  const [savingGrant, setSavingGrant] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get<AdminBillingOverviewResponse>(
        '/admin/billing/overview',
      );
      setOverview(data);
      setMonetizationEnabled(data.config.monetizationEnabled);
      setFreeTrialDays(String(data.config.freeTrialDays ?? 0));
      setFreeModeNotice(data.config.freeModeNotice || '');
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Não foi possível carregar as configurações de monetização.',
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setError('');
    setFeedback('');
    try {
      await api.patch('/admin/billing/config', {
        monetizationEnabled,
        freeTrialDays: Math.max(0, Math.min(90, Number(freeTrialDays) || 0)),
        freeModeNotice: freeModeNotice.trim() || null,
      });
      setFeedback(
        monetizationEnabled
          ? 'Monetização ATIVADA! Usuários sem assinatura ativa ou cortesia agora precisarão assinar para entrar ou criar novos bolões.'
          : 'Modo Gratuito (Acesso Livre) salvo com sucesso.',
      );
      await loadOverview();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao salvar configuração.'));
    } finally {
      setSavingConfig(false);
    }
  };

  const startEditPlan = (plan: SubscriptionPlanItem) => {
    setEditingPlanId(plan.id);
    setEditPlanName(plan.name);
    setEditPlanPrice((plan.priceCents / 100).toFixed(2).replace('.', ','));
    setEditPlanDesc(plan.description || '');
    setEditPlanActive(plan.active);
  };

  const handleSavePlan = async (planId: string) => {
    const numeric = Number(editPlanPrice.replace(/\./g, '').replace(',', '.'));
    if (Number.isNaN(numeric) || numeric < 0) {
      setError('Informe um preço válido para o plano.');
      return;
    }
    setSavingPlan(true);
    setError('');
    setFeedback('');
    try {
      await api.patch(`/admin/billing/plans/${planId}`, {
        name: editPlanName.trim(),
        description: editPlanDesc.trim() || null,
        priceCents: Math.round(numeric * 100),
        active: editPlanActive,
      });
      setEditingPlanId(null);
      setFeedback('Plano atualizado com sucesso.');
      await loadOverview();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao atualizar plano.'));
    } finally {
      setSavingPlan(false);
    }
  };

  const handleGrantSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantUserId) {
      setError('Selecione um usuário.');
      return;
    }
    setSavingGrant(true);
    setError('');
    setFeedback('');
    try {
      await api.post(`/admin/billing/users/${grantUserId}/grant`, {
        tier: grantTier,
        status: grantStatus,
        planId: grantPlanId || null,
        currentPeriodEnd: grantPeriodEnd
          ? new Date(`${grantPeriodEnd}T23:59:59`).toISOString()
          : null,
        exemptReason: grantReason.trim() || null,
      });
      setGrantUserId('');
      setGrantReason('');
      setGrantPeriodEnd('');
      setFeedback('Assinatura/cortesia registrada com sucesso!');
      await loadOverview();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao conceder assinatura.'));
    } finally {
      setSavingGrant(false);
    }
  };

  const handleRevoke = async (subId: string) => {
    if (!window.confirm('Deseja revogar esta assinatura/cortesia?')) return;
    setError('');
    setFeedback('');
    try {
      await api.delete(`/admin/billing/subscriptions/${subId}`);
      setFeedback('Assinatura revogada.');
      await loadOverview();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao revogar assinatura.'));
    }
  };

  if (loading && !overview) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60" />
        <div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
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

      {/* KPIs */}
      {overview && (
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/75">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Modo Atual
            </p>
            <p
              className={`mt-1 font-display text-lg font-extrabold ${
                overview.config.monetizationEnabled
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {overview.config.monetizationEnabled
                ? 'Monetização Ativa'
                : 'Acesso Livre'}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/75">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Assinantes Pagos
            </p>
            <p className="mt-1 font-display text-lg font-extrabold text-slate-900 dark:text-white">
              {overview.stats.activeCount}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/75">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Cortesias / Isentos
            </p>
            <p className="mt-1 font-display text-lg font-extrabold text-slate-900 dark:text-white">
              {overview.stats.exemptCount}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/75">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              MRR Estimado
            </p>
            <p className="mt-1 font-display text-lg font-extrabold text-brand-700 dark:text-brand-300">
              {formatCurrency(overview.stats.estimatedMrrCents / 100)}
            </p>
          </div>
        </div>
      )}

      {/* Controle Global (Chave Liga / Desliga) */}
      <form
        onSubmit={handleSaveConfig}
        className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Controle Global de Monetização
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mantenha desligado para acesso 100% gratuito no lançamento.
                Quando ativado, o sistema passa a exigir assinatura para entrar
                ou criar novos bolões.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/planos"
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Pré-visualizar /planos
            </Link>
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Atualizar
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Exigir Assinatura
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {monetizationEnabled
                  ? 'Ativado (Paywall ligado)'
                  : 'Desligado (Acesso livre)'}
              </p>
            </div>
            <input
              type="checkbox"
              checked={monetizationEnabled}
              onChange={(e) => setMonetizationEnabled(e.target.checked)}
              className="h-5 w-5 accent-indigo-600"
            />
          </label>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Dias de Trial (0 = sem trial)
            </label>
            <input
              type="number"
              min={0}
              max={90}
              value={freeTrialDays}
              onChange={(e) => setFreeTrialDays(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Aviso na tela /planos (modo gratuito)
            </label>
            <input
              type="text"
              maxLength={255}
              value={freeModeNotice}
              onChange={(e) => setFreeModeNotice(e.target.value)}
              placeholder="Fase de Lançamento — Acesso 100% gratuito..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60 dark:bg-indigo-500 dark:text-slate-950"
          >
            <Save className="h-3.5 w-3.5" />
            {savingConfig ? 'Salvando...' : 'Salvar Configuração'}
          </button>
        </div>
      </form>

      {/* Tabela de Planos */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Planos Configurados
        </h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Ajuste nomes, descrições e valores a qualquer momento sem alterar
          código.
        </p>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {(overview?.plans ?? []).map((plan) => {
            const isEditing = editingPlanId === plan.id;
            return (
              <div
                key={plan.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/50"
              >
                {isEditing ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={editPlanName}
                      onChange={(e) => setEditPlanName(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editPlanPrice}
                        onChange={(e) => setEditPlanPrice(e.target.value)}
                        placeholder="29,90"
                        className="w-32 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                      />
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={editPlanActive}
                          onChange={(e) => setEditPlanActive(e.target.checked)}
                        />
                        Ativo
                      </label>
                    </div>
                    <textarea
                      rows={2}
                      value={editPlanDesc}
                      onChange={(e) => setEditPlanDesc(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingPlanId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={savingPlan}
                        onClick={() => handleSavePlan(plan.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1 text-xs font-bold text-white dark:bg-brand-500 dark:text-slate-950"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Salvar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            plan.tier === 'ORGANIZER'
                              ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                              : 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300'
                          }`}
                        >
                          {plan.tier === 'ORGANIZER'
                            ? 'Organizador'
                            : 'Participante'}
                        </span>
                        <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {plan.interval === 'ANNUAL' ? 'Anual' : 'Mensal'}
                        </span>
                        {!plan.active && (
                          <span className="rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                            Inativo
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                        {plan.name} —{' '}
                        <span className="text-brand-700 dark:text-brand-300">
                          {formatCurrency(plan.priceCents / 100)}
                        </span>
                      </p>
                      {plan.description && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {plan.description}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => startEditPlan(plan)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-white hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                      title="Editar plano"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Conceder Cortesia / Assinatura Manual */}
      <form
        onSubmit={handleGrantSubscription}
        className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <Gift className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Conceder Cortesia ou Assinatura Manual
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ideal para liberar amigos fundadores (Cortesia/Isento) ou ativar
              um plano manualmente. Conceder nível Organizador promove o usuário
              automaticamente para Organizador.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Usuário
            </label>
            <select
              value={grantUserId}
              onChange={(e) => setGrantUserId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Selecione um usuário...</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {getUserDisplayName(u)} ({u.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Nível de Acesso
            </label>
            <select
              value={grantTier}
              onChange={(e) => setGrantTier(e.target.value as SubscriptionTier)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="PARTICIPANT">Participante</option>
              <option value="ORGANIZER">
                Organizador (inclui Participante)
              </option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Tipo / Status
            </label>
            <select
              value={grantStatus}
              onChange={(e) =>
                setGrantStatus(e.target.value as SubscriptionStatus)
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="EXEMPT">Cortesia / Isento</option>
              <option value="ACTIVE">Assinatura Ativa (Manual)</option>
              <option value="TRIAL">Período de Teste (Trial)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Plano associado (opcional)
            </label>
            <select
              value={grantPlanId}
              onChange={(e) => setGrantPlanId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Nenhum plano específico</option>
              {(overview?.plans ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatCurrency(p.priceCents / 100)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Válido até (vazio = vitalício)
            </label>
            <input
              type="date"
              value={grantPeriodEnd}
              onChange={(e) => setGrantPeriodEnd(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Motivo / Observação (opcional)
            </label>
            <input
              type="text"
              maxLength={200}
              value={grantReason}
              onChange={(e) => setGrantReason(e.target.value)}
              placeholder="Ex.: Amigo fundador, parceria..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={savingGrant}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {savingGrant ? 'Registrando...' : 'Conceder Acesso'}
          </button>
        </div>
      </form>

      {/* Lista de Assinaturas & Cortesias */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Assinaturas e Cortesias Registradas (
            {overview?.subscriptions.length ?? 0})
          </h3>
        </div>

        {!overview || overview.subscriptions.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            Nenhuma assinatura ou cortesia registrada ainda.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {overview.subscriptions.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-950/40"
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {sub.user ? getUserDisplayName(sub.user) : sub.userId}{' '}
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      ({sub.user?.email})
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Nível:{' '}
                    <strong>
                      {sub.tier === 'ORGANIZER'
                        ? 'Organizador'
                        : 'Participante'}
                    </strong>{' '}
                    • Status: <strong>{sub.status}</strong>
                    {sub.currentPeriodEnd
                      ? ` • Até ${formatDateTime(sub.currentPeriodEnd)}`
                      : ' • Sem expiração'}
                    {sub.exemptReason ? ` • ${sub.exemptReason}` : ''}
                  </p>
                </div>
                {(sub.status === 'ACTIVE' ||
                  sub.status === 'EXEMPT' ||
                  sub.status === 'TRIAL') && (
                  <button
                    type="button"
                    onClick={() => handleRevoke(sub.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" />
                    Revogar
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
