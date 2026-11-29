import React, { useState } from 'react';
import {
  Check,
  Pencil,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import { FeedbackMessageItem, UserFeedbackItem } from '../types';
import { formatDateTime, getUserDisplayName } from '../utils/format';

interface FeedbackThreadProps {
  feedback: UserFeedbackItem;
  onChanged: () => Promise<void> | void;
}

export function FeedbackThread({ feedback, onChanged }: FeedbackThreadProps) {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';
  const canPost = isAdmin || feedback.status !== 'CLOSED';

  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const messages = feedback.messages || [];

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    setSending(true);
    setError('');
    try {
      await api.post(`/feedback/${feedback.id}/messages`, {
        content: newMessage.trim(),
      });
      setNewMessage('');
      await onChanged();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao enviar mensagem.'));
    } finally {
      setSending(false);
    }
  };

  const handleStartEdit = (msg: FeedbackMessageItem) => {
    setEditingId(msg.id);
    setEditContent(msg.content);
    setError('');
  };

  const handleSaveEdit = async (messageId: string) => {
    if (!editContent.trim()) return;
    setSavingEdit(true);
    setError('');
    try {
      await api.patch(`/feedback/${feedback.id}/messages/${messageId}`, {
        content: editContent.trim(),
      });
      setEditingId(null);
      setEditContent('');
      await onChanged();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao atualizar mensagem.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (messageId: string) => {
    if (!window.confirm('Tem certeza que deseja excluir esta mensagem?')) return;
    setDeletingId(messageId);
    setError('');
    try {
      await api.delete(`/feedback/${feedback.id}/messages/${messageId}`);
      if (editingId === messageId) {
        setEditingId(null);
        setEditContent('');
      }
      await onChanged();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao excluir mensagem.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mt-4 space-y-3 border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Compatibilidade com eventual resposta legada anterior ao histórico */}
      {feedback.adminReply?.trim() && messages.length === 0 && (
        <div className="rounded-xl border border-brand-200 bg-brand-50/80 p-3 dark:border-brand-500/30 dark:bg-brand-500/10">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-brand-800 dark:text-brand-300">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              {feedback.repliedBy
                ? getUserDisplayName(feedback.repliedBy)
                : 'Organizador / Admin'}
            </span>
            {feedback.repliedAt && (
              <span className="font-normal opacity-80">
                {formatDateTime(feedback.repliedAt)}
              </span>
            )}
          </div>
          <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-800 dark:text-slate-100">
            {feedback.adminReply.trim()}
          </p>
        </div>
      )}

      {/* Histórico de mensagens */}
      {messages.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Histórico da conversa ({messages.length})
          </p>
          {messages.map((msg) => {
            const isFromAdmin = msg.author?.role === 'ADMIN';
            const canManage = isAdmin || msg.authorId === currentUser?.id;
            const isEditing = editingId === msg.id;

            return (
              <div
                key={msg.id}
                className={`rounded-xl border p-3 ${
                  isFromAdmin
                    ? 'border-brand-200 bg-brand-50/75 dark:border-brand-500/30 dark:bg-brand-500/10'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/80'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`font-bold ${
                        isFromAdmin
                          ? 'text-brand-800 dark:text-brand-300'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {msg.author
                        ? getUserDisplayName(msg.author)
                        : 'Usuário'}
                    </span>
                    {isFromAdmin && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-600/15 px-1.5 py-0.5 text-[10px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">
                        <ShieldCheck className="h-2.5 w-2.5" />
                        Admin
                      </span>
                    )}
                    <span className="text-slate-400 dark:text-slate-500">
                      • {formatDateTime(msg.createdAt)}
                      {msg.editedAt ? ' (editada)' : ''}
                    </span>
                  </div>

                  {canManage && !isEditing && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(msg)}
                        title="Editar mensagem"
                        className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === msg.id}
                        onClick={() => handleDelete(msg.id)}
                        title="Excluir mensagem"
                        className="rounded-md p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <div className="mt-2 space-y-2">
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditContent('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        <X className="h-3 w-3" />
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={savingEdit || !editContent.trim()}
                        onClick={() => handleSaveEdit(msg.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-brand-500 disabled:opacity-50 dark:bg-brand-500 dark:text-slate-950"
                      >
                        <Check className="h-3 w-3" />
                        {savingEdit ? 'Salvando...' : 'Salvar'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                    {msg.content}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Enviar nova mensagem na conversa */}
      {canPost ? (
        <form onSubmit={handleSend} className="flex items-end gap-2 pt-1">
          <textarea
            rows={2}
            maxLength={2000}
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder={
              isAdmin
                ? 'Escreva uma mensagem para o participante...'
                : 'Responder ou acrescentar informação neste chamado...'
            }
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
          />
          <button
            type="submit"
            disabled={sending || !newMessage.trim()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-500 disabled:opacity-50 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
          >
            <Send className="h-3.5 w-3.5" />
            {sending ? 'Enviando...' : 'Enviar'}
          </button>
        </form>
      ) : (
        <p className="text-[11px] italic text-slate-500 dark:text-slate-400">
          Este chamado foi encerrado. Caso precise, abra um novo chamado acima.
        </p>
      )}
    </div>
  );
}
