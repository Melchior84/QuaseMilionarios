import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import * as path from 'path';

const BREVO_SUPPORTED_ATTACHMENT_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.pdf',
  '.bmp',
  '.tif',
  '.tiff',
  '.zip',
  '.txt',
  '.csv',
]);

export interface EmailAttachment {
  filename: string;
  content: Buffer;
}

export interface EnvioEmail {
  para: string;
  assunto: string;
  texto: string;
  html: string;
  linkDestaque?: string;
  attachments?: EmailAttachment[];
}

export interface BolaoEmailJogo {
  label: string;
  numbers: string;
}

export interface BolaoEmailParticipantePublico {
  nomeExibicao: string;
  cotas: number;
}

export interface BolaoEmailParticipanteDetalhado {
  nomeExibicao: string;
  nomeCadastro: string;
  email: string;
  cpf?: string | null;
  whatsappPhone?: string | null;
  cotas: number;
  valorTotal: number;
}

export interface BolaoEmailPendente {
  nomeExibicao: string;
  email: string;
  cotas: number;
  valorTotal: number;
}

export interface BolaoEmailResumoBase {
  poolId: string;
  poolName: string;
  lotteryType: string;
  drawReference: string;
  drawAt: Date;
  joinDeadlineAt: Date;
  paymentConfirmationDeadlineAt: Date;
  prizeAmount: number;
  quotaPrice: number;
  allowMultipleQuotas: boolean;
  description?: string | null;
  closingNotes?: string | null;
  totalParticipants: number;
  totalQuotas: number;
  totalRaised: number;
  games: BolaoEmailJogo[];
  ticketsCount: number;
  attachments?: EmailAttachment[];
}

export interface EmailFechamentoParticipanteParams extends BolaoEmailResumoBase {
  para: string;
  nomeParticipante: string;
  minhasCotas: number;
  meuValorPago: number;
  showServiceFeeToParticipants?: boolean;
  baseQuotaPrice?: number;
  serviceFee?: number;
  participantesConfirmados: BolaoEmailParticipantePublico[];
}

export interface EmailFechamentoOrganizadorParams extends BolaoEmailResumoBase {
  para: string;
  nomeOrganizador: string;
  baseQuotaPrice?: number;
  hasServiceFee?: boolean;
  serviceFee?: number;
  totalQuotasAmount?: number;
  totalServiceFee?: number;
  totalGamesCost: number | null;
  balance: number | null;
  participantesDetalhados: BolaoEmailParticipanteDetalhado[];
  participacoesPendentes: BolaoEmailPendente[];
}

export interface JogoResultadoEmail {
  label: string;
  numbersList: string[];
  matchedNumbers: string[];
  hitsCount: number;
}

export interface EmailResultadoBolaoParams {
  para: string;
  nomeDestinatario: string;
  poolId: string;
  poolName: string;
  lotteryType: string;
  drawReference: string;
  drawAt: Date;
  drawnNumbersList: string[];
  resultNotes?: string | null;
  bestHitsCount: number;
  totalParticipants: number;
  totalQuotas: number;
  totalRaised: number;
  wonPrizeAmount?: number | null;
  prizePerQuota?: number | null;
  recipientQuotas?: number;
  recipientPrizeShare?: number | null;
  games: JogoResultadoEmail[];
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly brevoApiKey: string | null;
  private readonly redirectTo: string | null;
  private readonly from: string;
  private readonly senderName: string;
  private readonly senderEmail: string;
  readonly frontendUrl: string;

