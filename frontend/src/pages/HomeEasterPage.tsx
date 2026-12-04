import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Clover,
  Egg,
  FileSearch,
  Lock,
  LogIn,
  QrCode,
  ShieldCheck,
  Sparkles,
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

interface HomeEasterPageProps {
  initialOverview?: PublicOverviewData | null;
  previewMode?: boolean;
}

export function HomeEasterPage({
  initialOverview,
  previewMode = false,
}: HomeEasterPageProps) {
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
    <div className="flex min-h-screen flex-col bg-purple-50/35 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      {previewMode && (
        <div className="border-b border-indigo-400/30 bg-indigo-600 px-4 py-2 text-center text-xs font-bold text-white">
          Modo Pré-visualização — Página Inicial: Páscoa •{' '}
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

      {/* Cabeçalho de Páscoa */}
      <header className="sticky top-0 z-30 border-b border-purple-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link to="/" className="group flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600 via-fuchsia-500 to-amber-400 text-white shadow-lg shadow-purple-500/25 transition-transform group-hover:rotate-6 group-hover:scale-105">
              <Clover className="h-6 w-6 stroke-[2.4]" />
              <Egg className="absolute -right-1.5 -top-1.5 h-4 w-4 fill-amber-300 text-purple-700 drop-shadow" />
            </div>
            <div>
              <span className="flex items-center gap-2 font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                <span>
                  Quase{' '}
                  <span className="text-purple-600 dark:text-purple-400">
                    Milionários
                  </span>
                </span>
                <span className="hidden rounded-full bg-gradient-to-r from-purple-600 to-fuchsia-500 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white sm:inline-flex">
                  Páscoa
                </span>
              </span>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-purple-700 dark:text-fuchsia-300">
                Caça aos Prêmios entre Amigos
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-500 px-4 py-2 text-sm font-extrabold text-white shadow-md shadow-purple-500/25 transition hover:brightness-105"
            >
              <LogIn className="h-4 w-4" />
              <span>Entrar</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Páscoa */}
        <section className="relative overflow-hidden border-b border-purple-200/70 bg-gradient-to-b from-purple-50 via-fuchsia-50/40 to-amber-50/40 py-6 dark:border-slate-900 dark:from-slate-950 dark:via-purple-950/25 dark:to-slate-950 sm:py-8">
          {/* Brilhos pastel de Páscoa */}
          <div className="pointer-events-none absolute -top-24 left-1/3 h-96 w-96 -translate-x-1/2 rounded-full bg-purple-400/20 blur-3xl dark:bg-purple-500/20" />
          <div className="pointer-events-none absolute -top-12 right-1/4 h-72 w-72 rounded-full bg-pink-300/25 blur-3xl dark:bg-fuchsia-500/15" />
          <div className="pointer-events-none absolute -bottom-24 right-1/3 h-80 w-80 rounded-full bg-amber-300/20 blur-3xl dark:bg-amber-500/10" />

          {/* Ovinhos e brilhos decorativos sutis */}
          <Egg className="pointer-events-none absolute left-[10%] top-8 h-6 w-6 -rotate-12 text-purple-400/60" />
          <Sparkles className="pointer-events-none absolute right-[12%] top-10 h-6 w-6 animate-pulse text-fuchsia-400/60" />
          <Egg className="pointer-events-none absolute bottom-10 left-[8%] hidden h-7 w-7 rotate-12 text-amber-400/60 md:block" />
          <Egg className="pointer-events-none absolute bottom-14 right-[10%] hidden h-6 w-6 -rotate-6 text-emerald-500/50 md:block" />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-purple-300/90 bg-white/90 px-3.5 py-1 text-[11px] font-extrabold text-purple-900 shadow-sm dark:border-purple-500/35 dark:bg-purple-500/15 dark:text-purple-200">
                <Egg className="h-3.5 w-3.5 text-purple-600 dark:text-fuchsia-300" />
                <span>
                  {stats && stats.openPoolsCount > 0
                    ? `🐰 Especial de Páscoa! ${stats.openPoolsCount} ${stats.openPoolsCount === 1 ? 'bolão aberto' : 'bolões abertos'} com recheio milionário`
                    : '🐰 Especial de Páscoa — Mais doce que chocolate e mais transparente que vidro!'}
                </span>
              </div>

              <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                Esqueça o ovo de chocolate caro —{' '}
                <span className="bg-gradient-to-r from-purple-600 via-fuchsia-500 to-amber-500 bg-clip-text text-transparent dark:from-purple-400 dark:via-fuchsia-400 dark:to-amber-300">
                  bora caçar o ovo de ouro!
                </span>
              </h1>

              <p className="mx-auto mt-2.5 max-w-2xl text-sm text-slate-600 dark:text-slate-300 sm:text-base">
                Com o preço do ovo no mercado, investir numa cota do bolão faz
                muito mais sentido! Entre via PIX com QR Code automático, garanta
                seu nome na lista oficial e acompanhe bilhetes e acertos com
                auditoria completa.
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-500 to-amber-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-purple-500/25 transition hover:brightness-105"
                >
                  <Egg className="h-4 w-4" />
                  <span>Entrar na Caça aos Prêmios</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#como-funciona"
                  className="inline-flex items-center gap-2 rounded-xl border border-purple-300/80 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-purple-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span>Como funciona o bolão</span>
                </a>
              </div>
            </div>

            {/* Estatísticas Reais em Clima de Páscoa */}
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-purple-200/90 bg-white/95 p-3.5 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-purple-700 dark:text-purple-400">
                  <Ticket className="h-3.5 w-3.5" />
                  Bolões na Cesta
                </div>
                <p className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {loading ? '—' : (stats?.activePoolsCount ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {loading
                    ? 'Preparando o ninho...'
                    : `${stats?.totalPoolsCount ?? 0} bolão(ões) organizados no total`}
                </p>
              </div>

              <div className="rounded-2xl border border-amber-300/90 bg-gradient-to-br from-amber-50/90 to-white p-3.5 shadow-sm backdrop-blur dark:border-gold-500/30 dark:from-purple-500/10 dark:to-slate-900/80 dark:shadow-none">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                  <Trophy className="h-3.5 w-3.5" />
                  Recheio em Disputa
                </div>
                <p
                  className="mt-1 truncate font-display text-xl font-extrabold text-purple-700 dark:text-amber-300"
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
                  Dá pra comprar uma fábrica inteira de chocolate!
                </p>
              </div>

              <div className="rounded-2xl border border-purple-200/90 bg-white/95 p-3.5 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-brand-700 dark:text-brand-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Cotas no Ninho
                </div>
                <p className="mt-1 font-display text-xl font-extrabold text-brand-700 dark:text-brand-300">
                  {loading ? '—' : (stats?.totalConfirmedQuotas ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Pagamentos conferidos e confirmados
                </p>
              </div>

              <div className="rounded-2xl border border-purple-200/90 bg-white/95 p-3.5 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-fuchsia-700 dark:text-fuchsia-400">
                  <Users className="h-3.5 w-3.5" />
                  Caçadores de Prêmio
                </div>
                <p className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {loading ? '—' : (stats?.totalParticipantsCount ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Amigos que já garantiram vaga na cesta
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
                  🍫 Bolões abertos nesta Páscoa
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                  Garanta sua cota antes que o coelho passe direto!
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-600 hover:underline dark:text-purple-400 sm:text-sm"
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
                    className="flex flex-col justify-between rounded-2xl border border-purple-200/90 bg-white p-4 shadow-sm transition hover:border-purple-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none dark:hover:border-purple-500/40 sm:p-5"
                  >
                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-lg bg-purple-50 px-2.5 py-0.5 text-xs font-bold text-purple-800 dark:bg-purple-500/15 dark:text-purple-300">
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

                      <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-purple-100 bg-purple-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/70">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Prêmio estimado
                          </p>
                          <p
                            title={formatCurrency(pool.prizeAmount)}
                            className="mt-0.5 font-display text-base font-extrabold text-amber-600 dark:text-amber-300 sm:text-lg"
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
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-500 px-4 py-2 text-xs font-bold text-white transition hover:brightness-105"
                      >
                        <span>Garantir minha cota na cesta</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <LotteryNewsSection variant="easter" />

        {/* Como Funciona */}
        <section
          id="como-funciona"
          className="border-t border-purple-200/70 bg-white/85 py-14 dark:border-slate-900 dark:bg-slate-900/30"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
                Como funciona (sem pegadinha do coelho)
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Leve no humor, mas com organização e transparência total do PIX
                ao resultado do sorteio.
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  step: '01',
                  icon: Ticket,
                  title: 'Escolha o bolão',
                  desc: 'Acesse sua conta, escolha o bolão de Páscoa e defina quantas cotas deseja colocar na cesta.',
                },
                {
                  step: '02',
                  icon: QrCode,
                  title: 'PIX rapidinho',
                  desc: 'Escaneie o QR Code ou use o PIX Copia e Cola automático e anexe o comprovante na hora.',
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
                  title: 'Bilhetes e sorteio',
                  desc: 'Os jogos e bilhetes chegam por e-mail e no site com conferência automática de acertos.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-purple-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-display text-xs font-extrabold text-fuchsia-600 dark:text-fuchsia-400">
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
              Doce na brincadeira, sério na transparência
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
              Segurança, auditoria completa e conformidade com a LGPD em todas
              as etapas.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/75">
              <ShieldCheck className="mb-3 h-7 w-7 text-brand-600 dark:text-brand-400" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Acesso verificado e seguro
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Confirmação obrigatória de e-mail, login social com Google,
                domínios de confiança e aprovação manual para novos convidados.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/75">
              <FileSearch className="mb-3 h-7 w-7 text-purple-600 dark:text-purple-400" />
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
              <Lock className="mb-3 h-7 w-7 text-amber-600 dark:text-amber-400" />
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

      <footer className="border-t border-purple-200/80 bg-white/90 py-6 dark:border-slate-900 dark:bg-slate-950/90">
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
