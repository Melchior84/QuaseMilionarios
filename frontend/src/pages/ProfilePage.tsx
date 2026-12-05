import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Crown,
  Download,
  FileText,
  Gift,
  KeyRound,
  Mail,
  Moon,
  Phone,
  Save,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { api, extractErrorMessage } from '../services/api';
import { AppUser, MyBillingStatusResponse } from '../types';
import { formatDateTime, maskCpf, maskPhone } from '../utils/format';

export function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [cpf, setCpf] = useState(user?.cpf || '');
  const [whatsappPhone, setWhatsappPhone] = useState(user?.whatsappPhone || '');
  const [pixKey, setPixKey] = useState(user?.pixKey || '');
  const [receiveEmails, setReceiveEmails] = useState(
    user?.receiveEmails !== false,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [billingStatus, setBillingStatus] =
    useState<MyBillingStatusResponse | null>(null);

  useEffect(() => {
    api
      .get<MyBillingStatusResponse>('/billing/me')
      .then((res) => setBillingStatus(res.data))
      .catch(() => {});
  }, []);

  // Exportação de dados pessoais (LGPD)
  const [exportingData, setExportingData] = useState(false);

  // Encerramento definitivo de conta (anonimização LGPD)
  const [showCloseAccount, setShowCloseAccount] = useState(false);
  const [closeConfirmation, setCloseConfirmation] = useState('');
  const [closingAccount, setClosingAccount] = useState(false);
  const [closeError, setCloseError] = useState('');

  const handleExportMyData = async () => {
    setExportingData(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await api.get('/auth/export-data');
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quase-milionarios-meus-dados-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSuccess('Arquivo com seus dados pessoais baixado com sucesso!');
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Não foi possível exportar seus dados.'),
      );
    } finally {
      setExportingData(false);
    }
  };

  const [justSaved, setJustSaved] = useState(false);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setToast(null);
    setJustSaved(false);
    setSaving(true);

    try {
      const { data } = await api.patch<AppUser>('/auth/profile', {
        displayName,
        cpf,
        whatsappPhone,
        pixKey,
        receiveEmails,
      });
      setUser(data);
      setDisplayName(data.displayName || '');
      setCpf(data.cpf || '');
      setWhatsappPhone(data.whatsappPhone || '');
      setPixKey(data.pixKey || '');
      setReceiveEmails(data.receiveEmails !== false);
      const msg = 'Perfil atualizado com sucesso!';
      setSuccess(msg);
      setJustSaved(true);
      setToast({ type: 'success', message: msg });
      setTimeout(() => setJustSaved(false), 3000);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const msg = extractErrorMessage(
        err,
        'Não foi possível salvar seu perfil.',
      );
      setError(msg);
      setToast({ type: 'error', message: msg });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  const handleCloseAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setCloseError('');
    if (closeConfirmation.trim().toUpperCase() !== 'ENCERRAR') {
      setCloseError('Digite exatamente a palavra ENCERRAR para confirmar.');
      return;
    }

    setClosingAccount(true);
    try {
      await api.post('/auth/close-account', {
        confirmation: closeConfirmation.trim().toUpperCase(),
      });
      logout();
      navigate('/', { replace: true });
    } catch (err) {
      setCloseError(
        extractErrorMessage(
          err,
          'Não foi possível encerrar sua conta no momento.',
        ),
      );
    } finally {
      setClosingAccount(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-xl transition-all ${
            toast.type === 'success'
              ? 'border-brand-300 bg-brand-600 text-white shadow-brand-600/25 dark:border-brand-400/40 dark:bg-brand-500 dark:text-slate-950'
              : 'border-rose-300 bg-rose-600 text-white shadow-rose-600/25 dark:border-rose-400/40 dark:bg-rose-500 dark:text-white'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Fechar aviso"
            className="rounded-lg p-0.5 opacity-80 transition hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          Meu Perfil
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Mantenha seus dados de contato e preferências atualizados para os
          bolões.
        </p>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none sm:p-8">
        {error && (
          <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Dados fixos do cadastro */}
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/70 sm:grid-cols-2">
            <div>
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <User className="h-3.5 w-3.5" />
                Nome do cadastro (mantido)
              </span>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                {user?.name}
              </p>
            </div>
            <div>
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <Mail className="h-3.5 w-3.5" />
                E-mail da conta
              </span>
              <p className="mt-1 truncate text-sm font-semibold text-slate-700 dark:text-slate-300">
                {user?.email}
              </p>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Nome de exibição (site e e-mails)
            </label>
            <input
              type="text"
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={user?.name || 'Como você quer aparecer nos bolões'}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Seu nome original de cadastro permanece preservado. Se deixar em
              branco, será exibido "{user?.name}".
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Número de CPF
              </label>
              <div className="relative">
                <CreditCard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                <input
                  type="text"
                  inputMode="numeric"
                  value={cpf}
                  onChange={(e) => setCpf(maskCpf(e.target.value))}
                  placeholder="000.000.000-00"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Celular / WhatsApp
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                <input
                  type="tel"
                  inputMode="numeric"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(maskPhone(e.target.value))}
                  placeholder="(11) 99999-9999"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Chave PIX para recebimento de prêmios (opcional)
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                maxLength={180}
                value={pixKey}
                onChange={(e) => setPixKey(e.target.value)}
                placeholder="CPF, e-mail, celular ou chave aleatória"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
              />
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Usada apenas pelo organizador para transferir sua parte caso algum
              bolão em que você participa seja contemplado. Visível somente para
              você e para o organizador.
            </p>
          </div>

          <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Notificações por E-mail
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:border-brand-300 dark:border-slate-800 dark:bg-slate-950/70 dark:hover:border-brand-500/40">
              <input
                type="checkbox"
                checked={receiveEmails}
                onChange={(e) => setReceiveEmails(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <div className="space-y-1">
                <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                  Receber e-mails dos bolões
                </span>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enviamos por e-mail o resumo do fechamento (com os números
                  escolhidos) e a conferência do resultado do sorteio. Caso não
                  deseje receber e-mails, basta desmarcar esta opção — você pode
                  habilitar ou desabilitar novamente a qualquer momento aqui em{' '}
                  <strong>Meu Perfil</strong>.
                </p>
              </div>
            </label>
          </div>

          <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Preferência de Tema
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                  theme === 'light'
                    ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-900'
                }`}
              >
                <Sun className="h-4 w-4 text-amber-500" />
                <span>Tema Claro</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                  theme === 'dark'
                    ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-900'
                }`}
              >
                <Moon className="h-4 w-4 text-brand-500" />
                <span>Tema Escuro</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            {success && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300">
                <CheckCircle2 className="h-4 w-4" />
                {success}
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-brand-600/20 transition hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:shadow-brand-500/20 dark:hover:bg-brand-400"
            >
              {justSaved ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>
                {saving
                  ? 'Salvando...'
                  : justSaved
                    ? 'Perfil Salvo!'
                    : 'Salvar Perfil'}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* Minha Assinatura */}
      <section className="rounded-3xl border border-indigo-200/80 bg-gradient-to-br from-white via-white to-indigo-50/40 p-6 shadow-sm dark:border-indigo-500/30 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30 dark:shadow-none sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              {billingStatus?.accessSource === 'FREE_MODE' ? (
                <Gift className="h-5 w-5" />
              ) : (
                <Crown className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Minha Assinatura
                </h2>
                {billingStatus && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      billingStatus.accessSource === 'FREE_MODE'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : billingStatus.accessSource === 'ACTIVE' ||
                            billingStatus.accessSource === 'EXEMPT' ||
                            billingStatus.accessSource === 'ROLE' ||
                            billingStatus.accessSource === 'TRIAL'
                          ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                    }`}
                  >
                    {billingStatus.accessSource === 'FREE_MODE'
                      ? 'Acesso Livre (Lançamento)'
                      : billingStatus.accessSource === 'ROLE'
                        ? 'Acesso Administrativo'
                        : billingStatus.accessSource === 'EXEMPT'
                          ? 'Cortesia / Isento'
                          : billingStatus.accessSource === 'TRIAL'
                            ? 'Período de Teste'
                            : billingStatus.accessSource === 'ACTIVE'
                              ? billingStatus.subscription?.plan?.name ||
                                'Assinatura Ativa'
                              : 'Sem assinatura ativa'}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {billingStatus?.accessSource === 'FREE_MODE'
                  ? billingStatus.freeModeNotice ||
                    'A plataforma está em fase gratuita de lançamento. Todos os recursos liberados para seu perfil estão disponíveis sem custo.'
                  : billingStatus?.accessSource === 'EXEMPT'
                    ? `Você possui acesso cortesia (${billingStatus.subscription?.tier === 'ORGANIZER' ? 'Organizador + Participante' : 'Participante'})${billingStatus.subscription?.exemptReason ? ` — ${billingStatus.subscription.exemptReason}` : ''}.`
                    : billingStatus?.accessSource === 'ACTIVE' ||
                        billingStatus?.accessSource === 'TRIAL'
                      ? `Plano ${billingStatus.subscription?.tier === 'ORGANIZER' ? 'Organizador' : 'Participante'} ativo${billingStatus.subscription?.currentPeriodEnd ? ` até ${formatDateTime(billingStatus.subscription.currentPeriodEnd)}` : ' sem data de expiração'}.`
                      : billingStatus?.accessSource === 'ROLE'
                        ? 'Seu perfil administrativo possui acesso irrestrito à plataforma.'
                        : 'Você pode consultar seu histórico, resultados e carteira normalmente. Para entrar em novos bolões ou criar novos sorteios, ative um plano.'}
              </p>
            </div>
          </div>

          <Link
            to="/planos"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
          >
            <Crown className="h-3.5 w-3.5" />
            Ver Planos
          </Link>
        </div>
      </section>

      {/* Portabilidade e Privacidade (LGPD) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Seus dados pessoais e privacidade (LGPD)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Em conformidade com a Lei Geral de Proteção de Dados (Lei nº
                13.709/2018), você pode baixar uma cópia completa dos seus dados
                cadastrais e do seu histórico de participações em formato JSON,
                ou consultar nossa{' '}
                <Link
                  to="/privacidade"
                  className="font-semibold text-brand-600 hover:underline dark:text-brand-400"
                >
                  Política de Privacidade e Termos de Uso
                </Link>
                .
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportMyData}
            disabled={exportingData}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-brand-300 bg-brand-50 px-4 py-2 text-xs font-bold text-brand-700 transition hover:bg-brand-100 disabled:opacity-60 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300 dark:hover:bg-brand-500/25"
          >
            <Download className="h-3.5 w-3.5" />
            {exportingData ? 'Gerando arquivo...' : 'Baixar meus dados (JSON)'}
          </button>
        </div>
      </section>

      {/* Zona de Perigo: Encerrar vínculo / Anonimização definitiva */}
      <section className="rounded-3xl border border-rose-200 bg-white p-6 shadow-sm dark:border-rose-500/30 dark:bg-slate-900/75 dark:shadow-none sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Encerrar vínculo com o Quase Milionários
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Remova definitivamente seus dados pessoais (nome, e-mail, CPF e
                WhatsApp) deste site. O histórico financeiro dos bolões em que
                você participou permanece preservado de forma anônima e a ação
                fica registrada na auditoria.
              </p>
            </div>
          </div>

          {!showCloseAccount && (
            <button
              type="button"
              onClick={() => {
                setShowCloseAccount(true);
                setCloseError('');
                setCloseConfirmation('');
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Encerrar minha conta
            </button>
          )}
        </div>

        {showCloseAccount && (
          <form
            onSubmit={handleCloseAccount}
            className="mt-5 space-y-3 rounded-2xl border border-rose-200 bg-rose-50/60 p-4 dark:border-rose-500/30 dark:bg-rose-950/20"
          >
            <p className="text-xs leading-relaxed text-rose-900 dark:text-rose-200">
              <strong>Atenção — ação irreversível:</strong> seus dados pessoais
              no Quase Milionários serão anonimizados permanentemente e sua
              sessão será encerrada na hora. As participações passadas nos
              bolões continuarão no histórico como{' '}
              <strong>"Usuário removido"</strong>.
            </p>

            {closeError && (
              <div className="rounded-xl border border-rose-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-500/40 dark:bg-slate-950 dark:text-rose-300">
                {closeError}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-rose-900 dark:text-rose-200">
                Para confirmar, digite <strong>ENCERRAR</strong> abaixo:
              </label>
              <input
                type="text"
                value={closeConfirmation}
                onChange={(e) => setCloseConfirmation(e.target.value)}
                placeholder="Digite ENCERRAR"
                className="w-full rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-rose-500 focus:outline-none dark:border-rose-500/40 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowCloseAccount(false);
                  setCloseConfirmation('');
                  setCloseError('');
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={
                  closingAccount ||
                  closeConfirmation.trim().toUpperCase() !== 'ENCERRAR'
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {closingAccount
                  ? 'Encerrando...'
                  : 'Confirmar encerramento definitivo'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
