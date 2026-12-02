import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowLeft,
  CheckCircle2,
  Clover,
  Lock,
  Mail,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';
import { GoogleButton } from '../components/GoogleButton';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../contexts/AuthContext';
import { api, extractErrorMessage } from '../services/api';

export function AuthPage() {
  const { login, register, resendVerification } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<
    string | null
  >(null);
  const [pendingRequiresAdminApproval, setPendingRequiresAdminApproval] =
    useState(false);
  const [unverifiedLoginEmail, setUnverifiedLoginEmail] = useState<
    string | null
  >(null);
  const [resending, setResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState('');
  const [domainTrusted, setDomainTrusted] = useState<boolean | null>(null);
  const [confirmAdult, setConfirmAdult] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotSubmitting, setForgotSubmitting] = useState(false);
  const [forgotFeedback, setForgotFeedback] = useState('');

  useEffect(() => {
    if (mode !== 'register') {
      setDomainTrusted(null);
      setConfirmAdult(false);
      return;
    }
    const trimmed = email.trim().toLowerCase();
    const atIdx = trimmed.indexOf('@');
    if (atIdx <= 0 || !trimmed.slice(atIdx + 1).includes('.')) {
      setDomainTrusted(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .get<{ trusted: boolean }>('/auth/check-domain', {
          params: { email: trimmed },
        })
        .then(({ data }) => {
          if (!cancelled) {
            setDomainTrusted(Boolean(data.trusted));
            if (data.trusted) setConfirmAdult(false);
          }
        })
        .catch(() => {
          if (!cancelled) setDomainTrusted(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [email, mode]);

  const requiresAdultDeclaration =
    mode === 'register' && domainTrusted === false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResendFeedback('');
    setUnverifiedLoginEmail(null);

    if (requiresAdultDeclaration && !confirmAdult) {
      setError(
        'Para concluir o cadastro, declare expressamente que você possui 18 anos ou mais.',
      );
      return;
    }

    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login(email, password);
        navigate('/', { replace: true });
      } else {
        const res = await register(
          name,
          email,
          password,
          requiresAdultDeclaration ? confirmAdult : undefined,
        );
        if (res.requiresEmailVerification) {
          setPendingVerificationEmail(res.email);
          setPendingRequiresAdminApproval(Boolean(res.requiresAdminApproval));
          setPassword('');
        } else {
          navigate('/', { replace: true });
        }
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const payload = err.response?.data as
          | { code?: string; email?: string }
          | undefined;
        if (payload?.code === 'EMAIL_NOT_VERIFIED') {
          setUnverifiedLoginEmail(payload.email || email.trim().toLowerCase());
        } else if (payload?.code === 'ADULT_CONFIRMATION_REQUIRED') {
          setDomainTrusted(false);
        }
      }
      setError(
        extractErrorMessage(
          err,
          mode === 'login'
            ? 'Não foi possível entrar. Verifique seus dados.'
            : 'Não foi possível concluir seu cadastro.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async (targetEmail: string) => {
    setResending(true);
    setResendFeedback('');
    try {
      const res = await resendVerification(targetEmail);
      setResendFeedback(res.message);
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Não foi possível reenviar o e-mail de confirmação.',
        ),
      );
    } finally {
      setResending(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setForgotFeedback('');
    setForgotSubmitting(true);
    try {
      const { data } = await api.post<{ message: string }>(
        '/auth/forgot-password',
        { email },
      );
      setForgotFeedback(
        data.message ||
          'Se o e-mail estiver cadastrado, enviamos um link de redefinição de senha.',
      );
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Não foi possível solicitar a recuperação de senha.',
        ),
      );
    } finally {
      setForgotSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-50 px-4 py-12 transition-colors duration-200 dark:bg-slate-950">
      <div className="absolute left-4 top-4 z-10 sm:left-6 sm:top-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm backdrop-blur transition hover:text-slate-950 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Início</span>
        </Link>
      </div>
      <div className="absolute right-4 top-4 z-10 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-brand-400/20 blur-3xl dark:bg-brand-500/15" />
      <div className="pointer-events-none absolute -bottom-32 right-1/4 h-80 w-80 rounded-full bg-gold-400/15 blur-3xl dark:bg-gold-500/10" />

      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-xl shadow-brand-500/25 dark:from-brand-400 dark:to-brand-600 dark:text-slate-950">
            <Clover className="h-8 w-8 stroke-[2.4]" />
          </div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Quase{' '}
            <span className="text-brand-600 dark:text-brand-400">
              Milionários
            </span>
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Organize bolões de loteria entre amigos com controle total de cotas,
            PIX e bilhetes.
          </p>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-rose-300 bg-rose-50 px-3.5 py-1 text-xs font-bold text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300">
            <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
              18+
            </span>
            <span>Proibido para menores de 18 anos</span>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200/90 bg-white/90 p-6 shadow-xl shadow-slate-900/5 backdrop-blur dark:border-slate-800/90 dark:bg-slate-900/80 dark:shadow-2xl sm:p-8">
          {pendingVerificationEmail ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                <MailCheck className="h-6 w-6" />
              </div>
              <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                Confirme seu e-mail
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Enviamos um link de confirmação para{' '}
                <strong className="text-slate-900 dark:text-white">
                  {pendingVerificationEmail}
                </strong>
                . Abra sua caixa de entrada (ou spam) e clique no link para
                ativar sua conta.
              </p>

              {pendingRequiresAdminApproval && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-left text-xs text-amber-900 dark:border-gold-500/30 dark:bg-gold-500/10 dark:text-amber-200">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-gold-400" />
                  <p>
                    Como este e-mail está fora dos domínios autorizados, após a
                    confirmação do e-mail o seu acesso também aguardará a
                    aprovação de um administrador.
                  </p>
                </div>
              )}

              {resendFeedback && (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2.5 text-xs text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{resendFeedback}</span>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  disabled={resending}
                  onClick={() => handleResend(pendingVerificationEmail)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-brand-300 bg-brand-50 py-2.5 text-xs font-bold text-brand-700 hover:bg-brand-100 disabled:opacity-60 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300 dark:hover:bg-brand-500/25"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`}
                  />
                  {resending
                    ? 'Reenviando...'
                    : 'Reenviar e-mail de confirmação'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingVerificationEmail(null);
                    setMode('login');
                    setError('');
                    setResendFeedback('');
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Voltar para o login
                </button>
              </div>
            </div>
          ) : forgotMode ? (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Recuperar senha
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Informe o e-mail da sua conta. Enviaremos um link válido por 1
                  hora para você criar uma nova senha.
                </p>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                  {error}
                </div>
              )}

              {forgotFeedback && (
                <div className="flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="leading-relaxed">{forgotFeedback}</span>
                </div>
              )}

              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@dominio.com.br"
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={forgotSubmitting}
                  className="w-full rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 py-3 text-sm font-bold text-white shadow-lg shadow-brand-500/20 transition hover:brightness-105 disabled:opacity-60 dark:from-brand-500 dark:to-brand-400 dark:text-slate-950"
                >
                  {forgotSubmitting
                    ? 'Enviando...'
                    : 'Enviar link de recuperação'}
                </button>
              </form>

              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setError('');
                  setForgotFeedback('');
                }}
                className="w-full text-center text-xs font-semibold text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-400"
              >
                Voltar para o login
              </button>
            </div>
          ) : (
            <>
              <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setUnverifiedLoginEmail(null);
                    setResendFeedback('');
                  }}
                  className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-brand-600 text-white shadow dark:bg-brand-500 dark:text-slate-950'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setUnverifiedLoginEmail(null);
                    setResendFeedback('');
                  }}
                  className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                    mode === 'register'
                      ? 'bg-brand-600 text-white shadow dark:bg-brand-500 dark:text-slate-950'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Criar Conta
                </button>
              </div>

              {error && (
                <div className="mb-4 space-y-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                  <p>{error}</p>
                  {unverifiedLoginEmail && (
                    <button
                      type="button"
                      disabled={resending}
                      onClick={() => handleResend(unverifiedLoginEmail)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`}
                      />
                      {resending
                        ? 'Reenviando...'
                        : 'Reenviar e-mail de confirmação'}
                    </button>
                  )}
                </div>
              )}

              {resendFeedback && (
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{resendFeedback}</span>
                </div>
              )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div className="rounded-xl border border-sky-200 bg-sky-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200">
                  Já participou antes? Use o <strong>mesmo e-mail</strong> na aba{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className="font-bold underline hover:text-sky-700 dark:hover:text-sky-100"
                  >
                    Entrar
                  </button>{' '}
                  para manter seu histórico e créditos na Carteira (se esqueceu a
                  senha, clique em <em>Esqueci minha senha</em>).
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Nome completo
                  </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
                  />
                </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                E-mail
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@dominio.com.br"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Senha
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setError('');
                      setForgotFeedback('');
                      setUnverifiedLoginEmail(null);
                      setResendFeedback('');
                    }}
                    className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                  >
                    Esqueci minha senha
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                <input
                  type="password"
                  required
                  minLength={mode === 'register' ? 6 : 4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
                />
              </div>
            </div>

            {requiresAdultDeclaration && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50/90 p-3 text-xs text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
                <input
                  type="checkbox"
                  required
                  checked={confirmAdult}
                  onChange={(e) => setConfirmAdult(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-rose-400 text-rose-600 focus:ring-rose-500"
                />
                <span className="leading-relaxed">
                  <strong>Declaração obrigatória (+18):</strong> Declaro
                  expressamente que possuo <strong>18 anos ou mais</strong> e
                  estou ciente de que a participação em bolões de loteria é
                  proibida para menores de 18 anos.
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={
                submitting || (requiresAdultDeclaration && !confirmAdult)
              }
              className="mt-2 w-full rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 py-3 text-sm font-bold text-white shadow-lg shadow-brand-500/20 transition hover:brightness-105 disabled:opacity-60 dark:from-brand-500 dark:to-brand-400 dark:text-slate-950"
            >
              {submitting
                ? 'Conectando...'
                : mode === 'login'
                  ? 'Entrar'
                  : 'Criar Conta'}
            </button>
          </form>

          <GoogleButton
            text={mode === 'register' ? 'signup_with' : 'signin_with'}
            onSuccess={() => navigate('/', { replace: true })}
            onError={(msg) => setError(msg)}
          />

          <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Ao continuar, você concorda com nossa{' '}
            <Link
              to="/privacidade"
              className="font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              Política de Privacidade e Termos de Uso (LGPD)
            </Link>
            .
          </p>
            </>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Desenvolvido por{' '}
          <span className="font-semibold text-brand-600 dark:text-brand-400">
            Studios Melk
          </span>
        </p>
      </div>
    </div>
  );
}
