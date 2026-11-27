import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileImage,
  Minus,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import { PixQrCard } from '../components/PixQrCard';
import { PoolFormModal } from '../components/PoolFormModal';
import { useAuth } from '../contexts/AuthContext';
import { api, extractErrorMessage, getAssetUrl } from '../services/api';
import { PoolDetail } from '../types';
import {
  formatCurrency,
  formatDateTime,
  PAYMENT_STATUS_META,
  POOL_STATUS_META,
} from '../utils/format';

export function PoolDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [pool, setPool] = useState<PoolDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);

  // Participação
  const [quotas, setQuotas] = useState(1);
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [joining, setJoining] = useState(false);
  const [joinFeedback, setJoinFeedback] = useState('');

  // Jogos / Dezenas (Admin)
  const [gameLabel, setGameLabel] = useState('');
  const [gameNumbers, setGameNumbers] = useState('');
  const [savingGame, setSavingGame] = useState(false);

  // Bilhetes (Admin)
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketFile, setTicketFile] = useState<File | null>(null);
  const [savingTicket, setSavingTicket] = useState(false);

  const loadPool = useCallback(async () => {
    if (!id) return;
    try {
      const { data } = await api.get<PoolDetail>(`/pools/${id}`);
      setPool(data);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível carregar o bolão.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadPool();
  }, [loadPool]);

  const handleParticipate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pool) return;
    setJoining(true);
    setJoinFeedback('');
    setError('');

    try {
      const formData = new FormData();
      formData.append('quotas', String(quotas));
      if (notes.trim()) formData.append('notes', notes.trim());
      if (receiptFile) formData.append('receipt', receiptFile);

      await api.post(`/pools/${pool.id}/participations`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setQuotas(1);
      setNotes('');
      setReceiptFile(null);
      setJoinFeedback(
        'Solicitação registrada! Assim que o organizador confirmar seu pagamento PIX, seu nome aparecerá na lista oficial de participantes.',
      );
      await loadPool();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Erro ao registrar sua participação.'),
      );
    } finally {
      setJoining(false);
    }
  };

  const handlePaymentAction = async (
    participationId: string,
    action: 'confirm' | 'reject' | 'revert',
  ) => {
    try {
      await api.patch(`/participations/${participationId}/${action}`);
      await loadPool();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao atualizar pagamento.'));
    }
  };

  const handleAddGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pool) return;
    setSavingGame(true);
    try {
      await api.post(`/pools/${pool.id}/games`, {
        label: gameLabel || `Jogo ${String(pool.games.length + 1).padStart(2, '0')}`,
        numbers: gameNumbers,
      });
      setGameLabel('');
      setGameNumbers('');
      await loadPool();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao adicionar jogo.'));
    } finally {
      setSavingGame(false);
    }
  };

  const handleRemoveGame = async (gameId: string) => {
    if (!pool) return;
    try {
      await api.delete(`/pools/${pool.id}/games/${gameId}`);
      await loadPool();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao remover jogo.'));
    }
  };

  const handleUploadTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pool || !ticketFile) return;
    setSavingTicket(true);
    try {
      const formData = new FormData();
      formData.append('title', ticketTitle.trim() || ticketFile.name);
      formData.append('file', ticketFile);
      await api.post(`/pools/${pool.id}/tickets`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setTicketTitle('');
      setTicketFile(null);
      await loadPool();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao enviar bilhete.'));
    } finally {
      setSavingTicket(false);
    }
  };

  const handleRemoveTicket = async (ticketId: string) => {
    if (!pool) return;
    try {
      await api.delete(`/pools/${pool.id}/tickets/${ticketId}`);
      await loadPool();
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao remover bilhete.'));
    }
  };

  const handleDeletePool = async () => {
    if (!pool) return;
    if (!window.confirm('Tem certeza que deseja excluir este bolão?')) return;
    try {
      await api.delete(`/pools/${pool.id}`);
      navigate('/');
    } catch (err) {
      setError(extractErrorMessage(err, 'Erro ao excluir bolão.'));
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-3xl border border-slate-800 bg-slate-900/70" />
        <div className="h-72 animate-pulse rounded-3xl border border-slate-800 bg-slate-900/70" />
      </div>
    );
  }

  if (!pool) {
    return (
      <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-10 text-center">
        <p className="text-rose-300">{error || 'Bolão não encontrado.'}</p>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand-400 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar para os bolões
        </Link>
      </div>
    );
  }

  const statusMeta = POOL_STATUS_META[pool.status];
  const isAdmin = user?.role === 'ADMIN';
  const totalForSelectedQuotas = quotas * pool.quotaPrice;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar para todos os bolões</span>
        </Link>

        {isAdmin && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowEditModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar Bolão
            </button>
            <button
              onClick={handleDeletePool}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Cabeçalho do Bolão */}
      <section className="rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-brand-950/40 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-lg bg-brand-500/15 px-3 py-1 text-xs font-bold text-brand-300">
            {pool.lotteryType} • {pool.drawReference}
          </span>
          <span
            className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${statusMeta.className}`}
          >
            {statusMeta.label}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <Calendar className="h-3.5 w-3.5" />
            Sorteio em {formatDateTime(pool.drawAt)}
          </span>
        </div>

        <h1 className="mt-3 font-display text-2xl font-extrabold text-white sm:text-3xl">
          {pool.name}
        </h1>

        {pool.description && (
          <p className="mt-2 max-w-3xl text-sm text-slate-300">
            {pool.description}
          </p>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-400">
              <Trophy className="h-4 w-4 text-gold-400" />
              Prêmio Estimado
            </p>
            <p className="mt-1.5 font-display text-xl font-extrabold text-gold-300">
              {formatCurrency(pool.prizeAmount)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <p className="text-xs font-semibold uppercase text-slate-400">
              Valor da Cota
            </p>
            <p className="mt-1.5 font-display text-xl font-extrabold text-white">
              {formatCurrency(pool.quotaPrice)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-400">
              <Users className="h-4 w-4 text-brand-400" />
              Confirmados
            </p>
            <p className="mt-1.5 font-display text-xl font-extrabold text-brand-300">
              {pool.stats.confirmedParticipantsCount} amigo(s) •{' '}
              {pool.stats.confirmedQuotas} cota(s)
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <p className="text-xs font-semibold uppercase text-slate-400">
              Arrecadado (Confirmado)
            </p>
            <p className="mt-1.5 font-display text-xl font-extrabold text-white">
              {formatCurrency(pool.stats.totalRaised)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Coluna Esquerda: Lista Oficial + Jogos + Bilhetes */}
        <div className="space-y-8 lg:col-span-7">
          {/* Lista Oficial de Participantes (apenas CONFIRMED) */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Participantes Confirmados
                </h2>
                <p className="text-xs text-slate-400">
                  Apenas participantes com pagamento PIX confirmado pelo
                  organizador aparecem nesta lista.
                </p>
              </div>
              <span className="rounded-full bg-brand-500/15 px-3 py-1 text-xs font-bold text-brand-300">
                {pool.stats.confirmedQuotas} cota(s)
              </span>
            </div>

            {pool.confirmedParticipants.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 py-10 text-center text-sm text-slate-400">
                Nenhum pagamento confirmado ainda. Seja o primeiro a garantir
                sua cota!
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {pool.confirmedParticipants.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-500/15 text-xs font-bold text-brand-300">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {p.user?.name}
                        </p>
                        <p className="text-xs text-slate-400">
                          Confirmado em{' '}
                          {p.confirmedAt ? formatDateTime(p.confirmedAt) : '—'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-block rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-brand-300">
                        {p.quotas} {p.quotas === 1 ? 'cota' : 'cotas'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Jogos / Dezenas Apostadas */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-brand-400" />
                <h2 className="font-display text-lg font-bold text-white">
                  Jogos / Dezenas Apostadas
                </h2>
              </div>
              <span className="text-xs font-semibold text-slate-400">
                {pool.games.length} jogo(s)
              </span>
            </div>

            {pool.games.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 py-8 text-center text-sm text-slate-400">
                Os jogos ainda não foram cadastrados pelo organizador.
              </p>
            ) : (
              <div className="space-y-3">
                {pool.games.map((game) => {
                  const balls = game.numbers
                    .split(/[\s,;|-]+/)
                    .filter(Boolean);
                  return (
                    <div
                      key={game.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                          {game.label}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {balls.map((num, i) => (
                            <span key={`${game.id}-${i}`} className="lottery-ball">
                              {num}
                            </span>
                          ))}
                        </div>
                      </div>
                      {isAdmin && (
                        <button
                          onClick={() => handleRemoveGame(game.id)}
                          title="Remover jogo"
                          className="self-end rounded-lg p-2 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400 sm:self-center"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {isAdmin && (
              <form
                onSubmit={handleAddGame}
                className="mt-5 grid gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-4 sm:grid-cols-12"
              >
                <input
                  type="text"
                  value={gameLabel}
                  onChange={(e) => setGameLabel(e.target.value)}
                  placeholder={`Ex: Jogo ${String(pool.games.length + 1).padStart(2, '0')}`}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-brand-500 focus:outline-none sm:col-span-4"
                />
                <input
                  type="text"
                  required
                  value={gameNumbers}
                  onChange={(e) => setGameNumbers(e.target.value)}
                  placeholder="Dezenas: 04 12 23 38 45 59"
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-brand-500 focus:outline-none sm:col-span-5"
                />
                <button
                  type="submit"
                  disabled={savingGame}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-brand-400 disabled:opacity-60 sm:col-span-3"
                >
                  <Plus className="h-4 w-4" />
                  Adicionar
                </button>
              </form>
            )}
          </section>

          {/* Bilhetes Anexados */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileImage className="h-5 w-5 text-gold-400" />
                <h2 className="font-display text-lg font-bold text-white">
                  Bilhetes Registrados
                </h2>
              </div>
              <span className="text-xs font-semibold text-slate-400">
                {pool.tickets.length} anexo(s)
              </span>
            </div>

            {pool.tickets.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 py-8 text-center text-sm text-slate-400">
                Nenhum bilhete anexado ainda.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {pool.tickets.map((ticket) => {
                  const url = getAssetUrl(ticket.fileUrl);
                  const isImage = ticket.mimeType.startsWith('image/');
                  return (
                    <div
                      key={ticket.id}
                      className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/80"
                    >
                      {isImage ? (
                        <a href={url} target="_blank" rel="noreferrer">
                          <img
                            src={url}
                            alt={ticket.title}
                            className="h-40 w-full object-cover transition hover:opacity-90"
                          />
                        </a>
                      ) : (
                        <a
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex h-40 flex-col items-center justify-center gap-2 bg-slate-900 text-slate-400 hover:text-white"
                        >
                          <Receipt className="h-10 w-10 text-gold-400" />
                          <span className="text-xs font-semibold">
                            Abrir PDF do Bilhete
                          </span>
                        </a>
                      )}
                      <div className="flex items-center justify-between gap-2 p-3">
                        <a
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 truncate text-xs font-semibold text-slate-200 hover:text-brand-300"
                        >
                          <span className="truncate">{ticket.title}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                        {isAdmin && (
                          <button
                            onClick={() => handleRemoveTicket(ticket.id)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {isAdmin && (
              <form
                onSubmit={handleUploadTicket}
                className="mt-5 space-y-3 rounded-xl border border-slate-800 bg-slate-950/80 p-4"
              >
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Anexar foto ou PDF do bilhete
                </p>
                <div className="grid gap-3 sm:grid-cols-12">
                  <input
                    type="text"
                    value={ticketTitle}
                    onChange={(e) => setTicketTitle(e.target.value)}
                    placeholder="Título (ex: Bilhete Lotérica #1)"
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-brand-500 focus:outline-none sm:col-span-5"
                  />
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    required
                    onChange={(e) =>
                      setTicketFile(e.target.files?.[0] || null)
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-800 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white sm:col-span-4"
                  />
                  <button
                    type="submit"
                    disabled={savingTicket || !ticketFile}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gold-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-gold-400 disabled:opacity-60 sm:col-span-3"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {savingTicket ? 'Enviando...' : 'Anexar'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>

        {/* Coluna Direita: Participar com PIX + Minhas Participações */}
        <div className="space-y-6 lg:col-span-5">
          {pool.status === 'OPEN' ? (
            <section className="rounded-2xl border border-brand-500/25 bg-slate-900/80 p-6">
              <h2 className="font-display text-lg font-bold text-white">
                Garantir minha cota
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                1. Escolha quantas cotas deseja • 2. Pague via PIX • 3. Envie
                sua confirmação abaixo.
              </p>

              <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-4 py-3">
                <span className="text-sm font-semibold text-slate-300">
                  Quantidade de cotas
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setQuotas((q) => Math.max(1, q - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-white hover:bg-slate-800"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-6 text-center font-display text-lg font-extrabold text-white">
                    {quotas}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuotas((q) => Math.min(100, q + 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-white hover:bg-slate-800"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <PixQrCard
                  pixPayload={pool.pixPayload}
                  receiverName={pool.pixReceiverName}
                  amount={totalForSelectedQuotas}
                />
              </div>

              {joinFeedback && (
                <div className="mt-4 rounded-xl border border-brand-500/30 bg-brand-500/10 p-3.5 text-xs text-brand-200">
                  {joinFeedback}
                </div>
              )}

              <form onSubmit={handleParticipate} className="mt-5 space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">
                    Comprovante de pagamento (opcional — JPG, PNG ou PDF)
                  </label>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) =>
                      setReceiptFile(e.target.files?.[0] || null)
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-400">
                    Observação para o organizador (opcional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ex: Paguei pela conta da Maria"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-brand-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={joining}
                  className="w-full rounded-xl bg-gradient-to-r from-brand-500 to-brand-400 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-brand-500/20 transition hover:brightness-105 disabled:opacity-60"
                >
                  {joining
                    ? 'Enviando solicitação...'
                    : `Já fiz o PIX (${formatCurrency(totalForSelectedQuotas)})`}
                </button>
              </form>
            </section>
          ) : (
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-center">
              <Clock className="mx-auto mb-2 h-8 w-8 text-amber-400" />
              <p className="font-display text-base font-bold text-white">
                Participações encerradas
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Este bolão está com status "{statusMeta.label}" e não aceita
                novas cotas.
              </p>
            </section>
          )}

          {/* Minhas Solicitações neste Bolão */}
          {pool.myParticipations.length > 0 && (
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h3 className="mb-3 font-display text-sm font-bold uppercase tracking-wide text-slate-300">
                Minhas cotas neste bolão
              </h3>
              <div className="space-y-2.5">
                {pool.myParticipations.map((p) => {
                  const meta = PAYMENT_STATUS_META[p.paymentStatus];
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">
                          {p.quotas} {p.quotas === 1 ? 'cota' : 'cotas'} •{' '}
                          {formatCurrency(p.totalAmount)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Enviado em {formatDateTime(p.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Painel de Confirmação Manual de Pagamentos (Admin) */}
      {isAdmin && pool.allParticipations && (
        <section className="rounded-2xl border border-gold-500/25 bg-slate-900/80 p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-gold-400" />
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Confirmação Manual de Pagamentos (Organizador)
                </h2>
                <p className="text-xs text-slate-400">
                  Confirme o recebimento do PIX para liberar o participante na
                  lista oficial do bolão.
                </p>
              </div>
            </div>
            <span className="rounded-full bg-gold-500/15 px-3 py-1 text-xs font-bold text-gold-300">
              {pool.stats.pendingPaymentsCount || 0} pendente(s)
            </span>
          </div>

          {pool.allParticipations.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-sm text-slate-400">
              Nenhuma solicitação de participação registrada neste bolão ainda.
            </p>
          ) : (
            <div className="space-y-3">
              {pool.allParticipations.map((p) => {
                const meta = PAYMENT_STATUS_META[p.paymentStatus];
                return (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/75 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white">
                          {p.user?.name}
                        </span>
                        <span className="text-xs text-slate-400">
                          ({p.user?.email})
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">
                        <span className="font-bold text-brand-300">
                          {p.quotas} {p.quotas === 1 ? 'cota' : 'cotas'}
                        </span>{' '}
                        • Total:{' '}
                        <span className="font-bold">
                          {formatCurrency(p.totalAmount)}
                        </span>{' '}
                        • Solicitado em {formatDateTime(p.createdAt)}
                      </p>
                      {p.notes && (
                        <p className="text-xs italic text-slate-400">
                          Obs: "{p.notes}"
                        </p>
                      )}
                      {p.receiptUrl && (
                        <a
                          href={getAssetUrl(p.receiptUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:underline"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          Ver comprovante anexado
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {p.paymentStatus !== 'CONFIRMED' && (
                        <button
                          onClick={() => handlePaymentAction(p.id, 'confirm')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-brand-400"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Confirmar PIX
                        </button>
                      )}
                      {p.paymentStatus !== 'REJECTED' && (
                        <button
                          onClick={() => handlePaymentAction(p.id, 'reject')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                        >
                          <XCircle className="h-4 w-4" />
                          Recusar
                        </button>
                      )}
                      {p.paymentStatus !== 'PENDING' && (
                        <button
                          onClick={() => handlePaymentAction(p.id, 'revert')}
                          title="Voltar para pendente"
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {showEditModal && (
        <PoolFormModal
          pool={pool}
          onClose={() => setShowEditModal(false)}
          onSaved={loadPool}
        />
      )}
    </div>
  );
}
