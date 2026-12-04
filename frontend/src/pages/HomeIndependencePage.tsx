import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Clover,
  FileSearch,
  Flag,
  Lock,
  LogIn,
  QrCode,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { LotteryNewsSection } from '../components/LotteryNewsSection';
import { ThemeToggle } from '../components/ThemeToggle';
import { api } from '../services/api';
import {
  EFFECTIVE_POOL_STATUS_META,
  formatCompactCurrency,
  formatCurrency,
  formatDateTime,
} from '../utils/format';
import { PublicOverviewData } from './HomeYearEndPage';

interface HomeIndependencePageProps {
  initialOverview?: PublicOverviewData | null;
  previewMode?: boolean;
}

export function HomeIndependencePage({
  initialOverview,
  previewMode = false,
}: HomeIndependencePageProps) {
  const [overview, setOverview] = useState<PublicOverviewData | null>(
    initialOverview ?? null,
  );
  const [loading, setLoading] = useState(initialOverview === undefined);
  const [showAgeBanner, setShowAgeBanner] = useState(true);

  useEffect(() => {
    if (initialOverview !== undefined) {
      setOverview(initialOverview);
      setLoading(false);
      return;
    }
    api
      .get<PublicOverviewData>('/public/overview')
      .then(({ data }) => setOverview(data))
      .catch(() => setOverview(null))
      .finally(() => setLoading(false));
  }, [initialOverview]);

  useEffect(() => {
    if (!showAgeBanner) return;
    const timer = window.setTimeout(() => {
      setShowAgeBanner(false);
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [showAgeBanner]);

  const stats = overview?.stats;
  const featuredPools = overview?.featuredPools || [];

  return (
    <div className="flex min-h-screen flex-col bg-emerald-50/30 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      {previewMode && (
        <div className="border-b border-indigo-400/30 bg-indigo-600 px-4 py-2 text-center text-xs font-bold text-white">
          Modo Pré-visualização — Página Inicial: Independência do Brasil •{' '}
          <Link to="/admin" className="underline hover:text-amber-200">
            Voltar ao Painel Admin
          </Link>
        </div>
      )}

      {/* Faixa ostensiva +18 (auto-oculta após 10s ou ao fechar) */}
      <div
        className={`grid transition-all duration-500 ease-in-out ${
          showAgeBanner
            ? 'grid-rows-[1fr] opacity-100'
            : 'grid-rows-[0fr] opacity-0'
        }`}
        aria-hidden={!showAgeBanner}
      >
        <div className="overflow-hidden">
          <div className="relative border-b border-rose-500/30 bg-rose-600 px-10 py-2 text-center text-xs font-bold text-white dark:bg-rose-700">
            <span className="mr-2 inline-flex items-center justify-center rounded-full bg-white px-2 py-0.5 font-display text-[11px] font-extrabold text-rose-700">
              18+
            </span>
            Participação permitida exclusivamente para maiores de 18 anos.
            Proibido para menores de 18 anos.
            <button
              type="button"
              onClick={() => setShowAgeBanner(false)}
              title="Fechar aviso"
              aria-label="Fechar aviso de maioridade"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/80 transition hover:bg-white/15 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Faixa tricolor fina Verde-Amarelo-Azul */}
      <div
        aria-hidden="true"
        className="h-1.5 w-full bg-gradient-to-r from-emerald-600 via-yellow-400 to-blue-700"
      />

      {/* Cabeçalho Independência */}
      <header className="sticky top-0 z-30 border-b border-emerald-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link to="/" className="group flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 via-green-500 to-yellow-400 text-white shadow-lg shadow-emerald-600/25 transition-transform group-hover:scale-105">
              <Clover className="h-6 w-6 stroke-[2.4]" />
              <Star className="absolute -right-1.5 -top-1.5 h-4 w-4 fill-blue-700 text-blue-700 drop-shadow dark:fill-sky-400 dark:text-sky-400" />
            </div>
            <div>
              <span className="flex items-center gap-2 font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                <span>
                  Quase{' '}
                  <span className="text-emerald-600 dark:text-brand-400">
                    Milionários
                  </span>
                </span>
                <span className="hidden rounded-full bg-gradient-to-r from-emerald-600 via-yellow-400 to-blue-700 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-sm sm:inline-flex">
                  7 de Setembro
                </span>
              </span>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-blue-800 dark:text-sky-400">
                Especial Independência do Brasil
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-blue-700 px-4 py-2 text-sm font-extrabold text-white shadow-md shadow-emerald-600/25 transition hover:brightness-105"
            >
              <LogIn className="h-4 w-4" />
              <span>Entrar</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Independência */}
        <section className="relative overflow-hidden border-b border-emerald-200/80 bg-gradient-to-b from-emerald-50/90 via-yellow-50/40 to-blue-50/40 py-6 dark:border-slate-900 dark:from-slate-950 dark:via-emerald-950/25 dark:to-slate-950 sm:py-8">
          {/* Brilhos verde, amarelo e azul */}
          <div className="pointer-events-none absolute -top-24 left-1/3 h-96 w-96 -translate-x-1/2 rounded-full bg-emerald-400/20 blur-3xl dark:bg-emerald-500/15" />
          <div className="pointer-events-none absolute -top-16 right-1/4 h-72 w-72 rounded-full bg-yellow-300/25 blur-3xl dark:bg-yellow-500/10" />
          <div className="pointer-events-none absolute -bottom-24 right-1/3 h-80 w-80 rounded-full bg-blue-500/15 blur-3xl dark:bg-blue-500/15" />

          {/* Estrelinhas sutis do céu da bandeira */}
          <Star className="pointer-events-none absolute left-[10%] top-8 h-5 w-5 fill-yellow-400/70 text-yellow-500/70" />
          <Star className="pointer-events-none absolute right-[12%] top-10 h-4 w-4 fill-blue-600/50 text-blue-600/50 dark:fill-sky-400/50 dark:text-sky-400/50" />
          <Flag className="pointer-events-none absolute bottom-10 left-[8%] hidden h-7 w-7 text-emerald-600/40 md:block" />
          <Star className="pointer-events-none absolute bottom-14 right-[10%] hidden h-5 w-5 fill-emerald-500/50 text-emerald-500/50 md:block" />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-emerald-300/90 bg-white/90 px-3.5 py-1 text-[11px] font-extrabold text-emerald-900 shadow-sm dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200">
                <Flag className="h-3.5 w-3.5 text-emerald-600 dark:text-yellow-400" />
                <span>
                  {stats && stats.openPoolsCount > 0
                    ? `🇧🇷 Grito da Sorte! ${stats.openPoolsCount} ${stats.openPoolsCount === 1 ? 'bolão aberto' : 'bolões abertos'} para a sua independência financeira`
                    : '🇧🇷 Especial 7 de Setembro — Ordem, Progresso e Bolão Transparente!'}
                </span>
              </div>

              <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                Independência ou Boleto:{' '}
                <span className="bg-gradient-to-r from-emerald-600 via-amber-500 to-blue-700 bg-clip-text text-transparent dark:from-emerald-400 dark:via-yellow-300 dark:to-sky-400">
                  declare liberdade da firma!
                </span>
              </h1>

              <p className="mx-auto mt-2.5 max-w-2xl text-sm text-slate-600 dark:text-slate-300 sm:text-base">
                Às margens plácidas do seu PIX, organize bolões entre amigos
                com ordem e progresso de verdade: QR Code automático, lista
                oficial confirmada pelo organizador, bilhetes protegidos e
                auditoria completa — sem bagunça no grupo!
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-blue-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/25 transition hover:brightness-105"
                >
                  <Flag className="h-4 w-4" />
                  <span>Garantir minha Independência</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#como-funciona"
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-300/90 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span>Como funciona o bolão</span>
                </a>
              </div>
            </div>

            {/* Estatísticas Reais */}
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-emerald-200/90 bg-white/95 p-3.5 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                  <Ticket className="h-3.5 w-3.5" />
                  Bolões no Desfile
                </div>
                <p className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {loading ? '—' : (stats?.activePoolsCount ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {loading
                    ? 'Aguardando o clarim...'
                    : `${stats?.totalPoolsCount ?? 0} bolão(ões) organizados no total`}
                </p>
              </div>

              <div className="rounded-2xl border border-yellow-300/90 bg-gradient-to-br from-yellow-50/90 to-white p-3.5 shadow-sm backdrop-blur dark:border-gold-500/30 dark:from-yellow-500/10 dark:to-slate-900/80 dark:shadow-none">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-yellow-300">
                  <Trophy className="h-3.5 w-3.5" />
                  Tesouro em Disputa
                </div>
                <p
                  className="mt-1 truncate font-display text-xl font-extrabold text-amber-600 dark:text-yellow-300"
                  title={
                    loading
                      ? undefined
                      : formatCurrency(stats?.totalPrizeInPlay ?? 0)
                  }
                >
                  {loading
                    ? '—'
                    : formatCompactCurrency(stats?.totalPrizeInPlay ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Suficiente pra aposentar o despertador de vez!
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-200/90 bg-white/95 p-3.5 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-brand-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Cotas Confirmadas
                </div>
                <p className="mt-1 font-display text-xl font-extrabold text-emerald-700 dark:text-brand-300">
                  {loading ? '—' : (stats?.totalConfirmedQuotas ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Pagamentos conferidos com ordem e progresso
                </p>
              </div>

              <div className="rounded-2xl border border-blue-200/90 bg-white/95 p-3.5 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-blue-700 dark:text-sky-400">
                  <Users className="h-3.5 w-3.5" />
                  Patriotas da Sorte
                </div>
                <p className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {loading ? '—' : (stats?.totalParticipantsCount ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Amigos que já entraram no grito da liberdade
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Bolões em Andamento */}
        {featuredPools.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-7">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
                  🇧🇷 Bolões abertos para o 7 de Setembro
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                  Escolha seu bolão, faça o PIX e entre na lista oficial antes
                  que o prazo encerre!
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline dark:text-brand-400 sm:text-sm"
              >
                Ver todos os bolões
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {featuredPools.map((pool) => {
                const statusMeta =
                  EFFECTIVE_POOL_STATUS_META[pool.effectiveStatus];
                return (
                  <div
                    key={pool.id}
                    className="flex flex-col justify-between rounded-2xl border border-emerald-200/90 bg-white p-4 shadow-sm transition hover:border-emerald-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none dark:hover:border-emerald-500/40 sm:p-5"
                  >
                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-lg bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                          {pool.lotteryType} • {pool.drawReference}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        {pool.name}
                      </h3>

                      <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/70">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Prêmio estimado
                          </p>
                          <p
                            title={formatCurrency(pool.prizeAmount)}
                            className="mt-0.5 font-display text-base font-extrabold text-amber-600 dark:text-yellow-300 sm:text-lg"
                          >
                            {formatCompactCurrency(pool.prizeAmount)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Valor da cota
                          </p>
                          <p className="mt-0.5 font-display text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
                            {formatCurrency(pool.effectiveQuotaPrice)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5" />
                          Sorteio: {formatDateTime(pool.drawAt)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />
                          Ingresso até: {formatDateTime(pool.joinDeadlineAt)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5" />
                          {pool.confirmedParticipantsCount} confirmado(s) •{' '}
                          {pool.confirmedQuotas} cota(s)
                        </span>
                      </div>
                    </div>

                    <div className="mt-3.5">
                      <Link
                        to={`/login?redirect=${encodeURIComponent(`/boloes/${pool.id}`)}`}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-blue-700 px-4 py-2 text-xs font-bold text-white transition hover:brightness-105"
                      >
                        <span>Entrar neste bolão</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <LotteryNewsSection variant="independence" />

        {/* Como Funciona */}
        <section
          id="como-funciona"
          className="border-t border-emerald-200/70 bg-white/85 py-14 dark:border-slate-900 dark:bg-slate-900/30"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
                Ordem e Progresso em 4 passos simples
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Tudo organizado, auditado e transparente — do primeiro PIX até a
                conferência das dezenas sorteadas.
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  step: '01',
                  icon: Ticket,
                  title: 'Escolha o bolão',
                  desc: 'Acesse sua conta, escolha o bolão da Independência e selecione quantas cotas deseja garantir.',
                },
                {
                  step: '02',
                  icon: QrCode,
                  title: 'PIX sem burocracia',
                  desc: 'Use o QR Code ou PIX Copia e Cola automático e envie seu comprovante diretamente pelo site.',
                },
                {
                  step: '03',
                  icon: CheckCircle2,
                  title: 'Confirmação oficial',
                  desc: 'O organizador confere o pagamento em até 1h após o fechamento e seu nome entra na lista oficial.',
                },
                {
                  step: '04',
                  icon: Sparkles,
                  title: 'Jogos e conferência',
                  desc: 'Receba os jogos e bilhetes por e-mail e acompanhe a conferência automática de acertos no site.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-display text-xs font-extrabold text-blue-700 dark:text-sky-400">
                        PASSO {item.step}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Segurança, Transparência e Regras Legais */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="mb-6 text-center">
            <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
              Transparência soberana em cada bolão
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
              Segurança, auditoria completa e conformidade com a LGPD para você
              participar tranquilo.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/75">
              <ShieldCheck className="mb-3 h-7 w-7 text-emerald-600 dark:text-brand-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Acesso verificado e seguro
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Confirmação obrigatória de e-mail, login social com Google,
                domínios de confiança e aprovação manual para novos convidados.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/75">
              <FileSearch className="mb-3 h-7 w-7 text-blue-700 dark:text-sky-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Auditoria completa
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Todas as criações, edições, confirmações de pagamento e aceites
                ficam registrados em trilha de auditoria acessível ao perfil
                Auditor.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/75">
              <Lock className="mb-3 h-7 w-7 text-amber-600 dark:text-yellow-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Comprovantes protegidos
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Comprovantes PIX e bilhetes ficam protegidos por autenticação,
                visíveis apenas para quem tem permissão no bolão.
              </p>
            </div>
          </div>

          {/* Cláusula Legal — Rateio de Custos Operacionais */}
          <div
            id="regras-rateio"
            className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none sm:p-7"
          >
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Rateio de Custos Operacionais
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
              Além do valor destinado integralmente às apostas oficiais, poderá
              ser acrescida uma pequena contribuição para rateio de custos
              operacionais da plataforma e da logística do bolão. Esse valor não
              possui fins lucrativos e serve exclusivamente para cobrir despesas
              como:
            </p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
              <li>
                Hospedagem do servidor, domínio e manutenção técnica do sistema;
              </li>
              <li>
                Deslocamento até a casa lotérica para registro presencial das
                apostas;
              </li>
              <li>
                Eventuais custos de comunicação ou taxas bancárias de
                movimentação.
              </li>
            </ul>
            <p className="mt-3 text-xs font-semibold text-slate-700 dark:text-slate-200 sm:text-sm">
              O valor exato do rateio por cota será sempre informado de forma
              separada e transparente antes da confirmação da participação.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-emerald-200/80 bg-white/90 py-6 dark:border-slate-900 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-center text-xs text-slate-500 sm:flex-row sm:px-6 sm:text-left">
          <p className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span className="inline-flex items-center rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
              18+
            </span>
            <span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Quase Milionários
              </span>{' '}
              — Organização de bolões entre amigos. Proibido para menores de 18
              anos.
            </span>
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 sm:justify-end">
            <Link
              to="/privacidade"
              className="font-medium text-slate-600 hover:text-brand-600 hover:underline dark:text-slate-400 dark:hover:text-brand-400"
            >
              Privacidade e Termos (LGPD)
            </Link>
            <p>
              Desenvolvido por{' '}
              <span className="font-semibold text-brand-600 dark:text-brand-400">
                Studios Melk
              </span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
