import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Clover,
  Crown,
  Gift,
  ShieldCheck,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../contexts/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import {
  BillingInterval,
  BillingPublicPlansResponse,
  MyBillingStatusResponse,
  SubscriptionPlanItem,
} from '../types';
import { formatCurrency } from '../utils/format';

function formatPriceFromCents(cents: number) {
  return formatCurrency(cents / 100);
}

export function PlansPage({ publicStandalone = false }: { publicStandalone?: boolean }) {
  const { user } = useAuth();
  const [interval, setInterval] = useState<BillingInterval>('ANNUAL');
  const [data, setData] = useState<BillingPublicPlansResponse | null>(null);
  const [myStatus, setMyStatus] = useState<MyBillingStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [plansRes, meRes] = await Promise.all([
          api.get<BillingPublicPlansResponse>('/billing/plans'),
          user
            ? api.get<MyBillingStatusResponse>('/billing/me').catch(() => null)
            : Promise.resolve(null),
        ]);
        if (!active) return;
        setData(plansRes.data);
        if (meRes) setMyStatus(meRes.data);
      } catch (err) {
        if (!active) return;
        setError(extractErrorMessage(err, 'Não foi possível carregar os planos.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [user]);

  const plans = data?.plans ?? [];
  const participantPlan = plans.find(
    (p) => p.tier === 'PARTICIPANT' && p.interval === interval,
  );
  const organizerPlan = plans.find(
    (p) => p.tier === 'ORGANIZER' && p.interval === interval,
  );
  const participantMonthly = plans.find(
    (p) => p.tier === 'PARTICIPANT' && p.interval === 'MONTHLY',
  );
  const organizerMonthly = plans.find(
    (p) => p.tier === 'ORGANIZER' && p.interval === 'MONTHLY',
  );

  const computeAnnualSavingsPercent = (
    annualPlan?: SubscriptionPlanItem,
    monthlyPlan?: SubscriptionPlanItem,
  ) => {
    if (!annualPlan || !monthlyPlan || monthlyPlan.priceCents <= 0) return null;
    const yearlyAtMonthly = monthlyPlan.priceCents * 12;
    const pct = Math.round((1 - annualPlan.priceCents / yearlyAtMonthly) * 100);
    return pct > 0 ? pct : null;
  };

  const participantSavings =
    interval === 'ANNUAL'
      ? computeAnnualSavingsPercent(participantPlan, participantMonthly)
      : null;
  const organizerSavings =
    interval === 'ANNUAL'
      ? computeAnnualSavingsPercent(organizerPlan, organizerMonthly)
      : null;

  const isFreeMode = data ? !data.monetizationEnabled : true;
  const isAdmin = user?.role === 'ADMIN';

  if (loading && !isAdmin) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500/20 border-t-brand-500" />
      </div>
    );
  }

  if (!loading && isFreeMode && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  const content = (
    <div className="space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-brand-200 bg-gradient-to-br from-white via-brand-50/40 to-indigo-50/60 p-6 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/40 dark:shadow-none sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-brand-400/15 blur-3xl dark:bg-brand-500/10" />
        <div className="relative mx-auto max-w-2xl text-center">
          {isFreeMode ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Gift className="h-3.5 w-3.5" />
              Fase de Lançamento — Acesso 100% Gratuito
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-300 bg-indigo-50 px-3.5 py-1 text-xs font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              Planos Quase Milionários
            </span>
          )}

          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Organização, transparência e auditoria para seus bolões
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:text-base">
            {isFreeMode
              ? data?.freeModeNotice ||
                'Durante a fase inicial, todos os recursos estão liberados gratuitamente. Confira abaixo os planos previstos para o futuro.'
              : 'Escolha o plano ideal para participar de bolões ou gerenciar seus próprios bolões e séries com controle completo.'}
          </p>

          {/* Toggle Anual / Mensal */}
          <div className="mt-6 inline-flex items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-950/80">
            <button
              type="button"
              onClick={() => setInterval('ANNUAL')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all sm:text-sm ${
                interval === 'ANNUAL'
                  ? 'bg-brand-600 text-white shadow-sm dark:bg-brand-500 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <span>Anual</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                  interval === 'ANNUAL'
                    ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                }`}
              >
                Mais econômico
              </span>
            </button>
            <button
              type="button"
              onClick={() => setInterval('MONTHLY')}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-all sm:text-sm ${
                interval === 'MONTHLY'
                  ? 'bg-slate-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Mensal
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-96 animate-pulse rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Card Participante */}
          <div className="flex flex-col justify-between rounded-3xl border border-brand-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 sm:p-8">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                  <Ticket className="h-3.5 w-3.5" />
                  Participante
                </span>
                {participantSavings && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                    Economize {participantSavings}%
                  </span>
                )}
              </div>

              <h2 className="mt-4 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                {participantPlan?.name ||
                  (interval === 'ANNUAL'
                    ? 'Participante Anual'
                    : 'Participante Mensal')}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                {participantPlan?.description ||
                  'Ideal para quem quer participar de bolões avulsos e séries entre amigos com total transparência.'}
              </p>

              <div className="mt-6 flex items-baseline gap-1.5">
                <span className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {participantPlan
                    ? formatPriceFromCents(participantPlan.priceCents)
                    : interval === 'ANNUAL'
                      ? 'R$ 29,90'
                      : 'R$ 9,90'}
                </span>
                <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  /{interval === 'ANNUAL' ? 'ano' : 'mês'}
                </span>
              </div>
              {interval === 'ANNUAL' && participantPlan && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Equivalente a{' '}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {formatPriceFromCents(Math.round(participantPlan.priceCents / 12))}/mês
                  </strong>
                </p>
              )}

              <ul className="mt-6 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                {[
                  'Participação ilimitada em bolões avulsos e séries',
                  'QR Code PIX automático e envio de comprovante',
                  'Visualização de jogos, bilhetes e conferência automática',
                  'Carteira de prêmios, saldo para reinvestir e saques',
                  'Notificações por e-mail de fechamento e resultados',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8">
              {isFreeMode ? (
                user ? (
                  <Link
                    to="/"
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                  >
                    <Gift className="h-4 w-4" />
                    Liberado gratuitamente — Ver Bolões
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                  >
                    Criar conta grátis agora
                  </Link>
                )
              ) : myStatus?.hasParticipantAccess ? (
                <div className="rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-center text-xs font-bold text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300">
                  Você já possui acesso ativo de Participante
                </div>
              ) : (
                <Link
                  to={user ? '/feedback' : '/login'}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
                >
                  {user ? 'Solicitar ativação do plano' : 'Entrar para assinar'}
                </Link>
              )}
            </div>
          </div>

          {/* Card Organizador */}
          <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-indigo-400/80 bg-gradient-to-br from-white via-indigo-50/35 to-violet-50/40 p-6 shadow-md shadow-indigo-500/10 dark:border-indigo-500/60 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/40 sm:p-8">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1 text-xs font-bold text-white dark:bg-indigo-500 dark:text-slate-950">
                  <Crown className="h-3.5 w-3.5" />
                  Organizador
                </span>
                {organizerSavings && (
                  <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                    Economize {organizerSavings}%
                  </span>
                )}
              </div>

              <h2 className="mt-4 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                {organizerPlan?.name ||
                  (interval === 'ANNUAL'
                    ? 'Organizador Anual'
                    : 'Organizador Mensal')}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                {organizerPlan?.description ||
                  'Para quem organiza bolões e séries de concursos e quer gestão financeira, bilhetes e divulgação sem dor de cabeça.'}
              </p>

              <div className="mt-6 flex items-baseline gap-1.5">
                <span className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {organizerPlan
                    ? formatPriceFromCents(organizerPlan.priceCents)
                    : interval === 'ANNUAL'
                      ? 'R$ 99,90'
                      : 'R$ 19,90'}
                </span>
                <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  /{interval === 'ANNUAL' ? 'ano' : 'mês'}
                </span>
              </div>
              {interval === 'ANNUAL' && organizerPlan && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Equivalente a{' '}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {formatPriceFromCents(Math.round(organizerPlan.priceCents / 12))}/mês
                  </strong>
                </p>
              )}

              <ul className="mt-6 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                {[
                  'Inclui 100% dos benefícios do plano Participante',
                  'Permissão automática para o Painel de Organização',
                  'Criação ilimitada de bolões avulsos e Séries (Teimosinha)',
                  'Contabilidade automática, conferência de PIX e rateio de custos',
                  'Central de divulgação por e-mail e gerador de convites WhatsApp',
                  'Gestão de prêmios, reinvestimento entre concursos e auditoria completa',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8">
              {isFreeMode ? (
                user ? (
                  <Link
                    to={
                      user.role === 'ADMIN' || user.role === 'ORGANIZER'
                        ? '/organizacao'
                        : '/feedback'
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-500 dark:bg-indigo-500 dark:text-slate-950 dark:hover:bg-indigo-400"
                  >
                    <Gift className="h-4 w-4" />
                    {user.role === 'ADMIN' || user.role === 'ORGANIZER'
                      ? 'Liberado gratuitamente — Ir para Organização'
                      : 'Gratuito no lançamento — Solicitar perfil Organizador'}
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-500 dark:bg-indigo-500 dark:text-slate-950 dark:hover:bg-indigo-400"
                  >
                    Criar conta grátis agora
                  </Link>
                )
              ) : myStatus?.hasOrganizerAccess ? (
                <div className="rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-center text-xs font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                  Você já possui acesso ativo de Organizador
                </div>
              ) : (
                <Link
                  to={user ? '/feedback' : '/login'}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-500 dark:bg-indigo-500 dark:text-slate-950 dark:hover:bg-indigo-400"
                >
                  {user
                    ? 'Solicitar ativação do plano Organizador'
                    : 'Entrar para assinar'}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Nota de transparência SaaS */}
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-slate-200 bg-white/80 p-5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400 sm:flex-row sm:items-center">
        <ShieldCheck className="h-6 w-6 shrink-0 text-brand-600 dark:text-brand-400" />
        <p>
          <strong className="text-slate-900 dark:text-white">
            Transparência total:
          </strong>{' '}
          os planos referem-se exclusivamente à licença de uso da plataforma{' '}
          <strong>Quase Milionários (Studios Melk)</strong> — ferramenta de
          gestão, transparência e auditoria de bolões entre amigos. Não
          cobramos comissão sobre apostas nem sobre prêmios, e seu saldo em
          carteira ou histórico de bolões nunca fica bloqueado.
        </p>
      </div>
    </div>
  );

  if (!publicStandalone) {
    return content;
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200/85 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-md shadow-brand-500/25 dark:from-brand-400 dark:to-brand-600 dark:text-slate-950">
              <Clover className="h-5 w-5 stroke-[2.4]" />
            </div>
            <span className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              Quase{' '}
              <span className="text-brand-600 dark:text-brand-400">
                Milionários
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-2.5">
            <ThemeToggle compact />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Início
            </Link>
            <Link
              to="/login"
              className="rounded-xl bg-brand-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-brand-500 dark:bg-brand-500 dark:text-slate-950"
            >
              Entrar
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {content}
      </main>
      <footer className="border-t border-slate-200 bg-white/70 py-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
        Desenvolvido por <strong className="text-brand-600 dark:text-brand-400">Studios Melk</strong>
      </footer>
    </div>
  );
}
