import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileImage,
  Layers,
  Mail,
  MessageSquareText,
  Send,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import { PoolDetail } from '../types';
import { formatCurrency } from '../utils/format';

interface PoolBroadcastPanelProps {
  pool: PoolDetail;
  selectedDrawId: string | null;
  onSelectDraw: (drawId: string) => void;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function PoolBroadcastPanel({
  pool,
  selectedDrawId,
  onSelectDraw,
  onFeedback,
  onError,
}: PoolBroadcastPanelProps) {
  const draws = pool.draws || [];
  const isSeries = draws.length > 0;
  const activeDraw = isSeries
    ? draws.find((d) => d.id === selectedDrawId) ||
      draws.find((d) => d.status !== 'FINISHED') ||
      draws[0]
    : null;

  const [sending, setSending] = useState<'closing' | 'result' | null>(null);

  const scopedGames = activeDraw
    ? pool.games.filter((g) => g.drawId === activeDraw.id)
    : pool.games;
  const scopedTickets = activeDraw
    ? pool.tickets.filter((t) => t.drawId === activeDraw.id)
    : pool.tickets;

  const scopedGamesCost = scopedGames.reduce(
    (sum, g) => sum + (g.gameCost ?? 0),
    0,
  );
  const drawnNumbersList = activeDraw
    ? activeDraw.drawnNumbersList
    : pool.drawnNumbersList || [];
  const hasResult = drawnNumbersList.length > 0;
  const bestHits = activeDraw
    ? (activeDraw.bestHitsCount ?? 0)
    : (pool.bestHitsCount ?? 0);
  const wonPrize = activeDraw
    ? activeDraw.wonPrizeAmount
    : (pool.wonPrizeAmount ?? 0);
  const resultNotes = activeDraw ? activeDraw.resultNotes : pool.resultNotes;

  const targetLabel = activeDraw
    ? `Concurso #${activeDraw.sequence} (${activeDraw.drawReference})`
    : `${pool.lotteryType} • ${pool.drawReference}`;

  const handleSendClosing = async () => {
    if (
      !window.confirm(
        `Confirmar envio do E-mail de Resumo de "${targetLabel}" para os ${pool.stats.confirmedParticipantsCount} participante(s) confirmado(s) e o organizador?`,
      )
    ) {
      return;
    }
    setSending('closing');
    onError('');
    try {
      const { data } = await api.post<{
        sentParticipants?: number;
        sentOrganizers?: number;
        failed?: number;
      }>(
        `/pools/${pool.id}/send-closing-emails`,
        activeDraw ? { drawId: activeDraw.id } : {},
      );
      const sentParticipants = data?.sentParticipants ?? 0;
      const sentOrganizers = data?.sentOrganizers ?? 0;
      const failed = data?.failed ?? 0;
      const failedSuffix = failed > 0 ? ` (${failed} falha(s))` : '';
      onFeedback(
        `E-mail de Resumo (${targetLabel}) enviado com sucesso para ${sentParticipants} participante(s) e ${sentOrganizers} organizador(es)${failedSuffix}.`,
      );
    } catch (err) {
      onError(
        extractErrorMessage(err, 'Erro ao enviar o e-mail de resumo.'),
      );
    } finally {
      setSending(null);
    }
  };

  const handleSendResult = async () => {
    if (
      !window.confirm(
        `Confirmar envio do E-mail de Resultado de "${targetLabel}" para os ${pool.stats.confirmedParticipantsCount} participante(s) confirmado(s) e o organizador?`,
      )
    ) {
      return;
    }
    setSending('result');
    onError('');
    try {
      const { data } = await api.post<{ sent: number; failed: number }>(
        `/pools/${pool.id}/send-result-emails`,
        activeDraw ? { drawId: activeDraw.id } : {},
      );
      const sent = data?.sent ?? 0;
      const failed = data?.failed ?? 0;
      const failedSuffix = failed > 0 ? ` (${failed} falha(s))` : '';
      onFeedback(
        `E-mail de Resultado (${targetLabel}) enviado com sucesso para ${sent} destinatário(s)${failedSuffix}.`,
      );
    } catch (err) {
      onError(
        extractErrorMessage(err, 'Erro ao enviar o e-mail de resultado.'),
      );
    } finally {
      setSending(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Seletor de Concurso (quando Série) */}
      {isSeries && activeDraw && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
          <div className="mb-3 flex items-center gap-2">
            <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-slate-800 dark:text-white">
              Escolha o Concurso para Divulgar por E-mail
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {draws.map((d) => {
              const isSelected = d.id === activeDraw.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onSelectDraw(d.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm dark:border-indigo-400 dark:bg-indigo-500 dark:text-slate-950'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-300'
                  }`}
                >
                  <span>
                    #{d.sequence} • {d.drawReference}
                  </span>
                  {d.status === 'FINISHED' && (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Prévia / Checklist do que será enviado */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
              <Mail className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              Prévia do Envio — {targetLabel}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Confira abaixo tudo o que será incluído no e-mail antes de
              disparar para os participantes e organizador.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {/* 1. Participantes */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                <Users className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                Participantes
              </span>
              {pool.stats.confirmedParticipantsCount > 0 ? (
                <CheckCircle2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-500" />
              )}
            </div>
            <p className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
              {pool.stats.confirmedParticipantsCount} confirmado(s) •{' '}
              {pool.stats.confirmedQuotas} cota(s)
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Enviado aos participantes confirmados (que aceitam e-mail) + cópia
              para o organizador.
            </p>
          </div>

          {/* 2. Jogos */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                Jogos Escolhidos
              </span>
              {scopedGames.length > 0 ? (
                <CheckCircle2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-500" />
              )}
            </div>
            <p className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
              {scopedGames.length}{' '}
              {scopedGames.length === 1 ? 'jogo registrado' : 'jogos registrados'}
              {scopedGamesCost > 0
                ? ` • ${formatCurrency(scopedGamesCost)}`
                : ''}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {scopedGames.length > 0
                ? 'Todas as dezenas e o resumo gasto desta rodada irão no corpo do e-mail.'
                : 'Nenhum jogo cadastrado neste concurso ainda.'}
            </p>
          </div>

          {/* 3. Anexo de Bilhetes */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                <FileImage className="h-3.5 w-3.5 text-amber-600 dark:text-gold-400" />
                Anexo de Bilhetes
              </span>
              {scopedTickets.length > 0 ? (
                <CheckCircle2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              ) : (
                <AlertCircle className="h-4 w-4 text-slate-400" />
              )}
            </div>
            <p className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
              {scopedTickets.length > 0
                ? `${scopedTickets.length} ${scopedTickets.length === 1 ? 'bilhete anexado' : 'bilhetes anexados'}`
                : 'Sem bilhetes anexados'}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {scopedTickets.length > 0
                ? 'Os arquivos dos bilhetes deste concurso seguem automaticamente em anexo no E-mail de Resumo.'
                : 'Se desejar enviar os comprovantes em anexo, suba os bilhetes antes de disparar.'}
            </p>
          </div>

          {/* 4. Recado Organizador */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                <MessageSquareText className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                Recado do Organizador
              </span>
              {pool.closingNotes?.trim() ? (
                <CheckCircle2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              ) : (
                <AlertCircle className="h-4 w-4 text-slate-400" />
              )}
            </div>
            <p className="mt-1.5 line-clamp-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              {pool.closingNotes?.trim()
                ? `"${pool.closingNotes.trim()}"`
                : 'Nenhum recado cadastrado na aba Recado Organizador.'}
            </p>
          </div>

          {/* 5. Resultado e Eventual Prêmio */}
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4 dark:border-gold-500/25 dark:bg-gold-500/5 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-800 dark:text-gold-300">
                <Trophy className="h-3.5 w-3.5" />
                Resultado e Eventual Prêmio
              </span>
              {hasResult ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-0.5 text-[10px] font-bold text-brand-800 dark:bg-brand-500/20 dark:text-brand-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Resultado pronto • Melhor acerto: {bestHits}
                </span>
              ) : (
                <span className="text-[11px] font-semibold text-amber-700 dark:text-gold-300">
                  Aguardando resultado na Central de Resultados
                </span>
              )}
            </div>

            {hasResult ? (
              <div className="mt-2.5 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {drawnNumbersList.map((n) => (
                    <span
                      key={n}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-600 font-display text-xs font-extrabold text-slate-950"
                    >
                      {n}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-200">
                  <strong>Prêmio ganho:</strong>{' '}
                  {wonPrize > 0 ? (
                    <>
                      {formatCurrency(wonPrize)}{' '}
                      {activeDraw && (
                        <span className="font-semibold text-brand-700 dark:text-brand-300">
                          (
                          {activeDraw.prizeDestination === 'REINVEST'
                            ? 'Reinvestido no caixa da série'
                            : 'Liberado para a carteira dos apostadores'}
                          )
                        </span>
                      )}
                    </>
                  ) : (
                    'Nenhum prêmio informado'
                  )}
                </p>
                {resultNotes && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    <strong>Obs.:</strong> {resultNotes}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                Assim que as dezenas deste concurso forem cadastradas na Central
                de Resultados, o botão de <strong>Enviar Resultado</strong> será
                liberado abaixo.
              </p>
            )}
          </div>
        </div>

        {/* Botões de Envio */}
        <div className="mt-5 grid gap-3 border-t border-slate-100 pt-5 dark:border-slate-800 sm:grid-cols-2">
          <div className="flex flex-col justify-between rounded-xl border border-brand-200 bg-brand-50/50 p-4 dark:border-brand-500/25 dark:bg-brand-500/10">
            <div>
              <p className="text-xs font-extrabold text-brand-900 dark:text-brand-200">
                1. E-mail de Resumo (Pré-Sorteio)
              </p>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                Envia a lista oficial de participantes, jogos escolhidos, valor
                gasto, recado e bilhetes em anexo.
              </p>
            </div>
            <button
              type="button"
              disabled={
                sending !== null || pool.stats.confirmedParticipantsCount === 0
              }
              onClick={handleSendClosing}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-500 disabled:opacity-50 dark:bg-brand-500 dark:text-slate-950"
            >
              <Send className="h-3.5 w-3.5" />
              {sending === 'closing'
                ? 'Enviando e-mails...'
                : `Enviar E-mail de Resumo${activeDraw ? ` (#${activeDraw.sequence})` : ''}`}
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-gold-500/25 dark:bg-gold-500/10">
            <div>
              <p className="text-xs font-extrabold text-amber-900 dark:text-gold-200">
                2. E-mail de Resultado &amp; Premiação (Pós-Sorteio)
              </p>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                Envia as dezenas sorteadas, conferência de acertos de cada jogo
                e o eventual prêmio do concurso.
              </p>
            </div>
            <button
              type="button"
              disabled={
                sending !== null ||
                !hasResult ||
                pool.stats.confirmedParticipantsCount === 0
              }
              onClick={handleSendResult}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-amber-400 disabled:opacity-50 dark:bg-gold-500 dark:text-slate-950"
            >
              <Trophy className="h-3.5 w-3.5" />
              {sending === 'result'
                ? 'Enviando e-mails...'
                : `Enviar E-mail de Resultado${activeDraw ? ` (#${activeDraw.sequence})` : ''}`}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