  constructor(config: ConfigService) {
    const brevoKey = config.get<string>('BREVO_API_KEY')?.trim() || null;
    const host = config.get<string>('SMTP_HOST')?.trim();
    this.redirectTo = config.get<string>('MAIL_REDIRECT_TO')?.trim() || null;
    this.from = config.get<string>(
      'SMTP_FROM',
      'Quase Milionários <no-reply@quasemilionarios.com.br>',
    );
    const parsedFrom = parseFrom(this.from);
    this.senderName = parsedFrom.name;
    this.senderEmail = parsedFrom.email;

    const rawFrontendUrl = config.get<string>(
      'FRONTEND_URL',
      'http://localhost:5173',
    );
    this.frontendUrl = rawFrontendUrl.split(',')[0].trim().replace(/\/+$/, '');

    this.brevoApiKey = brevoKey;

    if (this.redirectTo) {
      this.logger.warn(
        `Redirecionamento de e-mails ativo (MAIL_REDIRECT_TO): todos os envios serão direcionados exclusivamente para ${this.redirectTo}.`,
      );
    }

    if (brevoKey) {
      this.transporter = null;
      this.logger.log(
        `Brevo API HTTPS configurada (remetente: ${this.senderEmail}).`,
      );
    } else if (host) {
      const port = Number(config.get('SMTP_PORT', 587));
      const secure = String(config.get('SMTP_SECURE', 'false')) === 'true';
      const user = config.get<string>('SMTP_USER')?.trim();
      const pass = config.get<string>('SMTP_PASS');
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        ...(user ? { auth: { user, pass } } : {}),
      });
      this.logger.log(`SMTP configurado em ${host}:${port}.`);
    } else {
      this.transporter = null;
      this.logger.warn(
        'Nenhum provedor de e-mail configurado (BREVO_API_KEY ou SMTP_HOST): e-mails serão exibidos no terminal do backend.',
      );
    }
  }

  async enviar(email: EnvioEmail): Promise<void> {
    const destinatarioFinal = this.redirectTo || email.para;
    const assuntoFinal = this.redirectTo
      ? `[HMG → ${email.para}] ${email.assunto}`
      : email.assunto;
    const avisoRedirectHtml = this.redirectTo
      ? `<div style="margin-bottom:14px;padding:10px 12px;border:1px solid #fbbf24;background:#fffbeb;border-radius:8px;font-size:12px;color:#92400e">` +
        `<strong>Ambiente de Homologação (MAIL_REDIRECT_TO)</strong><br/>` +
        `Destinatário original: <strong>${escapeHtml(email.para)}</strong> · Redirecionado para: <strong>${escapeHtml(this.redirectTo)}</strong>` +
        `</div>`
      : '';
    const textoFinal = this.redirectTo
      ? `[HOMOLOGAÇÃO — Destinatário original: ${email.para} | Redirecionado para: ${this.redirectTo}]\n\n${email.texto}`
      : email.texto;

    const htmlComRodape =
      `<div style="font-family:Inter,Segoe UI,Arial,sans-serif;color:#1e293b;line-height:1.5;max-width:640px">` +
      avisoRedirectHtml +
      email.html +
      `<hr style="margin-top:24px;border:none;border-top:1px solid #e2e8f0" />` +
      `<p style="font-size:11px;color:#64748b">Quase Milionários · Desenvolvido por <strong>Studios Melk</strong></p>` +
      `</div>`;

    const validAttachments = (email.attachments || []).filter(
      (a) => a.filename && a.content && a.content.length > 0,
    );

    if (this.brevoApiKey) {
      const brevoAttachments: EmailAttachment[] = [];
      for (const att of validAttachments) {
        const ext = path.extname(att.filename).toLowerCase();
        if (BREVO_SUPPORTED_ATTACHMENT_EXTENSIONS.has(ext)) {
          brevoAttachments.push(att);
        } else {
          this.logger.warn(
            `Anexo "${att.filename}" ignorado no envio via Brevo API por extensão não suportada (${ext || 'sem extensão'}). O arquivo continua disponível no site.`,
          );
        }
      }

      const payload: Record<string, unknown> = {
        sender: { name: this.senderName, email: this.senderEmail },
        to: [{ email: destinatarioFinal }],
        subject: assuntoFinal,
        htmlContent: htmlComRodape,
        textContent: textoFinal,
      };
      if (brevoAttachments.length > 0) {
        payload.attachment = brevoAttachments.map((a) => ({
          name: a.filename,
          content: a.content.toString('base64'),
        }));
      }

      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': this.brevoApiKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const detalhe = await res.text();
        this.logger.error(`Erro Brevo API (${res.status}): ${detalhe}`);
        throw new Error(`Falha ao enviar e-mail via Brevo (${res.status}).`);
      }
      this.logger.log(
        `E-mail enviado via Brevo API para ${destinatarioFinal}${this.redirectTo ? ` (original: ${email.para})` : ''}${brevoAttachments.length > 0 ? ` (${brevoAttachments.length} anexo(s))` : ''}.`,
      );
      return;
    }

    if (!this.transporter) {
      this.logger.log(
        [
          '================ [E-MAIL DEV (sem SMTP/Brevo)] ================',
          `Para:    ${destinatarioFinal}${this.redirectTo ? ` (original: ${email.para})` : ''}`,
          `Assunto: ${assuntoFinal}`,
          email.linkDestaque ? `Link:    ${email.linkDestaque}` : null,
          validAttachments.length > 0
            ? `Anexos:  ${validAttachments.map((a) => `${a.filename} (${Math.round(a.content.length / 1024)} KB)`).join(', ')}`
            : null,
          `Corpo:\n${textoFinal}`,
          '===============================================================',
        ]
          .filter(Boolean)
          .join('\n'),
      );
      return;
    }

    await this.transporter.sendMail({
      from: this.from,
      to: destinatarioFinal,
      subject: assuntoFinal,
      text: textoFinal,
      html: htmlComRodape,
      ...(validAttachments.length > 0
        ? {
            attachments: validAttachments.map((a) => ({
              filename: a.filename,
              content: a.content,
            })),
          }
        : {}),
    });
    this.logger.log(
      `E-mail enviado via SMTP para ${destinatarioFinal}${this.redirectTo ? ` (original: ${email.para})` : ''}${validAttachments.length > 0 ? ` (${validAttachments.length} anexo(s))` : ''}.`,
    );
  }

  private renderGamesHtml(games: BolaoEmailJogo[]): string {
    if (!games.length) {
      return '<p style="font-size:13px;color:#64748b"><em>Os jogos ainda não foram cadastrados pelo organizador — acompanhe pelo link do bolão.</em></p>';
    }

    return games
      .map((g) => {
        const balls = g.numbers
          .split(/[\s,;|-]+/)
          .filter(Boolean)
          .map(
            (n) =>
              `<span style="display:inline-block;min-width:26px;height:26px;line-height:26px;text-align:center;border-radius:999px;background:#059669;color:#ffffff;font-weight:bold;font-size:12px;margin:2px 3px 2px 0;padding:0 4px">${escapeHtml(n)}</span>`,
          )
          .join('');
        return `<div style="margin-bottom:8px;padding:10px 12px;border:1px solid #e2e8f0;background:#f8fafc;border-radius:8px">
          <div style="font-size:12px;font-weight:bold;color:#475569;margin-bottom:4px">${escapeHtml(g.label)}</div>
          <div>${balls}</div>
        </div>`;
      })
      .join('');
  }

  private renderGamesText(games: BolaoEmailJogo[]): string {
    if (!games.length) {
      return '- Os jogos ainda não foram cadastrados pelo organizador.';
    }
    return games.map((g) => `- ${g.label}: ${g.numbers}`).join('\n');
  }

  async enviarConfirmacaoEmail(params: {
    para: string;
    nome: string;
    token: string;
  }): Promise<void> {
    const link = `${this.frontendUrl}/confirmar-email?token=${encodeURIComponent(params.token)}`;

    await this.enviar({
      para: params.para,
      assunto: 'Confirme seu e-mail — Quase Milionários',
      linkDestaque: link,
      texto:
        `Olá ${params.nome}!\n\n` +
        `Recebemos seu cadastro no Quase Milionários.\n` +
        `Para confirmar que este e-mail pertence a você e liberar o acesso à sua conta, clique no link abaixo:\n\n` +
        `${link}\n\n` +
        `Este link é válido por 24 horas.\n` +
        `Se você não solicitou este cadastro, basta ignorar esta mensagem.`,
      html: `
        <p>Olá, <strong>${escapeHtml(params.nome)}</strong>!</p>
        <p>Recebemos seu cadastro no <strong>Quase Milionários</strong>.</p>
        <p>Para confirmar que este e-mail pertence a você e liberar o acesso à sua conta, clique no botão abaixo:</p>
        <p style="margin:22px 0">
          <a href="${link}" style="display:inline-block;padding:12px 22px;background:#059669;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:bold;font-size:14px">Confirmar meu e-mail</a>
        </p>
        <p style="font-size:12px;color:#64748b">Se o botão não funcionar, copie e cole este link no seu navegador:<br/><a href="${link}" style="color:#047857;word-break:break-all">${link}</a></p>
        <p style="font-size:12px;color:#64748b;margin-top:16px">Este link é válido por <strong>24 horas</strong>. Caso você não tenha realizado este cadastro, ignore este e-mail.</p>
      `,
    });
  }

  async enviarFechamentoParticipante(
    p: EmailFechamentoParticipanteParams,
  ): Promise<void> {
    const linkBolao = `${this.frontendUrl}/boloes/${p.poolId}`;
    const listaParticipantesTxt = p.participantesConfirmados
      .map(
        (part, idx) =>
          `${idx + 1}. ${part.nomeExibicao} — ${part.cotas} ${part.cotas === 1 ? 'cota' : 'cotas'}`,
      )
      .join('\n');

    const listaParticipantesHtml = p.participantesConfirmados.length
      ? `<table style="border-collapse:collapse;width:100%;font-size:13px">
          <thead>
            <tr style="background:#ecfdf5;text-align:left">
              <th style="padding:7px 10px;border:1px solid #d1fae5;color:#065f46">#</th>
              <th style="padding:7px 10px;border:1px solid #d1fae5;color:#065f46">Participante</th>
              <th style="padding:7px 10px;border:1px solid #d1fae5;color:#065f46;text-align:right">Cotas</th>
            </tr>
          </thead>
          <tbody>
            ${p.participantesConfirmados
              .map(
                (part, idx) => `<tr>
                  <td style="padding:7px 10px;border:1px solid #e2e8f0;color:#64748b">${idx + 1}</td>
                  <td style="padding:7px 10px;border:1px solid #e2e8f0"><strong>${escapeHtml(part.nomeExibicao)}</strong></td>
                  <td style="padding:7px 10px;border:1px solid #e2e8f0;text-align:right">${part.cotas}</td>
                </tr>`,
              )
              .join('')}
          </tbody>
        </table>`
      : '<p><em>Nenhum participante confirmado.</em></p>';

    const showTransparentFee = Boolean(
      p.showServiceFeeToParticipants &&
        (p.serviceFee ?? 0) > 0 &&
        p.baseQuotaPrice !== undefined,
    );
    const feeDetailTxt = showTransparentFee
      ? ` — Cota do Jogo ${brl(p.baseQuotaPrice!)} + Rateio de Custos ${brl(p.serviceFee!)}`
      : '';
    const closingNotesClean = p.closingNotes?.trim() || '';
    const closingNotesHtml = closingNotesClean
      ? `<div style="margin:14px 0;padding:14px 16px;border:1px solid #bfdbfe;background:#eff6ff;border-radius:10px">
          <div style="font-size:12px;font-weight:bold;text-transform:uppercase;color:#1d4ed8">Recado do Organizador</div>
          <p style="margin:6px 0 0 0;font-size:13px;line-height:1.55;color:#1e3a8a">${escapeHtml(closingNotesClean).replace(/\n/g, '<br/>')}</p>
        </div>`
      : '';

    await this.enviar({
      para: p.para,
      assunto: `🍀 Bolão fechado: ${p.poolName} (${p.lotteryType}) — Quase Milionários`,
      linkDestaque: linkBolao,
      attachments: p.attachments,
      texto:
        `Olá ${p.nomeParticipante}!\n\n` +
        `O bolão "${p.poolName}" (${p.lotteryType} - ${p.drawReference}) foi fechado.\n\n` +
        (closingNotesClean
          ? `RECADO DO ORGANIZADOR:\n${closingNotesClean}\n\n`
          : '') +
        `SUA PARTICIPAÇÃO:\n` +
        `- Cotas confirmadas: ${p.minhasCotas}\n` +
        `- Valor pago: ${brl(p.meuValorPago)}\n\n` +
        `INFORMAÇÕES DO BOLÃO:\n` +
        `- Sorteio: ${fmtDate(p.drawAt)}\n` +
        `- Prêmio estimado: ${brl(p.prizeAmount)}\n` +
        `- Valor da cota: ${brl(p.quotaPrice)} (${p.allowMultipleQuotas ? 'Múltiplas cotas' : 'Cota única'}${feeDetailTxt})\n` +
        `- Total de participantes confirmados: ${p.totalParticipants}\n` +
        `- Total de cotas confirmadas: ${p.totalQuotas}\n` +
        `- Valor total arrecadado: ${brl(p.totalRaised)}\n` +
        (p.ticketsCount > 0
          ? `- Bilhetes anexados: ${p.ticketsCount} (enviados em anexo neste e-mail e disponíveis no site)\n`
          : '') +
        (p.description ? `- Observações: ${p.description}\n` : '') +
        `\nJOGOS REALIZADOS:\n${this.renderGamesText(p.games)}\n\n` +
        `LISTA OFICIAL DE PARTICIPANTES (ordem alfabética):\n${listaParticipantesTxt}\n\n` +
        `Acompanhe o bolão e bilhetes em: ${linkBolao}`,
      html: `
        <p>Olá, <strong>${escapeHtml(p.nomeParticipante)}</strong>!</p>
        <p>O bolão <strong>${escapeHtml(p.poolName)}</strong> foi fechado. Confira o resumo oficial da sua participação:</p>

        <div style="margin:14px 0;padding:14px 16px;border:1px solid #a7f3d0;background:#ecfdf5;border-radius:10px">
          <div style="font-size:12px;font-weight:bold;text-transform:uppercase;color:#047857">${escapeHtml(p.lotteryType)} • ${escapeHtml(p.drawReference)}</div>
          <p style="margin:6px 0 0 0;font-size:15px;color:#064e3b">
            Você está participando com <strong>${p.minhasCotas} ${p.minhasCotas === 1 ? 'cota confirmada' : 'cotas confirmadas'}</strong> (${brl(p.meuValorPago)}).
          </p>
        </div>

        ${closingNotesHtml}

        <h3 style="margin:18px 0 8px 0;color:#065f46">Resumo do Bolão</h3>
        <table style="border-collapse:collapse;width:100%;font-size:13px">
          <tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Data do Sorteio</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0">${fmtDate(p.drawAt)}</td></tr>
          <tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Prêmio Estimado</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0"><strong style="color:#b45309">${brl(p.prizeAmount)}</strong></td></tr>
          <tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Valor da Cota</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0">${brl(p.quotaPrice)} (${p.allowMultipleQuotas ? 'Múltiplas cotas' : 'Cota única'}${escapeHtml(feeDetailTxt)})</td></tr>
          <tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Participantes Confirmados</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0">${p.totalParticipants} participante(s) • ${p.totalQuotas} cota(s)</td></tr>
          <tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Valor Total Arrecadado</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0"><strong style="color:#047857">${brl(p.totalRaised)}</strong></td></tr>
          ${p.ticketsCount > 0 ? `<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Bilhetes Registrados</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0">${p.ticketsCount} anexo(s) enviado(s) neste e-mail e disponível(is) no site</td></tr>` : ''}
        </table>

        ${p.description ? `<p style="margin-top:10px;font-size:13px;color:#475569"><strong>Observações:</strong> ${escapeHtml(p.description)}</p>` : ''}

        <h3 style="margin:20px 0 8px 0;color:#065f46">Jogos Realizados (${p.games.length})</h3>
        ${this.renderGamesHtml(p.games)}

        <h3 style="margin:20px 0 8px 0;color:#065f46">Lista Oficial de Participantes (Ordem Alfabética)</h3>
        ${listaParticipantesHtml}

        <p style="margin-top:20px">
          <a href="${linkBolao}" style="display:inline-block;padding:10px 18px;background:#059669;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;font-size:13px">Ver bolão e bilhetes no site</a>
        </p>
      `,
    });
  }

  async enviarFechamentoOrganizador(
    p: EmailFechamentoOrganizadorParams,
  ): Promise<void> {
    const linkBolao = `${this.frontendUrl}/boloes/${p.poolId}`;

    const listaDetalhadaTxt = p.participantesDetalhados.length
      ? p.participantesDetalhados
          .map((part, idx) => {
            const extraNome =
              part.nomeExibicao !== part.nomeCadastro
                ? ` [cadastro: ${part.nomeCadastro}]`
                : '';
            const extraContato = [
              part.whatsappPhone ? `WhatsApp: ${part.whatsappPhone}` : null,
              part.cpf ? `CPF: ${part.cpf}` : null,
            ]
              .filter(Boolean)
              .join(' | ');
            return `${idx + 1}. ${part.nomeExibicao}${extraNome} (${part.email}) — ${part.cotas} cota(s) = ${brl(part.valorTotal)}${extraContato ? ` | ${extraContato}` : ''}`;
          })
          .join('\n')
      : '- Nenhum participante confirmado.';

    const pendentesTxt = p.participacoesPendentes.length
      ? `\n\nPAGAMENTOS AINDA PENDENTES (confirmar até ${fmtDate(p.paymentConfirmationDeadlineAt)}):\n` +
        p.participacoesPendentes
          .map(
            (pend) =>
              `- ${pend.nomeExibicao} (${pend.email}): ${pend.cotas} cota(s) = ${brl(pend.valorTotal)}`,
          )
          .join('\n')
      : '';

    const listaDetalhadaHtml = p.participantesDetalhados.length
      ? `<table style="border-collapse:collapse;width:100%;font-size:12px">
          <thead>
            <tr style="background:#f1f5f9;text-align:left">
              <th style="padding:7px 8px;border:1px solid #cbd5e1">#</th>
              <th style="padding:7px 8px;border:1px solid #cbd5e1">Participante</th>
              <th style="padding:7px 8px;border:1px solid #cbd5e1">Contato / CPF</th>
              <th style="padding:7px 8px;border:1px solid #cbd5e1;text-align:right">Cotas</th>
              <th style="padding:7px 8px;border:1px solid #cbd5e1;text-align:right">Valor</th>
            </tr>
          </thead>
          <tbody>
            ${p.participantesDetalhados
              .map((part, idx) => {
                const subNome =
                  part.nomeExibicao !== part.nomeCadastro
                    ? `<br/><span style="color:#64748b">Cadastro: ${escapeHtml(part.nomeCadastro)}</span>`
                    : '';
                const contato = [
                  escapeHtml(part.email),
                  part.whatsappPhone
                    ? `WhatsApp: ${escapeHtml(part.whatsappPhone)}`
                    : null,
                  part.cpf ? `CPF: ${escapeHtml(part.cpf)}` : null,
                ]
                  .filter(Boolean)
                  .join('<br/>');
                return `<tr>
                  <td style="padding:7px 8px;border:1px solid #e2e8f0;color:#64748b">${idx + 1}</td>
                  <td style="padding:7px 8px;border:1px solid #e2e8f0"><strong>${escapeHtml(part.nomeExibicao)}</strong>${subNome}</td>
                  <td style="padding:7px 8px;border:1px solid #e2e8f0;color:#475569">${contato}</td>
                  <td style="padding:7px 8px;border:1px solid #e2e8f0;text-align:right">${part.cotas}</td>
                  <td style="padding:7px 8px;border:1px solid #e2e8f0;text-align:right"><strong>${brl(part.valorTotal)}</strong></td>
                </tr>`;
              })
              .join('')}
          </tbody>
          <tfoot>
            <tr style="background:#ecfdf5;font-weight:bold">
              <td colspan="3" style="padding:8px;border:1px solid #a7f3d0;color:#065f46">Total Arrecadado (Confirmado)</td>
              <td style="padding:8px;border:1px solid #a7f3d0;text-align:right;color:#065f46">${p.totalQuotas}</td>
              <td style="padding:8px;border:1px solid #a7f3d0;text-align:right;color:#065f46">${brl(p.totalRaised)}</td>
            </tr>
          </tfoot>
        </table>`
      : '<p><em>Nenhum participante confirmado neste bolão.</em></p>';

    const pendentesHtml = p.participacoesPendentes.length
      ? `<div style="margin-top:18px;padding:12px 14px;border:1px solid #fde68a;background:#fffbeb;border-radius:10px">
          <h3 style="margin:0 0 6px 0;color:#b45309;font-size:14px">Atenção: ${p.participacoesPendentes.length} pagamento(s) ainda pendente(s)</h3>
          <p style="margin:0 0 8px 0;font-size:12px;color:#92400e">Prazo limite para confirmação (1h após fechamento): <strong>${fmtDate(p.paymentConfirmationDeadlineAt)}</strong>.</p>
          <ul style="margin:0;padding-left:18px;font-size:12px;color:#78350f">
            ${p.participacoesPendentes
              .map(
                (pend) =>
                  `<li><strong>${escapeHtml(pend.nomeExibicao)}</strong> (${escapeHtml(pend.email)}) — ${pend.cotas} cota(s) (${brl(pend.valorTotal)})</li>`,
              )
              .join('')}
          </ul>
        </div>`
      : '';

    const accountingStatus =
      p.balance === null
        ? {
            label: 'Saldo não calculado',
            valueText: 'Cadastre o valor da aposta em Tipos de Jogos',
            plainText: 'Não calculado (modalidade sem valor de aposta cadastrado)',
            bg: '#f8fafc',
            border: '#cbd5e1',
            color: '#475569',
          }
        : p.balance > 0
          ? {
              label: 'Sobrou no caixa',
              valueText: `+ ${brl(p.balance)}`,
              plainText: `Sobrou ${brl(p.balance)}`,
              bg: '#ecfdf5',
              border: '#6ee7b7',
              color: '#047857',
            }
          : p.balance < 0
            ? {
                label: 'Faltou no caixa',
                valueText: `- ${brl(Math.abs(p.balance))}`,
                plainText: `Faltou ${brl(Math.abs(p.balance))}`,
                bg: '#fff1f2',
                border: '#fda4af',
                color: '#be123c',
              }
            : {
                label: 'Caixa zerado',
                valueText: brl(0),
                plainText: `Zerado (${brl(0)})`,
                bg: '#f0fdf4',
                border: '#bbf7d0',
                color: '#15803d',
              };

    const totalQuotasAmount = p.totalQuotasAmount ?? p.totalRaised;
    const totalServiceFee = p.totalServiceFee ?? 0;
    const hasServiceFee = Boolean(p.hasServiceFee && (p.serviceFee ?? 0) > 0);
    const totalGastoTxt =
      p.totalGamesCost !== null
        ? brl(p.totalGamesCost)
        : 'Não calculado (modalidade sem valor de aposta cadastrado)';

    const contabilidadeHtml = `
      <div style="margin:16px 0;padding:14px;border:1px solid #e2e8f0;background:#f8fafc;border-radius:10px">
        <div style="font-size:12px;font-weight:bold;text-transform:uppercase;color:#334155;margin-bottom:10px">Contabilidade do Organizador</div>
        <table style="border-collapse:collapse;width:100%;font-size:13px">
          <tr>
            <td style="padding:10px;border:1px solid #d1fae5;background:#ecfdf5;width:${hasServiceFee ? '25%' : '33.33%'};vertical-align:top">
              <div style="font-size:11px;font-weight:bold;text-transform:uppercase;color:#065f46">${hasServiceFee ? 'Arrecadado (Cotas)' : 'Total Arrecadado'}</div>
              <div style="font-size:16px;font-weight:bold;color:#047857;margin-top:4px">${brl(totalQuotasAmount)}</div>
              <div style="font-size:11px;color:#065f46;margin-top:2px">${p.totalQuotas} cota(s) confirmada(s)</div>
            </td>
            ${
              hasServiceFee
                ? `<td style="padding:10px;border:1px solid #c7d2fe;background:#eef2ff;width:25%;vertical-align:top">
              <div style="font-size:11px;font-weight:bold;text-transform:uppercase;color:#3730a3">Rateio de Custos</div>
              <div style="font-size:16px;font-weight:bold;color:#4338ca;margin-top:4px">${brl(totalServiceFee)}</div>
              <div style="font-size:11px;color:#3730a3;margin-top:2px">${brl(p.serviceFee || 0)} por cota</div>
            </td>`
                : ''
            }
            <td style="padding:10px;border:1px solid #fde68a;background:#fffbeb;width:${hasServiceFee ? '25%' : '33.33%'};vertical-align:top">
              <div style="font-size:11px;font-weight:bold;text-transform:uppercase;color:#92400e">Total Gasto (Jogos)</div>
              <div style="font-size:16px;font-weight:bold;color:#b45309;margin-top:4px">${p.totalGamesCost !== null ? brl(p.totalGamesCost) : '—'}</div>
              <div style="font-size:11px;color:#92400e;margin-top:2px">${p.games.length} jogo(s) cadastrado(s)</div>
            </td>
            <td style="padding:10px;border:1px solid ${accountingStatus.border};background:${accountingStatus.bg};width:${hasServiceFee ? '25%' : '33.33%'};vertical-align:top">
              <div style="font-size:11px;font-weight:bold;text-transform:uppercase;color:${accountingStatus.color}">${accountingStatus.label}</div>
              <div style="font-size:16px;font-weight:bold;color:${accountingStatus.color};margin-top:4px">${accountingStatus.valueText}</div>
              <div style="font-size:11px;color:${accountingStatus.color};margin-top:2px">${hasServiceFee ? 'Cotas − Gasto' : 'Arrecadado − Gasto'}</div>
            </td>
          </tr>
        </table>
      </div>
    `;

    const closingNotesClean = p.closingNotes?.trim() || '';
    const closingNotesHtml = closingNotesClean
      ? `<div style="margin:14px 0;padding:14px 16px;border:1px solid #bfdbfe;background:#eff6ff;border-radius:10px">
          <div style="font-size:12px;font-weight:bold;text-transform:uppercase;color:#1d4ed8">Recado do Organizador (enviado aos participantes)</div>
          <p style="margin:6px 0 0 0;font-size:13px;line-height:1.55;color:#1e3a8a">${escapeHtml(closingNotesClean).replace(/\n/g, '<br/>')}</p>
        </div>`
      : '';

    await this.enviar({
      para: p.para,
      assunto: `[Organizador] Bolão fechado: ${p.poolName} (${brl(p.totalRaised)}) — Quase Milionários`,
      linkDestaque: linkBolao,
      attachments: p.attachments,
      texto:
        `Olá ${p.nomeOrganizador}!\n\n` +
        `O bolão "${p.poolName}" (${p.lotteryType} - ${p.drawReference}) foi fechado.\n\n` +
        (closingNotesClean
          ? `RECADO DO ORGANIZADOR:\n${closingNotesClean}\n\n`
          : '') +
        `CONTABILIDADE DO ORGANIZADOR:\n` +
        `- Total pago pelos participantes (PIX): ${brl(p.totalRaised)} (${p.totalParticipants} participante(s) | ${p.totalQuotas} cota(s))\n` +
        (hasServiceFee
          ? `- Valor destinado aos jogos (cotas): ${brl(totalQuotasAmount)}\n` +
            `- Rateio de custos operacionais: ${brl(totalServiceFee)} (${brl(p.serviceFee || 0)}/cota)\n`
          : '') +
        `- Total gasto nos jogos: ${totalGastoTxt} (${p.games.length} jogo(s))\n` +
        `- Resultado do caixa: ${accountingStatus.plainText}\n\n` +
        `RESUMO DO SORTEIO:\n` +
        `- Data do sorteio: ${fmtDate(p.drawAt)}\n` +
        `- Limite de ingresso: ${fmtDate(p.joinDeadlineAt)}\n` +
        `- Prêmio estimado: ${brl(p.prizeAmount)}\n` +
        `- Valor da cota: ${brl(p.quotaPrice)} (${p.allowMultipleQuotas ? 'Múltiplas cotas' : 'Cota única'})\n` +
        `- Bilhetes anexados: ${p.ticketsCount}\n\n` +
        `JOGOS A REALIZAR / CADASTRADOS:\n${this.renderGamesText(p.games)}\n\n` +
        `PARTICIPANTES CONFIRMADOS (ordem alfabética):\n${listaDetalhadaTxt}` +
        pendentesTxt +
        `\n\nGerenciar bolão: ${linkBolao}`,
      html: `
        <p>Olá, <strong>${escapeHtml(p.nomeOrganizador)}</strong>!</p>
        <p>O bolão <strong>${escapeHtml(p.poolName)}</strong> foi fechado. Segue o relatório completo do organizador:</p>

        ${contabilidadeHtml}

        ${closingNotesHtml}

        <table style="border-collapse:collapse;width:100%;font-size:13px;margin:12px 0">
          <tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Loteria / Concurso</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0">${escapeHtml(p.lotteryType)} • ${escapeHtml(p.drawReference)}</td></tr>
          <tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Data do Sorteio</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0">${fmtDate(p.drawAt)}</td></tr>
          <tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Prêmio Estimado</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0"><strong style="color:#b45309">${brl(p.prizeAmount)}</strong></td></tr>
          <tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Valor da Cota</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0">${brl(p.quotaPrice)} (${p.allowMultipleQuotas ? 'Múltiplas cotas' : 'Cota única'})</td></tr>
          <tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Arrecadado (Confirmado)</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0"><strong style="color:#047857">${brl(p.totalRaised)}</strong> (${p.totalParticipants} participante(s) • ${p.totalQuotas} cota(s))</td></tr>
          <tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Total Gasto nos Jogos</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0"><strong style="color:#b45309">${totalGastoTxt}</strong></td></tr>
          <tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Resultado do Caixa</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0"><strong style="color:${accountingStatus.color}">${accountingStatus.plainText}</strong></td></tr>
          <tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc"><strong>Jogos / Bilhetes</strong></td><td style="padding:6px 8px;border:1px solid #e2e8f0">${p.games.length} jogo(s) • ${p.ticketsCount} bilhete(s) anexado(s)</td></tr>
        </table>

        ${pendentesHtml}

        <h3 style="margin:20px 0 8px 0;color:#065f46">Jogos Cadastrados (${p.games.length})</h3>
        ${this.renderGamesHtml(p.games)}

        <h3 style="margin:20px 0 8px 0;color:#065f46">Participantes Confirmados (Ordem Alfabética)</h3>
        ${listaDetalhadaHtml}

        <p style="margin-top:20px">
          <a href="${linkBolao}" style="display:inline-block;padding:10px 18px;background:#059669;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;font-size:13px">Abrir painel do bolão</a>
        </p>
      `,
    });
  }

  async enviarResultadoBolao(p: EmailResultadoBolaoParams): Promise<void> {
    const linkBolao = `${this.frontendUrl}/boloes/${p.poolId}`;
    const drawnSet = new Set(p.drawnNumbersList);

    const drawnBallsHtml = p.drawnNumbersList
      .map(
        (n) =>
          `<span style="display:inline-block;min-width:30px;height:30px;line-height:30px;text-align:center;border-radius:999px;background:#d97706;color:#ffffff;font-weight:bold;font-size:13px;margin:2px 4px 2px 0;padding:0 5px">${escapeHtml(n)}</span>`,
      )
      .join('');

    const gamesHtml = p.games.length
      ? p.games
          .map((g) => {
            const balls = g.numbersList
              .map((n) => {
                const hit = drawnSet.has(n);
                const bg = hit ? '#059669' : '#e2e8f0';
                const color = hit ? '#ffffff' : '#475569';
                const border = hit ? '2px solid #fbbf24' : '1px solid #cbd5e1';
                return `<span style="display:inline-block;min-width:26px;height:26px;line-height:26px;text-align:center;border-radius:999px;background:${bg};color:${color};border:${border};font-weight:bold;font-size:12px;margin:2px 3px 2px 0;padding:0 4px">${escapeHtml(n)}</span>`;
              })
              .join('');

            const hitBadgeBg = g.hitsCount > 0 ? '#ecfdf5' : '#f1f5f9';
            const hitBadgeColor = g.hitsCount > 0 ? '#047857' : '#64748b';
            return `<div style="margin-bottom:10px;padding:10px 12px;border:1px solid #e2e8f0;background:#f8fafc;border-radius:8px">
              <div style="margin-bottom:6px">
                <strong style="font-size:13px;color:#1e293b">${escapeHtml(g.label)}</strong>
                <span style="display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background:${hitBadgeBg};color:${hitBadgeColor};font-size:11px;font-weight:bold">${g.hitsCount} ${g.hitsCount === 1 ? 'acerto' : 'acertos'}</span>
              </div>
              <div>${balls}</div>
            </div>`;
          })
          .join('')
      : '<p style="font-size:13px;color:#64748b"><em>Nenhum jogo cadastrado neste bolão.</em></p>';

    const gamesTxt = p.games.length
      ? p.games
          .map(
            (g) =>
              `- ${g.label}: ${g.numbersList.join(' - ')} | ${g.hitsCount} ${g.hitsCount === 1 ? 'acerto' : 'acertos'}${g.matchedNumbers.length ? ` (${g.matchedNumbers.join(', ')})` : ''}`,
          )
          .join('\n')
      : '- Nenhum jogo cadastrado.';

    const hasWonPrize = Boolean(p.wonPrizeAmount && p.wonPrizeAmount > 0);
    const prizeTxt = hasWonPrize
      ? `\n🎉 BOLÃO PREMIADO!\n` +
        `- Prêmio total recebido pelo bolão: ${brl(p.wonPrizeAmount!)}\n` +
        (p.prizePerQuota ? `- Valor por cota: ${brl(p.prizePerQuota)}\n` : '') +
        (p.recipientQuotas && p.recipientQuotas > 0 && p.recipientPrizeShare
          ? `- Seu prêmio a receber (${p.recipientQuotas} ${p.recipientQuotas === 1 ? 'cota' : 'cotas'}): ${brl(p.recipientPrizeShare)}\n`
          : '')
      : '';
    const prizeHtml = hasWonPrize
      ? `<div style="margin:14px 0;padding:14px 16px;border:1px solid #86efac;background:#ecfdf5;border-radius:10px">
          <div style="font-size:12px;font-weight:bold;text-transform:uppercase;color:#047857">🎉 Bolão Premiado!</div>
          <p style="margin:6px 0 0 0;font-size:15px;color:#064e3b">
            Prêmio total recebido: <strong>${brl(p.wonPrizeAmount!)}</strong>
            ${p.prizePerQuota ? ` · Valor por cota: <strong>${brl(p.prizePerQuota)}</strong>` : ''}
          </p>
          ${
            p.recipientQuotas && p.recipientQuotas > 0 && p.recipientPrizeShare
              ? `<p style="margin:8px 0 0 0;font-size:15px;color:#065f46">
                  Você tem direito a <strong style="font-size:17px">${brl(p.recipientPrizeShare)}</strong> (${p.recipientQuotas} ${p.recipientQuotas === 1 ? 'cota confirmada' : 'cotas confirmadas'}).
                </p>`
              : ''
          }
        </div>`
      : '';

    await this.enviar({
      para: p.para,
      assunto: hasWonPrize
        ? `🎉 Bolão premiado (${brl(p.wonPrizeAmount!)}): ${p.poolName} — Quase Milionários`
        : `🏆 Resultado do bolão: ${p.poolName} (${p.bestHitsCount} ${p.bestHitsCount === 1 ? 'acerto' : 'acertos'} máx.) — Quase Milionários`,
      linkDestaque: linkBolao,
      texto:
        `Olá ${p.nomeDestinatario}!\n\n` +
        `O resultado do bolão "${p.poolName}" (${p.lotteryType} - ${p.drawReference}) foi registrado!\n\n` +
        `DEZENAS SORTEADAS:\n${p.drawnNumbersList.join(' - ')}\n\n` +
        `MAIOR PONTUAÇÃO DO BOLÃO: ${p.bestHitsCount} ${p.bestHitsCount === 1 ? 'acerto' : 'acertos'}\n` +
        prizeTxt +
        (p.resultNotes ? `OBSERVAÇÕES DO ORGANIZADOR: ${p.resultNotes}\n` : '') +
        `\nCONFERÊNCIA DOS JOGOS:\n${gamesTxt}\n\n` +
        `Participantes confirmados: ${p.totalParticipants} (${p.totalQuotas} cotas | ${brl(p.totalRaised)})\n` +
        `Veja os detalhes completos no site: ${linkBolao}`,
      html: `
        <p>Olá, <strong>${escapeHtml(p.nomeDestinatario)}</strong>!</p>
        <p>O resultado do bolão <strong>${escapeHtml(p.poolName)}</strong> (${escapeHtml(p.lotteryType)} • ${escapeHtml(p.drawReference)}) foi registrado:</p>

        ${prizeHtml}

        <div style="margin:14px 0;padding:14px 16px;border:1px solid #fde68a;background:#fffbeb;border-radius:10px">
          <div style="font-size:11px;font-weight:bold;text-transform:uppercase;color:#b45309;margin-bottom:8px">Dezenas Sorteadas • ${fmtDate(p.drawAt)}</div>
          <div>${drawnBallsHtml}</div>
          <p style="margin:10px 0 0 0;font-size:14px;color:#78350f">
            Maior pontuação do bolão: <strong>${p.bestHitsCount} ${p.bestHitsCount === 1 ? 'acerto' : 'acertos'}</strong>
          </p>
        </div>

        ${p.resultNotes ? `<div style="margin:12px 0;padding:10px 12px;border-left:4px solid #059669;background:#ecfdf5;font-size:13px;color:#065f46"><strong>Observações do organizador:</strong> ${escapeHtml(p.resultNotes)}</div>` : ''}

        <h3 style="margin:20px 0 8px 0;color:#065f46">Conferência dos Jogos (${p.games.length})</h3>
        <p style="margin:0 0 10px 0;font-size:12px;color:#64748b">Dezenas em <strong>verde com borda dourada</strong> foram acertadas no sorteio.</p>
        ${gamesHtml}

        <p style="margin-top:20px">
          <a href="${linkBolao}" style="display:inline-block;padding:10px 18px;background:#059669;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;font-size:13px">Ver conferência completa no site</a>
        </p>
      `,
    });
  }

  async enviarRecuperacaoSenha(p: {
    para: string;
    nome: string;
    token: string;
  }): Promise<void> {
    const link = `${this.frontendUrl}/redefinir-senha?token=${encodeURIComponent(p.token)}`;
    await this.enviar({
      para: p.para,
      assunto: '🔐 Redefinição de senha — Quase Milionários',
      linkDestaque: link,
      texto:
        `Olá ${p.nome}!\n\n` +
        `Recebemos uma solicitação para redefinir a senha da sua conta no Quase Milionários.\n\n` +
        `Acesse o link abaixo para criar uma nova senha (válido por 1 hora):\n${link}\n\n` +
        `Se você não solicitou esta alteração, pode ignorar este e-mail com segurança — sua senha atual continuará a mesma.`,
      html: `
        <p>Olá, <strong>${escapeHtml(p.nome)}</strong>!</p>
        <p>Recebemos uma solicitação para redefinir a senha da sua conta no <strong>Quase Milionários</strong>.</p>
        <p style="margin:22px 0">
          <a href="${link}" style="display:inline-block;padding:12px 22px;background:#059669;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:bold;font-size:14px">Criar nova senha</a>
        </p>
        <p style="font-size:12px;color:#475569">Ou copie e cole este link no navegador (válido por <strong>1 hora</strong>):</p>
        <p style="font-size:12px;word-break:break-all;color:#0f766e">${escapeHtml(link)}</p>
        <p style="margin-top:16px;font-size:12px;color:#64748b">Se você não solicitou a redefinição de senha, ignore este e-mail — sua senha atual não será alterada.</p>
      `,
    });
  }
}

const fmtBrl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});
function brl(valor: number): string {
  return fmtBrl.format(Number(valor ?? 0));
}

const fmtDateTime = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Sao_Paulo',
});
function fmtDate(d: Date): string {
  return fmtDateTime.format(d);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseFrom(from: string): { name: string; email: string } {
  const m = from.match(/^\s*"?([^"<]+?)"?\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1].trim(), email: m[2].trim() };
  return { name: 'Quase Milionários', email: from.trim() };
}
