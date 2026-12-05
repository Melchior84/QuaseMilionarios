import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import {
  LotteryGameType,
  PoolGroupItem,
  PoolStatus,
  PoolSummary,
} from '../types';
import {
  formatCurrency,
  LOTTERY_OPTIONS,
  toDatetimeLocalValue,
} from '../utils/format';
import { PixQrCard } from './PixQrCard';
import { CostSharingTooltip } from './CostSharingTooltip';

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
  const [isMultiDraw, setIsMultiDraw] = useState(
    Boolean((pool?.plannedDrawsCount ?? 1) > 1),
  );
  const [plannedDrawsCount, setPlannedDrawsCount] = useState(
    pool?.plannedDrawsCount && pool.plannedDrawsCount > 1
      ? String(pool.plannedDrawsCount)
      : '5',
  );
  const [joinDeadlineAt, setJoinDeadlineAt] = useState(
    pool?.joinDeadlineAt ? toDatetimeLocalValue(pool.joinDeadlineAt) : '',
  );
  const [allowMultipleQuotas, setAllowMultipleQuotas] = useState(
    pool ? pool.allowMultipleQuotas : true,
  );
  const [prizeAmount, setPrizeAmount] = useState(
    pool ? String(pool.prizeAmount) : '',
  );
  const [quotaPrice, setQuotaPrice] = useState(
    pool ? String(pool.quotaPrice) : '',
  );
  const [hasServiceFee, setHasServiceFee] = useState(
    pool ? Boolean(pool.hasServiceFee) : false,
  );
  const [serviceFee, setServiceFee] = useState(
    pool?.hasServiceFee && pool.serviceFee ? String(pool.serviceFee) : '',
  );
  const [showServiceFeeToParticipants, setShowServiceFeeToParticipants] =
    useState(pool ? Boolean(pool.showServiceFeeToParticipants) : false);
  const [pixPayload, setPixPayload] = useState(pool?.pixPayload || '');
  const [pixReceiverName, setPixReceiverName] = useState(
    pool?.pixReceiverName || '',
  );
  const [description, setDescription] = useState(pool?.description || '');
  const initialGroupIds =
    pool?.groups && pool.groups.length > 0
      ? pool.groups.map((g) => g.id)
      : pool?.groupId
        ? [pool.groupId]
        : [];
  const [allGroups, setAllGroups] = useState(initialGroupIds.length === 0);
  const [selectedGroupIds, setSelectedGroupIds] =
    useState<string[]>(initialGroupIds);
  const [status, setStatus] = useState<PoolStatus>(pool?.status || 'OPEN');
  const [lotteryTypes, setLotteryTypes] = useState<LotteryGameType[]>([]);
  const [groups, setGroups] = useState<PoolGroupItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api
        .get<LotteryGameType[]>('/lottery-types')
        .then(({ data }) => {
          setLotteryTypes(data);
          if (!pool && data.length > 0) {
            setLotteryType(data[0].name);
          }
        })
        .catch(() => undefined),
      api
        .get<PoolGroupItem[]>('/groups')
        .then(({ data }) => setGroups(data))
        .catch(() => undefined),
    ]);
  }, [pool]);

  const availableOptions =
    lotteryTypes.length > 0
      ? Array.from(
          new Set([
            ...lotteryTypes.map((t) => t.name),
            ...(pool?.lotteryType ? [pool.lotteryType] : []),
          ]),
        )
      : LOTTERY_OPTIONS;
  const selectedTypeMeta = lotteryTypes.find((t) => t.name === lotteryType);

  const inputClass =
    'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500';
  const labelClass =
    'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!allGroups && selectedGroupIds.length === 0) {
      setError(
        'Selecione pelo menos um grupo de participantes ou marque "Todos os grupos".',
      );
      return;
    }
    setSubmitting(true);

    try {
      const parsedDrawsCount = isMultiDraw
        ? Math.max(2, Math.min(50, Math.round(Number(plannedDrawsCount) || 2)))
        : 1;

      const payload = {
        name,
        lotteryType,
        drawReference,
        drawAt: new Date(drawAt).toISOString(),
        joinDeadlineAt: new Date(joinDeadlineAt).toISOString(),
        ...(!pool ? { plannedDrawsCount: parsedDrawsCount } : {}),
        allowMultipleQuotas,
        prizeAmount: isMultiDraw ? 0 : Number(prizeAmount || 0),
        quotaPrice: Number(quotaPrice),
        hasServiceFee,
        serviceFee: hasServiceFee ? Number(serviceFee) : 0,
        showServiceFeeToParticipants: hasServiceFee
          ? showServiceFeeToParticipants
          : false,
        pixPayload,
        pixReceiverName: pixReceiverName || undefined,
        description: description || undefined,
        groupIds: allGroups ? [] : selectedGroupIds,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm dark:bg-black/75">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-6 py-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {pool ? 'Editar Bolão' : 'Abrir Novo Bolão'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {!pool && (
              <div className="sm:col-span-2">
                <label className={labelClass}>Tipo de Arrecadação *</label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsMultiDraw(false)}
                    className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                      !isMultiDraw
                        ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                        : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-900'
                    }`}
                  >
                    <span className="block text-xs font-bold">
                      Bolão Avulso (1 concurso)
                    </span>
                    <span className="block text-[11px] opacity-80">
                      Sorteio único com prêmio estimado definido
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMultiDraw(true)}
                    className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                      isMultiDraw
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200'
                        : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-900'
                    }`}
                  >
                    <span className="block text-xs font-bold">
                      Série de Bolões (Pool / Teimosinha)
                    </span>
                    <span className="block text-[11px] opacity-80">
                      1 caixa único para jogar vários concursos
                    </span>
                  </button>
                </div>

                {isMultiDraw && (
                  <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 dark:border-indigo-500/30 dark:bg-indigo-500/10">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="w-36">
                        <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-indigo-800 dark:text-indigo-200">
                          Nº de Concursos *
                        </label>
                        <input
                          type="number"
                          min={2}
                          max={50}
                          required
                          value={plannedDrawsCount}
                          onChange={(e) => setPlannedDrawsCount(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <p className="flex-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        O grupo fecha antes do <strong>1º concurso</strong> com
                        arrecadação única e <strong>saldo livre</strong>. Os
                        prêmios estimados são definidos concurso a concurso na
                        aba <strong>Concursos</strong> da Organização — sem
                        precisar informar agora.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="sm:col-span-2">
              <label className={labelClass}>
                {isMultiDraw ? 'Nome da Série / Pool *' : 'Nome do Bolão *'}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  isMultiDraw
                    ? 'Ex: Clube Mega-Sena — Temporada Dezembro (10 concursos)'
                    : 'Ex: Mega da Virada da Firma 2026'
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Loteria / Modalidade *</label>
              <select
                value={lotteryType}
                onChange={(e) => setLotteryType(e.target.value)}
                className={inputClass}
              >
                {availableOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {selectedTypeMeta && (
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Aposta ref.: {formatCurrency(selectedTypeMeta.betPrice)} •{' '}
                  {selectedTypeMeta.minNumbers === selectedTypeMeta.maxNumbers
                    ? `${selectedTypeMeta.minNumbers} dezenas`
                    : `${selectedTypeMeta.minNumbers} a ${selectedTypeMeta.maxNumbers} dezenas`}
                </p>
              )}
            </div>

            <div>
              <label className={labelClass}>
                {isMultiDraw
                  ? '1º Concurso da Série *'
                  : 'Referente ao Sorteio *'}
              </label>
              <input
                type="text"
                required
                value={drawReference}
                onChange={(e) => setDrawReference(e.target.value)}
                placeholder="Ex: 3100"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>
                {isMultiDraw
                  ? 'Data prevista do 1º Sorteio *'
                  : 'Data e Hora do Sorteio *'}
              </label>
              <input
                type="datetime-local"
                required
                value={drawAt}
                onChange={(e) => setDrawAt(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>
                {isMultiDraw
                  ? 'Fechamento do Grupo (antes do 1º) *'
                  : 'Limite para Ingresso no Bolão *'}
              </label>
              <input
                type="datetime-local"
                required
                value={joinDeadlineAt}
                onChange={(e) => setJoinDeadlineAt(e.target.value)}
                className={inputClass}
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Pagamentos devem ser confirmados em até 1h após este horário.
              </p>
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>Regra de Cotas por Participante *</label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setAllowMultipleQuotas(false)}
                  className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    !allowMultipleQuotas
                      ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-900'
                  }`}
                >
                  <span className="block text-xs font-bold">Cota única</span>
                  <span className="block text-[11px] opacity-80">
                    Apenas 1 cota por participante
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setAllowMultipleQuotas(true)}
                  className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    allowMultipleQuotas
                      ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-900'
                  }`}
                >
                  <span className="block text-xs font-bold">Múltiplas cotas</span>
                  <span className="block text-[11px] opacity-80">
                    Participante escolhe quantas cotas quiser
                  </span>
                </button>
              </div>
            </div>

            <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/70">
              <label className={labelClass}>Grupos de Participantes</label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setAllGroups(true);
                    setSelectedGroupIds([]);
                  }}
                  className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    allGroups
                      ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-900'
                  }`}
                >
                  <span className="block text-xs font-bold">
                    Todos os grupos
                  </span>
                  <span className="block text-[11px] opacity-80">
                    Qualquer participante aprovado pode entrar
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setAllGroups(false)}
                  className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    !allGroups
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-900'
                  }`}
                >
                  <span className="block text-xs font-bold">
                    Escolher grupo(s)
                  </span>
                  <span className="block text-[11px] opacity-80">
                    Restrito a 1 ou mais grupos selecionados
                  </span>
                </button>
              </div>

              {!allGroups && (
                <div className="mt-3 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Selecione um ou mais grupos que poderão participar deste
                    bolão:
                  </p>
                  {groups.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Nenhum grupo ativo cadastrado.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {groups.map((g) => {
                        const checked = selectedGroupIds.includes(g.id);
                        return (
                          <label
                            key={g.id}
                            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                              checked
                                ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:border-indigo-400/60 dark:bg-indigo-500/20 dark:text-indigo-200'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setSelectedGroupIds((prev) =>
                                  e.target.checked
                                    ? [...prev, g.id]
                                    : prev.filter((id) => id !== g.id),
                                );
                              }}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <span>{g.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  {selectedGroupIds.length === 0 && (
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-gold-300">
                      Selecione pelo menos 1 grupo acima (ou volte para
                      &ldquo;Todos os grupos&rdquo;).
                    </p>
                  )}
                </div>
              )}
            </div>

            {pool && (
              <div>
                <label className={labelClass}>Status do Bolão</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PoolStatus)}
                  className={inputClass}
                >
                  <option value="OPEN">Aberto</option>
                  <option value="CLOSED">Fechado para apostas</option>
                  <option value="FINISHED">Sorteado / Finalizado</option>
                  <option value="CANCELLED">Cancelado</option>
                </select>
              </div>
            )}

            {!isMultiDraw && (
              <div>
                <label className={labelClass}>Valor do Prêmio (R$) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={prizeAmount}
                  onChange={(e) => setPrizeAmount(e.target.value)}
                  placeholder="Ex: 600000000"
                  className={inputClass}
                />
              </div>
            )}

            <div className={isMultiDraw ? 'sm:col-span-2' : ''}>
              <label className={labelClass}>
                {isMultiDraw
                  ? 'Valor da Cota Única para Toda a Série (R$) *'
                  : 'Valor da Cota (R$) *'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={quotaPrice}
                onChange={(e) => setQuotaPrice(e.target.value)}
                placeholder="Ex: 50.00"
                className={inputClass}
              />
              {isMultiDraw && (
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  O participante paga uma única vez e participa de todos os{' '}
                  {plannedDrawsCount || 'N'} concursos desta série.
                </p>
              )}
            </div>

            <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/70">
              <label className={`${labelClass} inline-flex items-center`}>
                Rateio de Custos Operacionais (Opcional)
                <CostSharingTooltip align="left" />
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setHasServiceFee(false);
                    setServiceFee('');
                    setShowServiceFeeToParticipants(false);
                  }}
                  className={`rounded-xl border px-3.5 py-2 text-left transition-colors ${
                    !hasServiceFee
                      ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="block text-xs font-bold">Sem rateio</span>
                  <span className="block text-[11px] opacity-80">
                    Participante paga apenas o valor da cota do jogo
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setHasServiceFee(true)}
                  className={`rounded-xl border px-3.5 py-2 text-left transition-colors ${
                    hasServiceFee
                      ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="block text-xs font-bold">
                    Com rateio de custos
                  </span>
                  <span className="block text-[11px] opacity-80">
                    Cobre servidor, domínio, deslocamento até a lotérica e taxas
                    bancárias
                  </span>
                </button>
              </div>

              {hasServiceFee && (
                <div className="mt-3 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
                    <div>
                      <label className={labelClass}>
                        Valor do Rateio de Custos por Cota (R$) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={serviceFee}
                        onChange={(e) => setServiceFee(e.target.value)}
                        placeholder="Ex: 3.00"
                        className={inputClass}
                      />
                    </div>
                    {Number(quotaPrice) > 0 && Number(serviceFee) > 0 && (
                      <div className="rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2.5 text-xs text-brand-900 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
                        <span className="block text-[10px] font-bold uppercase tracking-wide opacity-80">
                          Valor total por cota para o participante
                        </span>
                        <strong className="font-display text-base">
                          {formatCurrency(
                            Number(quotaPrice) + Number(serviceFee),
                          )}
                        </strong>{' '}
                        <span className="text-[11px] opacity-85">
                          (Cota do Jogo {formatCurrency(Number(quotaPrice))} +
                          Rateio de Custos {formatCurrency(Number(serviceFee))})
                        </span>
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    Mantenha o valor coerente com os custos operacionais diretos
                    do bolão (hospedagem, domínio, deslocamento até a casa
                    lotérica, internet e eventuais taxas bancárias), sem fins
                    lucrativos.
                  </p>

                  <div>
                    <label className={labelClass}>
                      Exibição do Rateio de Custos para os Participantes
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setShowServiceFeeToParticipants(false)}
                        className={`rounded-xl border px-3.5 py-2 text-left transition-colors ${
                          !showServiceFeeToParticipants
                            ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                            : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="block text-xs font-bold">
                          Valor único (embutido)
                        </span>
                        <span className="block text-[11px] opacity-80">
                          Exibe apenas o valor total da cota
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowServiceFeeToParticipants(true)}
                        className={`rounded-xl border px-3.5 py-2 text-left transition-colors ${
                          showServiceFeeToParticipants
                            ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
                            : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="block text-xs font-bold">
                          Transparente (detalhar rateio)
                        </span>
                        <span className="block text-[11px] opacity-80">
                          Informa claramente Cota do Jogo + Rateio de Custos
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>
                Código PIX Copia e Cola * (QR Code gerado automaticamente)
              </label>
              <textarea
                rows={3}
                required
                value={pixPayload}
                onChange={(e) => setPixPayload(e.target.value)}
                placeholder="Cole aqui o código PIX Copia e Cola gerado pelo seu banco..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>
                Nome do Favorecido PIX (opcional)
              </label>
              <input
                type="text"
                value={pixReceiverName}
                onChange={(e) => setPixReceiverName(e.target.value)}
                placeholder="Ex: João da Silva (Organizador)"
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>
                Observações / Regras (opcional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Pagamentos confirmados até 17h do dia do sorteio."
                className={inputClass}
              />
            </div>
          </div>

          {pixPayload.trim() && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Prévia do QR Code PIX
              </p>
              <PixQrCard
                pixPayload={pixPayload}
                receiverName={pixReceiverName}
                amount={
                  quotaPrice
                    ? Number(quotaPrice) +
                      (hasServiceFee && serviceFee ? Number(serviceFee) : 0)
                    : undefined
                }
                compact
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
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
