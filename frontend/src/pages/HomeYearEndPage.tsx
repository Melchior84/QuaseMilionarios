import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clover,
  FileSearch,
  Lock,
  LogIn,
  PartyPopper,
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
import {
  PublicFeaturedPool,
  PublicPoolCard,
} from '../components/PublicPoolCard';
import { ThemeToggle } from '../components/ThemeToggle';
import { api } from '../services/api';
import { formatCompactCurrency, formatCurrency } from '../utils/format';

export interface PublicOverviewData {
  homePageVariant?:
    | 'CLASSIC'
    | 'YEAR_END'
    | 'SAO_JOAO'
    | 'INDEPENDENCE'
    | 'EASTER';
  stats: {
    activePoolsCount: number;
    openPoolsCount: number;
    totalPoolsCount: number;
    totalConfirmedQuotas: number;
    totalParticipantsCount: number;
    totalPrizeInPlay: number;
  };
  featuredPools: PublicFeaturedPool[];
}

interface HomeYearEndPageProps {
  initialOverview?: PublicOverviewData | null;
  previewMode?: boolean;
}

export function HomeYearEndPage({
  initialOverview,
  previewMode = false,
}: HomeYearEndPageProps) {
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
    <div className="flex min-h-screen flex-col bg-amber-50/30 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      {previewMode && (
        <div className="border-b border-indigo-400/30 bg-indigo-600 px-4 py-2 text-center text-xs font-bold text-white">
          Modo Pré-visualização — Página Inicial: Festas de Final de Ano •{' '}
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

      {/* Cabeçalho Festivo */}
      <header className="sticky top-0 z-30 border-b border-amber-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link to="/" className="group flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-gold-500 to-brand-600 text-slate-950 shadow-lg shadow-amber-500/25 transition-transform group-hover:rotate-6 group-hover:scale-105">
              <Clover className="h-6 w-6 stroke-[2.4]" />
              <Sparkles className="absolute -right-1.5 -top-1.5 h-4 w-4 text-amber-500 drop-shadow" />
            </div>
            <div>
              <span className="flex items-center gap-2 font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                <span>
                  Quase{' '}
                  <span className="text-brand-600 dark:text-brand-400">
                    Milionários
                  </span>
                </span>
                <span className="hidden rounded-full bg-gradient-to-r from-amber-400 to-amber-500 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950 sm:inline-flex">
                  Fim de Ano
                </span>
              </span>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-amber-700 dark:text-gold-400">
                Edição Especial da Virada
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-gold-500 to-brand-600 px-4 py-2 text-sm font-extrabold text-slate-950 shadow-md shadow-amber-500/25 transition hover:brightness-105"
            >
              <LogIn className="h-4 w-4" />
              <span>Entrar</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Festivo */}
        <section className="relative overflow-hidden border-b border-amber-200/70 bg-gradient-to-b from-amber-50 via-white to-brand-50/40 py-6 dark:border-slate-900 dark:from-slate-950 dark:via-amber-950/20 dark:to-slate-950 sm:py-8">
          {/* Brilhos festivos de fundo */}
          <div className="pointer-events-none absolute -top-24 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-amber-400/25 blur-3xl dark:bg-gold-500/20" />
          <div className="pointer-events-none absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-brand-400/20 blur-3xl dark:bg-brand-500/15" />
          <div className="pointer-events-none absolute right-1/4 top-1/3 h-64 w-64 rounded-full bg-rose-400/15 blur-3xl dark:bg-rose-500/10" />

          {/* Estrelinhas decorativas sutis */}
          <Star className="pointer-events-none absolute left-[10%] top-8 h-5 w-5 animate-pulse text-amber-400/70" />
          <Sparkles className="pointer-events-none absolute right-[12%] top-10 h-6 w-6 animate-pulse text-brand-500/60" />
          <PartyPopper className="pointer-events-none absolute bottom-10 left-[8%] hidden h-7 w-7 text-amber-500/50 md:block" />
          <Star className="pointer-events-none absolute bottom-14 right-[10%] hidden h-5 w-5 text-amber-400/60 md:block" />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-amber-300/90 bg-amber-100/80 px-3.5 py-1 text-[11px] font-extrabold text-amber-900 shadow-sm dark:border-gold-500/35 dark:bg-gold-500/15 dark:text-gold-300">
                <PartyPopper className="h-3.5 w-3.5" />
                <span>
                  {stats && stats.openPoolsCount > 0
                    ? `🎉 Clima de Virada! ${stats.openPoolsCount} ${stats.openPoolsCount === 1 ? 'bolão aberto' : 'bolões abertos'} pra mudar de CEP`
                    : '🎉 Edição Festas de Final de Ano — Brinde, sorte e transparência!'}
                </span>
              </div>

              <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                Chega de prometer academia na virada —{' '}
                <span className="bg-gradient-to-r from-amber-600 via-amber-500 to-brand-600 bg-clip-text text-transparent dark:from-gold-300 dark:via-gold-400 dark:to-brand-400">
                  bora prometer pedir demissão!
                </span>
              </h1>

              <p className="mx-auto mt-2.5 max-w-2xl text-sm text-slate-600 dark:text-slate-300 sm:text-base">
                Esqueça aquela planilha perdida no grupo da família e os prints
                de PIX no meio das fotos da ceia. Aqui você garante sua cota com
                QR Code automático, lista oficial carimbada e auditoria completa
                — porque festa é bom, mas transparência é melhor ainda!
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-gold-500 to-brand-600 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-105"
                >
                  <PartyPopper className="h-4 w-4" />
                  <span>Entrar na Festa ou Criar Conta</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#como-funciona"
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-300/80 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span>Como funciona a brincadeira</span>
                </a>
              </div>
            </div>

            {/* Estatísticas Reais com Humor */}
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-amber-200/90 bg-white/95 p-3.5 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-brand-700 dark:text-brand-400">
                  <Ticket className="h-3.5 w-3.5" />
                  Bolões na Pista
                </div>
                <p className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {loading ? '—' : (stats?.activePoolsCount ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {loading
                    ? 'Contando os bolões...'
                    : `${stats?.totalPoolsCount ?? 0} bolão(ões) organizados no total`}
                </p>
              </div>

              <div className="rounded-2xl border border-amber-300/90 bg-gradient-to-br from-amber-50/90 to-white p-3.5 shadow-sm backdrop-blur dark:border-gold-500/30 dark:from-gold-500/10 dark:to-slate-900/80 dark:shadow-none">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-gold-300">
                  <Trophy className="h-3.5 w-3.5" />
                  Prêmios em Disputa
                </div>
                <p
                  className="mt-1 truncate font-display text-xl font-extrabold text-amber-600 dark:text-gold-300"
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
                  Dá pra pagar os boletos e sobrar troco pro espumante!
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200/90 bg-white/95 p-3.5 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-brand-700 dark:text-brand-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Cotas Carimbadas
                </div>
                <p className="mt-1 font-display text-xl font-extrabold text-brand-700 dark:text-brand-300">
                  {loading ? '—' : (stats?.totalConfirmedQuotas ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  PIX conferido na unha pelo organizador
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200/90 bg-white/95 p-3.5 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-400">
                  <Users className="h-3.5 w-3.5" />
                  Futuros Ex-Trabalhadores
                </div>
                <p className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {loading ? '—' : (stats?.totalParticipantsCount ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Amigos que já garantiram vaga no brinde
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
                  🥂 Bolões abertos pra virada
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                  Não deixa pra última hora, senão depois vai dizer &quot;eu ia
                  entrar mas esqueci na hora da ceia!&quot;
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:underline dark:text-brand-400 sm:text-sm"
              >
                Ver todos os bolões
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {featuredPools.map((pool) => (
                <PublicPoolCard
                  key={pool.id}
                  pool={pool}
                  theme="year-end"
                  singleCtaLabel="Garantir minha cota na festa"
                />
              ))}
            </div>
          </section>
        )}

        <LotteryNewsSection variant="year-end" />

        {/* Como Funciona (versão divertida, fiel ao fluxo real) */}
        <section
          id="como-funciona"
          className="border-t border-amber-200/70 bg-white/80 py-14 dark:border-slate-900 dark:bg-slate-900/30"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
                Como funciona (mais fácil que abrir o espumante)
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Brincadeira entre amigos, mas com organização séria do primeiro
                PIX até a conferência do sorteio.
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  step: '01',
                  icon: Ticket,
                  title: 'Escolha o bolão',
                  desc: 'Entre na sua conta, escolha o bolão da virada e decida quantas cotas da sorte você quer garantir.',
                },
                {
                  step: '02',
                  icon: QrCode,
                  title: 'Mande o PIX sem drama',
                  desc: 'Escaneie o QR Code ou use o PIX Copia e Cola automático e suba o comprovante rapidinho.',
                },
                {
                  step: '03',
                  icon: CheckCircle2,
                  title: 'Nome na lista oficial',
                  desc: 'O organizador confere seu PIX em até 1h após o fechamento e seu nome entra na lista oficial.',
                },
                {
                  step: '04',
                  icon: Trophy,
                  title: 'Brinde e conferência',
                  desc: 'Os jogos e bilhetes chegam por e-mail e no site — aí é só cruzar os dedos e conferir os acertos!',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-amber-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-gold-500/15 dark:text-gold-300">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-display text-xs font-extrabold text-amber-500 dark:text-gold-400">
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
              Festa sim, bagunça não!
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
              Por trás do bom humor, tudo funciona com segurança, auditoria e
              respeito à LGPD.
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
              <FileSearch className="mb-3 h-7 w-7 text-indigo-600 dark:text-indigo-400" />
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
              <Lock className="mb-3 h-7 w-7 text-amber-600 dark:text-gold-400" />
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

      <footer className="border-t border-amber-200/80 bg-white/90 py-6 dark:border-slate-900 dark:bg-slate-950/90">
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
