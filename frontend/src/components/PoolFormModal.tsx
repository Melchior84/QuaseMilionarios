import React, { useState } from 'react';
import { X } from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import { PoolStatus, PoolSummary } from '../types';
import { LOTTERY_OPTIONS, toDatetimeLocalValue } from '../utils/format';
import { PixQrCard } from './PixQrCard';

interface PoolFormModalProps {
  pool?: PoolSummary | null;
  onClose: () => void;
  onSaved: () => void;
}

export function PoolFormModal({ pool, onClose, onSaved }: PoolFormModalProps) {
  const [name, setName] = useState(pool?.name || '');
  const [lotteryType, setLotteryType] = useState(
    pool?.lotteryType || LOTTERY_OPTIONS[0],
  );
  const [drawReference, setDrawReference] = useState(pool?.drawReference || '');
  const [drawAt, setDrawAt] = useState(
    pool?.drawAt ? toDatetimeLocalValue(pool.drawAt) : '',
  );
  const [prizeAmount, setPrizeAmount] = useState(
    pool ? String(pool.prizeAmount) : '',
  );
  const [quotaPrice, setQuotaPrice] = useState(
    pool ? String(pool.quotaPrice) : '',
  );
  const [pixPayload, setPixPayload] = useState(pool?.pixPayload || '');
  const [pixReceiverName, setPixReceiverName] = useState(
    pool?.pixReceiverName || '',
  );
  const [description, setDescription] = useState(pool?.description || '');
  const [status, setStatus] = useState<PoolStatus>(pool?.status || 'OPEN');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        name,
        lotteryType,
        drawReference,
        drawAt: new Date(drawAt).toISOString(),
        prizeAmount: Number(prizeAmount),
        quotaPrice: Number(quotaPrice),
        pixPayload,
        pixReceiverName: pixReceiverName || undefined,
        description: description || undefined,
        ...(pool ? { status } : {}),
      };

      if (pool) {
        await api.patch(`/pools/${pool.id}`, payload);
      } else {
        await api.post('/pools', payload);
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível salvar o bolão.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-900/95 px-6 py-4 backdrop-blur">
          <h2 className="font-display text-lg font-bold text-white">
            {pool ? 'Editar Bolão' : 'Abrir Novo Bolão'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Nome do Bolão *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Mega da Virada da Firma 2026"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Loteria / Modalidade *
              </label>
              <select
                value={lotteryType}
                onChange={(e) => setLotteryType(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-brand-500 focus:outline-none"
              >
                {LOTTERY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Referente ao Sorteio *
              </label>
              <input
                type="text"
                required
                value={drawReference}
                onChange={(e) => setDrawReference(e.target.value)}
                placeholder="Ex: Concurso 2810"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Data e Hora do Sorteio *
              </label>
              <input
                type="datetime-local"
                required
                value={drawAt}
                onChange={(e) => setDrawAt(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-brand-500 focus:outline-none"
              />
            </div>

            {pool && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Status do Bolão
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PoolStatus)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-brand-500 focus:outline-none"
                >
                  <option value="OPEN">Aberto</option>
                  <option value="CLOSED">Fechado para apostas</option>
                  <option value="FINISHED">Sorteado / Finalizado</option>
                  <option value="CANCELLED">Cancelado</option>
                </select>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Valor do Prêmio (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={prizeAmount}
                onChange={(e) => setPrizeAmount(e.target.value)}
                placeholder="Ex: 600000000"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Valor da Cota (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={quotaPrice}
                onChange={(e) => setQuotaPrice(e.target.value)}
                placeholder="Ex: 25.00"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Código PIX Copia e Cola * (QR Code gerado automaticamente)
              </label>
              <textarea
                rows={3}
                required
                value={pixPayload}
                onChange={(e) => setPixPayload(e.target.value)}
                placeholder="Cole aqui o código PIX Copia e Cola gerado pelo seu banco..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Nome do Favorecido PIX (opcional)
              </label>
              <input
                type="text"
                value={pixReceiverName}
                onChange={(e) => setPixReceiverName(e.target.value)}
                placeholder="Ex: João da Silva (Organizador)"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Observações / Regras (opcional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Pagamentos confirmados até 17h do dia do sorteio."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>

          {pixPayload.trim() && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Prévia do QR Code PIX
              </p>
              <PixQrCard
                pixPayload={pixPayload}
                receiverName={pixReceiverName}
                amount={quotaPrice ? Number(quotaPrice) : undefined}
                compact
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-brand-400 disabled:opacity-60"
            >
              {submitting
                ? 'Salvando...'
                : pool
                  ? 'Salvar Alterações'
                  : 'Criar Bolão'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
