import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Plus,
  Receipt,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api, extractErrorMessage, getAssetUrl } from '../services/api';
import { AppUser, PoolParticipation, TrustedDomain } from '../types';
import {
  formatCurrency,
  formatDateTime,
  getUserDisplayName,
} from '../utils/format';

export function AdminPage() {
  const { user: currentUser } = useAuth();
  const [tab, setTab] = useState<'payments' | 'users' | 'domains'>('payments');

  const [pendingPayments, setPendingPayments] = useState<PoolParticipation[]>(
    [],
  );
  const [users, setUsers] = useState<AppUser[]>([]);
  const [domains, setDomains] = useState<TrustedDomain[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [newDomain, setNewDomain] = useState('');
  const [newDomainDesc, setNewDomainDesc] = useState('');
  const [savingDomain, setSavingDomain] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [paymentsRes, usersRes, domainsRes] = await Promise.all([
        api.get<PoolParticipation[]>('/participations/pending'),
        api.get<AppUser[]>('/users'),
        api.get<TrustedDomain[]>('/trusted-domains'),
      ]);
      setPendingPayments(paymentsRes.data);
      setUsers(usersRes.data);
      setDomains(domainsRes.data);
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao carregar dados administrativos.'),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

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

  const pendingUsersCount = users.filter(
    (u) => u.approvalStatus === 'PENDING',
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Painel Administrativo
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Confirme pagamentos PIX, aprove cadastros e gerencie os domínios de
            confiança.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
          <button
            onClick={() => setTab('payments')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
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
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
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
            onClick={() => setTab('domains')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'domains'
                ? 'bg-brand-600 text-white dark:bg-brand-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Globe className="h-4 w-4" />
            <span>Domínios de Confiança</span>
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
                      <Link
                        to={`/boloes/${p.pool.id}`}
                        className="inline-block text-xs font-bold text-brand-600 hover:underline dark:text-brand-400"
                      >
                        {p.pool.name} ({p.pool.lotteryType} •{' '}
                        {p.pool.drawReference})
                      </Link>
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
                      <a
                        href={getAssetUrl(p.receiptUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        Abrir comprovante
                        <ExternalLink className="h-3 w-3" />
                      </a>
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
      ) : tab === 'users' ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
          <h2 className="mb-1 font-display text-lg font-bold text-slate-900 dark:text-white">
            Usuários & Aprovações ({users.length})
          </h2>
          <p className="mb-5 text-xs text-slate-500 dark:text-slate-400">
            Usuários que se cadastram com e-mail fora dos domínios de confiança
            ficam pendentes até um admin aprovar.
          </p>

          <div className="space-y-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/75 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {getUserDisplayName(u)}
                    </span>
                    {u.displayName && u.displayName !== u.name && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        (cadastro: {u.name})
                      </span>
                    )}
                    {u.role === 'ADMIN' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-gold-500/15 dark:text-gold-300">
                        <ShieldCheck className="h-3 w-3" />
                        Admin
                      </span>
                    )}
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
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
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {u.email} • Cadastrado em {formatDateTime(u.createdAt)}
                    {u.cpf ? ` • CPF: ${u.cpf}` : ''}
                    {u.whatsappPhone ? ` • WhatsApp: ${u.whatsappPhone}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {u.approvalStatus !== 'APPROVED' && (
                    <button
                      onClick={() => handleUserApproval(u.id, 'approve')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Aprovar
                    </button>
                  )}
                  {u.approvalStatus !== 'REJECTED' &&
                    u.id !== currentUser?.id && (
                      <button
                        onClick={() => handleUserApproval(u.id, 'reject')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Recusar
                      </button>
                    )}
                  {u.id !== currentUser?.id && (
                    <button
                      onClick={() => handleToggleRole(u)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      {u.role === 'ADMIN' ? 'Remover Admin' : 'Tornar Admin'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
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
      )}
    </div>
  );
}
