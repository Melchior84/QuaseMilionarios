import { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileSearch,
  RefreshCw,
  Search,
} from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import { AuditAction, AuditLogEntry, AuditLogsResponse } from '../types';

const TABLE_LABELS: Record<string, string> = {
  app_users: 'Usuários',
  trusted_domains: 'Domínios de Confiança',
  lottery_game_types: 'Tipos de Jogos',
  pools: 'Bolões',
  pool_draws: 'Concursos do Bolão',
  pool_participations: 'Participações / Pagamentos',
  pool_games: 'Jogos / Dezenas',
  pool_tickets: 'Bilhetes',
  prize_credit_usages: 'Créditos de Prêmios / Acertos',
  prize_withdrawal_requests: 'Solicitações de Saque PIX',
  user_feedbacks: 'Feedbacks / Chamados',
  feedback_messages: 'Mensagens de Feedback',
  site_configs: 'Configurações do Site',
  draw_results: 'Central de Resultados',
  pool_groups: 'Grupos / Setores',
  user_groups: 'Vínculos Usuário ↔ Grupo',
  pool_allowed_groups: 'Grupos Permitidos do Bolão',
};

const ACTION_META: Record<AuditAction, { label: string; className: string }> = {
  CREATE: {
    label: 'Criação',
    className:
      'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-500/30',
  },
  UPDATE: {
    label: 'Alteração',
    className:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
  DELETE: {
    label: 'Exclusão',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
};

function formatAuditDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

function formatFieldValue(val: unknown): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'boolean') return val ? 'Sim' : 'Não';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export function AuditPage() {
  const [data, setData] = useState<AuditLogsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [tableName, setTableName] = useState('');
  const [action, setAction] = useState<'' | AuditAction>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string | number> = { page, limit: 25 };
      if (tableName) params.tableName = tableName;
      if (action) params.action = action;
      if (search.trim()) params.search = search.trim();

      const res = await api.get<AuditLogsResponse>('/audit-logs', { params });
      setData(res.data);
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao carregar registros de auditoria.'),
      );
    } finally {
      setLoading(false);
    }
  }, [page, tableName, action, search]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const allTableOptions = Array.from(
    new Set([...Object.keys(TABLE_LABELS), ...(data?.tables || [])]),
  ).sort();

  const renderDetails = (entry: AuditLogEntry) => {
    if (
      entry.action === 'UPDATE' &&
      entry.changedFields &&
      Object.keys(entry.changedFields).length > 0
    ) {
      return (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2 pr-4 font-semibold">Campo</th>
                <th className="py-2 pr-4 font-semibold">Valor Anterior</th>
                <th className="py-2 font-semibold">Novo Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {Object.entries(entry.changedFields).map(([field, diff]) => (
                <tr key={field}>
                  <td className="py-2 pr-4 font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {field}
                  </td>
                  <td className="max-w-xs break-all py-2 pr-4 text-rose-700 dark:text-rose-300">
                    {formatFieldValue(diff.anterior)}
                  </td>
                  <td className="max-w-xs break-all py-2 text-brand-700 dark:text-brand-300">
                    {formatFieldValue(diff.novo)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    const snapshot =
      entry.action === 'DELETE' ? entry.previousData : entry.newData;
    if (!snapshot || Object.keys(snapshot).length === 0) {
      return (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Nenhum detalhe adicional registrado.
        </p>
      );
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th className="py-2 pr-4 font-semibold">Campo</th>
              <th className="py-2 font-semibold">
                {entry.action === 'DELETE'
                  ? 'Valor Anterior (Removido)'
                  : 'Valor Registrado'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {Object.entries(snapshot).map(([field, val]) => (
              <tr key={field}>
                <td className="py-2 pr-4 font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {field}
                </td>
                <td
                  className={`max-w-md break-all py-2 ${
                    entry.action === 'DELETE'
                      ? 'text-rose-700 dark:text-rose-300'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {formatFieldValue(val)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-0.5 text-xs font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
            <FileSearch className="h-3.5 w-3.5" />
            <span>Acesso exclusivo de Auditor</span>
          </div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Trilha de Auditoria
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Histórico completo de todas as inserções, alterações e exclusões em
            todas as tabelas do sistema.
          </p>
        </div>

        <button
          onClick={loadLogs}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:shadow-none dark:hover:bg-slate-800 sm:self-center"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>

      {/* Filtros */}
      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none sm:grid-cols-12">
        <div className="sm:col-span-4">
          <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
            Tabela
          </label>
          <select
            value={tableName}
            onChange={(e) => {
              setTableName(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="">Todas as tabelas</option>
            {allTableOptions.map((t) => (
              <option key={t} value={t}>
                {TABLE_LABELS[t] ? `${TABLE_LABELS[t]} (${t})` : t}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3">
          <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
            Tipo de Evento
          </label>
          <select
            value={action}
            onChange={(e) => {
              setAction(e.target.value as '' | AuditAction);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="">Todos os eventos</option>
            <option value="CREATE">Criação (INSERT)</option>
            <option value="UPDATE">Alteração (UPDATE)</option>
            <option value="DELETE">Exclusão (DELETE)</option>
          </select>
        </div>

        <div className="sm:col-span-5">
          <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
            Buscar por autor, e-mail ou ID
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Ex: Melchior, ana@..., ID do registro..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
            />
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Lista de Eventos */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
        <div className="mb-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Total encontrado:{' '}
            <strong className="text-slate-900 dark:text-white">
              {data?.total ?? 0}
            </strong>{' '}
            registro(s)
          </span>
          {data && data.totalPages > 1 && (
            <span>
              Página {data.page} de {data.totalPages}
            </span>
          )}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-16 animate-pulse rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60"
              />
            ))}
          </div>
        ) : !data || data.items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Nenhum evento de auditoria encontrado com os filtros selecionados.
          </p>
        ) : (
          <div className="space-y-2.5">
            {data.items.map((entry) => {
              const meta = ACTION_META[entry.action];
              const isExpanded = expandedId === entry.id;
              const changedCount = entry.changedFields
                ? Object.keys(entry.changedFields).length
                : 0;

              return (
                <div
                  key={entry.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/70"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(isExpanded ? null : entry.id)
                    }
                    className="flex w-full flex-col justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-slate-100/80 dark:hover:bg-slate-900/80 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {TABLE_LABELS[entry.tableName] || entry.tableName}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          ({entry.tableName})
                        </span>
                        {entry.recordId && (
                          <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            ID: {entry.recordId}
                          </span>
                        )}
                        {entry.action === 'UPDATE' && changedCount > 0 && (
                          <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            • {changedCount}{' '}
                            {changedCount === 1
                              ? 'campo alterado'
                              : 'campos alterados'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Por:{' '}
                        <strong className="text-slate-800 dark:text-slate-200">
                          {entry.actorName || 'Sistema'}
                        </strong>
                        {entry.actorEmail ? ` (${entry.actorEmail})` : ''} •{' '}
                        {formatAuditDateTime(entry.createdAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400">
                      <span>{isExpanded ? 'Ocultar' : 'Ver valores'}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900/90">
                      {renderDetails(entry)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {data && data.totalPages > 1 && (
          <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Página {data.page} de {data.totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
              disabled={page >= data.totalPages}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              Próxima
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
