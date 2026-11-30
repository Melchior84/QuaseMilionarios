import { Link } from 'react-router-dom';
import { ArrowLeft, Clover, ShieldCheck } from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';

export function PrivacyTermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link to="/" className="group flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-md shadow-brand-500/20 dark:from-brand-400 dark:to-brand-600 dark:text-slate-950">
              <Clover className="h-5 w-5 stroke-[2.4]" />
            </div>
            <span className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              Quase{' '}
              <span className="text-brand-600 dark:text-brand-400">
                Milionários
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8 flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
              Política de Privacidade e Termos de Uso
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Última atualização: Novembro de 2026 • Em conformidade com a LGPD
              (Lei nº 13.709/2018)
            </p>
          </div>
        </div>

        <div className="space-y-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/75">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              1. Natureza da Plataforma e Restrição de Idade (+18)
            </h2>
            <p className="mt-2">
              O <strong>Quase Milionários</strong> (desenvolvido por{' '}
              <strong>Studios Melk</strong>) é uma ferramenta privada de
              organização, transparência e conferência de bolões de loteria
              entre amigos e convidados. A plataforma não é uma casa de apostas
              nem realiza sorteios próprios: todas as apostas são registradas
              presencialmente em casas lotéricas oficiais da Caixa Econômica
              Federal.
            </p>
            <p className="mt-2 font-semibold text-rose-700 dark:text-rose-300">
              A participação é estritamente proibida para menores de 18 anos.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/75">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              2. Rateio de Custos Operacionais
            </h2>
            <p className="mt-2">
              Além do valor destinado integralmente às apostas oficiais, poderá
              ser acrescida uma pequena contribuição para rateio de custos
              operacionais da plataforma e da logística do bolão. Esse valor não
              possui fins lucrativos e serve exclusivamente para cobrir despesas
              como:
            </p>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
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
            <p className="mt-2.5 font-semibold text-slate-800 dark:text-slate-200">
              O valor exato do rateio por cota é sempre informado de forma
              separada e transparente antes da confirmação da participação.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/75">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              3. Carteira de Prêmios, Créditos, Saques PIX e Acertos entre
              Organizadores
            </h2>
            <p className="mt-2">
              A funcionalidade <strong>Carteira</strong> é exclusivamente um{' '}
              <strong>controle contábil interno entre amigos</strong> para
              acompanhamento de prêmios recebidos e estornos por arrependimento.
              A plataforma <strong>não é uma instituição financeira</strong>,
              não opera contas de pagamento nem realiza custódia bancária
              automatizada: todas as movimentações financeiras ocorrem via PIX
              diretamente entre participantes e organizadores.
            </p>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
              <li>
                <strong>Uso de créditos em novos bolões:</strong> saldos
                disponíveis na Carteira (provenientes de prêmios ainda não
                sacados ou de estornos) podem ser usados para abater total ou
                parcialmente novas cotas, com cálculo automático de eventual
                diferença via PIX.
              </li>
              <li>
                <strong>Solicitação de saque via PIX:</strong> o participante
                pode solicitar o saque do saldo disponível diretamente na
                Carteira; o valor fica reservado até a transferência manual pelo
                organizador responsável.
              </li>
              <li>
                <strong>Acertos entre organizadores:</strong> quando um crédito
                oriundo de um bolão de um organizador é usado em um bolão de
                outro organizador, o sistema registra o repasse interno entre
                eles para total transparência.
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/75">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              4. Direito ao Arrependimento e Limite de Reingresso
            </h2>
            <p className="mt-2">
              O participante com pagamento <strong>confirmado</strong> em um
              bolão ainda <strong>aberto</strong> pode exercer o direito ao
              arrependimento desde que atenda simultaneamente às duas regras
              abaixo:
            </p>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
              <li>
                Solicitar a desistência em até <strong>72 horas</strong> a
                partir do momento em que clicou em &ldquo;Já fiz o PIX&rdquo;;
              </li>
              <li>
                Solicitar com <strong>mais de 24 horas de antecedência</strong>{' '}
                em relação ao horário limite de fechamento do bolão.
              </li>
            </ul>
            <p className="mt-2.5">
              Ao confirmar a desistência, o participante sai da lista oficial do
              bolão e o valor pago retorna imediatamente como{' '}
              <strong>crédito na sua Carteira</strong> (disponível para uso em
              outros bolões ou solicitação de saque via PIX).
            </p>
            <p className="mt-2 font-semibold text-rose-700 dark:text-rose-300">
              Regra anti-abuso: na 2ª solicitação de arrependimento para o mesmo
              bolão, o participante fica impedido de retornar a esse bolão (nem
              via PIX, nem utilizando créditos da carteira).
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/75">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              5. Dados Pessoais Coletados e Finalidades (LGPD)
            </h2>
            <p className="mt-2">
              Coletamos apenas os dados estritamente necessários para a
              organização segura dos bolões:
            </p>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
              <li>
                <strong>Nome completo, nome de exibição e e-mail:</strong>{' '}
                identificação na lista oficial de participantes, autenticação,
                confirmação de e-mail e envio de resumos/resultados dos bolões.
              </li>
              <li>
                <strong>
                  CPF, WhatsApp e Chave PIX (opcionais, em Meu Perfil):
                </strong>{' '}
                facilitar a conferência de pagamentos PIX, contato rápido pelo
                organizador e transferência segura de prêmios ou saques.
              </li>
              <li>
                <strong>Comprovantes PIX:</strong> conferência manual de
                pagamento pelo organizador. Os arquivos são armazenados de forma
                privada e acessíveis apenas mediante autenticação.
              </li>
              <li>
                <strong>Canal de Feedback e Chamados:</strong> mensagens,
                relatos de bugs, sugestões e histórico de respostas trocadas com
                os administradores para atendimento e melhoria da plataforma.
              </li>
              <li>
                <strong>Registros de aceite e auditoria:</strong> data/hora da
                declaração de maioridade (+18), ciência do rateio de custos e
                trilha de auditoria de ações críticas (incluindo movimentações
                financeiras, créditos, saques e arrependimentos), com
                mascaramento automático de CPF, WhatsApp e Chave PIX nos logs.
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/75">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              6. Compartilhamento com Operadores de Infraestrutura
            </h2>
            <p className="mt-2">
              Não vendemos nem compartilhamos seus dados pessoais com terceiros
              para fins comerciais ou publicitários. Para funcionamento técnico
              da plataforma, utilizamos operadores essenciais de infraestrutura:
            </p>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
              <li>
                <strong>Railway:</strong> hospedagem da aplicação e do banco de
                dados;
              </li>
              <li>
                <strong>Brevo:</strong> disparo de e-mails transacionais
                (confirmação de e-mail, recuperação de senha, resumos e
                resultados dos bolões);
              </li>
              <li>
                <strong>Google (opcional):</strong> validação de identidade caso
                você opte por entrar usando sua conta Google.
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/75">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              7. Segurança, Retenção e Encerramento de Conta
            </h2>
            <p className="mt-2">
              Adotamos boas práticas técnicas de segurança, incluindo
              criptografia de senhas com Argon2id, sessão protegida por cookie{' '}
              <strong>HttpOnly</strong> com proteção anti-CSRF, tokens
              temporários com hash SHA-256, cabeçalhos de segurança HTTP,
              proteção contra força bruta e acesso autenticado a comprovantes e
              bilhetes.
            </p>
            <p className="mt-2">
              Você pode encerrar seu vínculo definitivamente a qualquer momento
              em <strong>Meu Perfil → Encerrar minha conta</strong>. Ao fazê-lo,
              seus dados pessoais (nome, e-mail, CPF, WhatsApp e Chave PIX —
              inclusive em solicitações históricas de saque) são anonimizados
              permanentemente no cadastro e nos registros de auditoria. Apenas o
              histórico quantitativo de participações passadas nos bolões
              permanece preservado de forma anônima (&quot;Usuário
              removido&quot;) para fins de prestação de contas e integridade
              financeira do grupo (Art. 16 da LGPD).
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/75">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              8. Seus Direitos como Titular e Canal de Contato (DPO)
            </h2>
            <p className="mt-2">
              Nos termos do Art. 18 da LGPD, você tem direito a confirmar a
              existência de tratamento, acessar, corrigir, exportar todos os
              seus dados em formato JSON (perfil, participações, créditos,
              saques e feedbacks, em{' '}
              <strong>Meu Perfil → Baixar meus dados</strong>), desativar o
              recebimento de e-mails dos bolões ou solicitar a
              eliminação/anonimização definitiva dos seus dados pessoais.
            </p>
            <p className="mt-2">
              Para dúvidas, solicitações ou exercício de direitos relacionados à
              privacidade, entre em contato com o responsável pelo tratamento de
              dados (<strong>Studios Melk</strong>) pelo e-mail:{' '}
              <a
                href="mailto:contato@quasemilionarios.com.br"
                className="font-semibold text-brand-600 hover:underline dark:text-brand-400"
              >
                contato@quasemilionarios.com.br
              </a>
              .
            </p>
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white/80 py-6 dark:border-slate-900 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-2 px-4 text-center text-xs text-slate-500 sm:flex-row sm:px-6 sm:text-left">
          <p className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span className="inline-flex items-center rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
              18+
            </span>
            <span>Quase Milionários — Proibido para menores de 18 anos.</span>
          </p>
          <p>
            Desenvolvido por{' '}
            <span className="font-semibold text-brand-600 dark:text-brand-400">
              Studios Melk
            </span>
          </p>
        </div>
      </footer>
    </div>
  );
}
