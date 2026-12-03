import React, { useCallback, useEffect, useState } from 'react';
import {
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Lightbulb,
  MessageSquarePlus,
  MessageSquareText,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FeedbackThread } from '../components/FeedbackThread';
import { useAuth } from '../contexts/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import {
  FeedbackCategory,
  FeedbackStatus,
  UserFeedbackItem,
} from '../types';
import { formatDateTime } from '../utils/format';

export const FEEDBACK_CATEGORY_META: Record<
  FeedbackCategory,
  { label: string; className: string }
> = {
  FEEDBACK: {
    label: 'Feedback',
    className:
      'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300',
  },
  BUG: {
    label: 'Bug / Erro',
    className:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
  },
  IMPROVEMENT: {
    label: 'Melhoria',
    className:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-gold-500/30 dark:bg-gold-500/15 dark:text-gold-300',
  },
  REQUEST: {
    label: 'Solicitação',
    className:
      'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
  },
  OTHER: {
    label: 'Outro',
    className:
      'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
};

export const FEEDBACK_STATUS_META: Record<
  FeedbackStatus,
  { label: string; className: string }
> = {
  OPEN: {
    label: 'Aberto',
    className:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-gold-500/30 dark:bg-gold-500/15 dark:text-gold-300',
  },
  IN_REVIEW: {
    label: 'Em análise',
    className:
      'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
  },
  RESOLVED: {
    label: 'Resolvido',
    className:
      'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300',
  },
  CLOSED: {
    label: 'Encerrado',
    className:
      'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
  },
};

const CATEGORY_OPTIONS: Array<{
  value: FeedbackCategory;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: 'FEEDBACK',
    label: 'Feedback',
    desc: 'Opinião ou elogio',
    icon: MessageSquareText,
  },
  {
    value: 'BUG',
    label: 'Bug / Erro',
    desc: 'Algo não funcionou',
    icon: Bug,
  },
  {
    value: 'IMPROVEMENT',
    label: 'Melhoria',
    desc: 'Ideia para evoluir',
    icon: Lightbulb,
  },
  {
    value: 'REQUEST',
    label: 'Solicitação',
    desc: 'Pedido ao organizador',
    icon: Sparkles,
  },
  {
    value: 'OTHER',
    label: 'Outro',
    desc: 'Assunto diverso',
    icon: HelpCircle,
  },
];

export function FeedbackPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<UserFeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewForm, setShowNewForm] = useState(false);
  const [category, setCategory] = useState<FeedbackCategory>('FEEDBACK');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleExpanded = (id: string, currentlyExpanded: boolean) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !currentlyExpanded }));
  };

  const loadMine = useCallback(async () => {
    try {
      const { data } = await api.get<UserFeedbackItem[]>('/feedback/my');
      setItems(data);
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Não foi possível carregar seus chamados.'),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await api.post('/feedback', {
        category,
        subject,
        message,
      });
      setSubject('');
      setMessage('');
      setCategory('FEEDBACK');
      setShowNewForm(false);
      setSuccess(
        'Chamado aberto com sucesso! Você pode acompanhar e trocar mensagens com o organizador/admin logo abaixo.',
      );
      await loadMine();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao enviar sua mensagem. Tente novamente.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Deseja cancelar e remover este chamado?')) return;
    setError('');
    try {
      await api.delete(`/feedback/${id}`);
      await loadMine();
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível remover o chamado.'));
    }
  };

  const openCount = items.filter(
    (item) => item.status === 'OPEN' || item.status === 'IN_REVIEW',
  ).length;
  const isAtOpenLimit = user?.role !== 'ADMIN' && openCount >= 2;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <h1 className="flex items-center gap-2.5 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          <MessageSquarePlus className="h-6 w-6 text-brand-600 dark:text-brand-400" />
          Feedback &amp; Solicitações
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Envie sugestões de melhoria, reporte bugs ou faça solicitações e
          converse diretamente com o organizador e administradores.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs font-semibold text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Abertura de nova mensagem (recolhido por padrão) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
        {isAtOpenLimit ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs leading-relaxed text-amber-900 dark:border-gold-500/30 dark:bg-gold-500/10 dark:text-amber-200">
            Você já possui <strong>{openCount} chamados em aberto</strong>{' '}
            (limite máximo simultâneo). Aguarde a resposta do administrador ou
            continue a conversa dentro de um chamado já aberto abaixo.
          </div>
        ) : (
        <button
          type="button"
          onClick={() => setShowNewForm((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
              <MessageSquarePlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Abrir nova mensagem / chamado
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {showNewForm
                  ? 'Clique para recolher o formulário'
                  : 'Clique aqui para escolher o assunto e enviar uma nova mensagem ao organizador/admin'}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-xl border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300">
            {showNewForm ? (
              <>
                Recolher
                <ChevronUp className="h-4 w-4" />
              </>
            ) : (
              <>
                Nova Mensagem
                <ChevronDown className="h-4 w-4" />
              </>
            )}
          </span>
        </button>
        )}

        {showNewForm && !isAtOpenLimit && (
          <form
            onSubmit={handleSubmit}
            className="mt-5 space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800"
          >
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Tipo do envio
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {CATEGORY_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = category === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setCategory(opt.value)}
                      className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                          : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="mb-1.5 h-4 w-4" />
                      <span className="text-xs font-bold">{opt.label}</span>
                      <span className="text-[10px] opacity-80">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Assunto *
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={140}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ex.: Sugestão de bolão da Quina / Erro ao enviar comprovante"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Descrição detalhada *
              </label>
              <textarea
                rows={4}
                required
                minLength={5}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Conte com detalhes o que aconteceu ou o que você gostaria de sugerir/solicitar..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-brand-600/20 transition hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? 'Enviando...' : 'Abrir Chamado'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Meus chamados */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none sm:p-8">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Meus Chamados ({items.length})
          </h2>
        </div>

        {loading ? (
          <div className="h-24 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800/60" />
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
            Você ainda não abriu nenhum chamado. Clique em{' '}
            <strong>Nova Mensagem</strong> acima para começar.
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => {
              const catMeta = FEEDBACK_CATEGORY_META[item.category];
              const statusMeta = FEEDBACK_STATUS_META[item.status];
              const messagesCount = item.messages?.length ?? 0;
              const isExpanded =
                expandedIds[item.id] !== undefined
                  ? expandedIds[item.id]
                  : item.status === 'OPEN';
              const canDelete =
                item.status === 'OPEN' &&
                !item.adminReply?.trim() &&
                messagesCount === 0;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/70"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleExpanded(item.id, isExpanded)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${catMeta.className}`}
                        >
                          {catMeta.label}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatDateTime(item.createdAt)}
                        </span>
                        {messagesCount > 0 && (
                          <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {messagesCount}{' '}
                            {messagesCount === 1 ? 'mensagem' : 'mensagens'}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                        {item.subject}
                      </h3>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          title="Remover chamado"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleExpanded(item.id, isExpanded)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {isExpanded ? (
                          <>
                            Recolher
                            <ChevronUp className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          <>
                            Expandir
                            <ChevronDown className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <>
                      <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.message}
                      </p>

                      <FeedbackThread feedback={item} onChanged={loadMine} />
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
