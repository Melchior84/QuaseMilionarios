import { useEffect, useState } from 'react';
import { Clock, ExternalLink, Newspaper } from 'lucide-react';
import { api } from '../services/api';

export interface LotteryNewsItem {
  title: string;
  link: string;
  source: string;
  publishedAt: string | null;
}

type NewsThemeVariant =
  | 'classic'
  | 'year-end'
  | 'sao-joao'
  | 'independence'
  | 'easter';

function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Recente';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recente';
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 60_000) return 'Agora há pouco';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `Há ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Há ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Ontem';
  if (days < 7) return `Há ${days} dias`;
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

const VARIANT_STYLES: Record<
  NewsThemeVariant,
  {
    badge: string;
    cardHover: string;
    sourcePill: string;
    linkText: string;
  }
> = {
  classic: {
    badge:
      'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300',
    cardHover:
      'hover:border-brand-400/80 dark:hover:border-brand-500/40',
    sourcePill:
      'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
    linkText: 'text-brand-600 dark:text-brand-400',
  },
  'year-end': {
    badge:
      'border-amber-300/70 bg-amber-50 text-amber-800 dark:border-gold-500/35 dark:bg-gold-500/15 dark:text-gold-300',
    cardHover: 'hover:border-amber-400/80 dark:hover:border-gold-400/50',
    sourcePill:
      'bg-amber-100/90 text-amber-900 dark:bg-gold-500/20 dark:text-gold-300',
    linkText: 'text-amber-700 dark:text-gold-300',
  },
  'sao-joao': {
    badge:
      'border-orange-300/70 bg-orange-50 text-orange-800 dark:border-orange-500/35 dark:bg-orange-500/15 dark:text-orange-300',
    cardHover: 'hover:border-orange-400/80 dark:hover:border-orange-400/50',
    sourcePill:
      'bg-orange-100/90 text-orange-900 dark:bg-orange-500/20 dark:text-orange-300',
    linkText: 'text-orange-700 dark:text-orange-300',
  },
  independence: {
    badge:
      'border-emerald-300/70 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300',
    cardHover: 'hover:border-emerald-400/80 dark:hover:border-emerald-400/50',
    sourcePill:
      'bg-emerald-100/90 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-300',
    linkText: 'text-emerald-700 dark:text-emerald-300',
  },
  easter: {
    badge:
      'border-violet-300/70 bg-violet-50 text-violet-800 dark:border-violet-500/35 dark:bg-violet-500/15 dark:text-violet-300',
    cardHover: 'hover:border-violet-400/80 dark:hover:border-violet-400/50',
    sourcePill:
      'bg-violet-100/90 text-violet-900 dark:bg-violet-500/20 dark:text-violet-300',
    linkText: 'text-violet-700 dark:text-violet-300',
  },
};

export function LotteryNewsSection({
  variant = 'classic',
  compact = false,
}: {
  variant?: NewsThemeVariant;
  compact?: boolean;
}) {
  const [items, setItems] = useState<LotteryNewsItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get<{ items: LotteryNewsItem[] }>('/public/lottery-news')
      .then(({ data }) => {
        if (active && Array.isArray(data?.items)) {
          setItems(data.items.slice(0, 3));
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!loading && items.length === 0) {
    return null;
  }

  const styles = VARIANT_STYLES[variant];

  if (compact) {
    return (
      <section className="rounded-2xl border border-slate-200/80 bg-white/75 px-4 py-3.5 shadow-sm dark:border-slate-800/80 dark:bg-slate-900/55 dark:shadow-none">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Newspaper className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Radar de Loterias
            </h2>
          </div>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            Últimas da Mega-Sena &amp; Loterias Caixa
          </span>
        </div>

        {loading ? (
          <div className="grid gap-2.5 md:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-20 animate-pulse rounded-xl border border-slate-200/70 bg-slate-100/70 dark:border-slate-800 dark:bg-slate-800/40"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-2.5 md:grid-cols-3">
            {items.map((news, idx) => (
              <a
                key={`${news.link}-${idx}`}
                href={news.link}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between rounded-xl border border-slate-200/70 bg-slate-50/60 p-3 transition-colors hover:border-brand-300/80 hover:bg-white dark:border-slate-800/80 dark:bg-slate-950/40 dark:hover:border-brand-500/40 dark:hover:bg-slate-900/80"
              >
                <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-700 transition-colors group-hover:text-brand-700 dark:text-slate-300 dark:group-hover:text-brand-300">
                  {news.title}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-slate-400 dark:text-slate-500">
                  <span className="truncate font-medium text-slate-500 dark:text-slate-400">
                    {news.source}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1">
                    {formatRelativeTime(news.publishedAt)}
                    <ExternalLink className="h-2.5 w-2.5 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </span>
                </div>
              </a>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-8 pt-2 sm:px-6">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${styles.badge}`}
          >
            <Newspaper className="h-3 w-3" />
            Radar de Loterias
          </span>
          <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-xl">
            Últimas notícias da Mega-Sena &amp; Loterias
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Prêmios acumulados, sorteios especiais e novidades das Loterias Caixa
        </p>
      </div>

      {loading ? (
        <div className="grid gap-3 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-2xl border border-slate-200/80 bg-white/70 dark:border-slate-800 dark:bg-slate-900/60"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {items.map((news, idx) => (
            <a
              key={`${news.link}-${idx}`}
              href={news.link}
              target="_blank"
              rel="noopener noreferrer"
              className={`group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none ${styles.cardHover}`}
            >
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span
                    className={`max-w-[65%] truncate rounded-md px-2 py-0.5 text-[10px] font-bold ${styles.sourcePill}`}
                  >
                    {news.source}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <Clock className="h-3 w-3" />
                    {formatRelativeTime(news.publishedAt)}
                  </span>
                </div>

                <h3 className="line-clamp-2 font-display text-sm font-bold leading-snug text-slate-900 transition-colors group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-300">
                  {news.title}
                </h3>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800/80">
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold ${styles.linkText}`}
                >
                  Ler matéria completa
                  <ExternalLink className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
