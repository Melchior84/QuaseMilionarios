# Quase Milionários 🍀

Plataforma web completa para organização transparente de bolões de loteria entre amigos, desenvolvida por **Studios Melk**.

---

## Stack Tecnológica

- **Backend**: NestJS + TypeScript + Prisma ORM (`v6`) + MySQL
  - Banco principal do app: `DATABASE_URL` (`backend/prisma/schema.prisma`)
  - Banco compartilhado de contas (**Studios Melk Auth**): `AUTH_DATABASE_URL` (`backend/prisma/auth.prisma`, tabela `contas` com `argon2id`)
- **Frontend**: React 18 + Vite + TypeScript + Tailwind CSS + Lucide Icons + `qrcode.react`
- **E-mails**: Brevo API HTTPS (`BREVO_API_KEY`) com fallback Nodemailer SMTP e suporte a redirecionamento seguro em homologação (`MAIL_REDIRECT_TO`)
- **Deploy**: Railway (ambientes `homologacao` e `production` conectados às branches `homologacao` e `main`)

---

## Funcionalidades Implementadas

### 1. Página Principal Pública e Navegação
- **Página Inicial Pública (`/`)**: exibe estatísticas reais agregadas da plataforma (`GET /api/public/overview`, sem exposição de dados pessoais ou PIX), vitrine de bolões em andamento, passo a passo de funcionamento, pilares de segurança/auditoria e botão **Entrar** (`/login`) no canto superior direito.
- **Redirecionamento Inteligente**: links diretos de convite (ex.: `/boloes/<id>`) redirecionam visitantes deslogados para `/login?redirect=...` e retornam automaticamente ao bolão após o login.
- **Tema Claro e Escuro**: alternância instantânea persistida em `localStorage` (`qm_theme`) e sincronizada no banco (`AppUser.themePreference` + `contas.tema`).
- **Identidade Visual**: favicon de trevo de 4 folhas verde (`/favicon.svg`) e créditos **Desenvolvido por Studios Melk**.

### 2. Autenticação, Double Opt-in e Controle de Acesso
- **Studios Melk Auth (transparente ao usuário)**: integração nativa à tabela `contas` (`AUTH_DATABASE_URL`) com hashing **Argon2id** e compatibilidade de verificação com hashes `bcrypt`.
- **Login Social com Google**: integração via Google Identity Services (`GET /api/auth/config`, `POST /api/auth/google` com validação server-side via `google-auth-library`).
- **Double Opt-in (Verificação de E-mail)**: novos cadastros via senha nascem com `email_verificado = false`, recebem link de confirmação (`/confirmar-email?token=...`, token SHA-256 de uso único válido por 24h) e só conseguem efetuar login após confirmar a posse do e-mail (com reenvio em 1 clique).
- **Domínios de Confiança e Aprovação Manual**: e-mails de domínios cadastrados e ativos em `trusted_domains` entram como `APPROVED`; demais cadastros aguardam aprovação manual de um administrador (`PENDING`).
- **Perfis de Usuário**: `USER`, `ADMIN` e perfil acumulável **`AUDITOR`** (`isAuditor` ou `role = AUDITOR`).

### 3. Experiência do Participante (`/`, `/boloes/:id`, `/perfil`)
- **Cards de Bolões**: selos interativos no topo direito do card:
  - **Organizador** (dourado) para o criador do bolão;
  - **Participando / Participou** (verde esmeralda) com animação suave ao passar o mouse quando o usuário possui cota confirmada (altera automaticamente para **Participou** quando o bolão encerra).
- **Participação via PIX**:
  - Suporte a múltiplos bolões `OPEN` simultaneamente, regra de **Cota Única** ou **Múltiplas Cotas**, prazo limite de ingresso (`joinDeadlineAt`) e janela automática de **+1h** para confirmação do PIX (participações `PENDING` vencidas expiram automaticamente para `EXPIRED`).
  - **QR Code PIX** gerado automaticamente no frontend a partir do código PIX Copia e Cola, com upload opcional de comprovante (máx. 500 KB).
  - **Lista Oficial**: exibe apenas participantes com pagamento **confirmado manualmente**, sempre em **ordem alfabética** pelo nome de exibição (`displayName || name`).
  - **Números Escolhidos**: ocultos para participantes enquanto o bolão está `OPEN` (permitindo rascunhos/testes do organizador) e exibidos automaticamente no card **Números Escolhidos** ao lado dos participantes confirmados assim que o bolão é fechado (`CLOSED`/`FINISHED`), com destaque automático de acertos após o resultado.
- **Meu Perfil (`/perfil`)**: edição de Nome de Exibição (preservando nome original de cadastro), CPF validado, Celular/WhatsApp, Tema Claro/Escuro e opção para **habilitar/desabilitar o recebimento de e-mails dos bolões** (`receiveEmails`).

### 4. Rateio de Custos Operacionais (Sem Fins Lucrativos)
- Na criação/edição do bolão, o organizador define se há **Rateio de Custos Operacionais** (`hasServiceFee`), o valor por cota (`serviceFee`) e o modo de exibição (`showServiceFeeToParticipants`) — destinado exclusivamente a cobrir despesas operacionais diretas (servidor, domínio, deslocamento até a casa lotérica, comunicação e eventuais taxas bancárias):
  - **Embutido**: participante visualiza e paga unicamente `Cota do Jogo + Rateio de Custos`.
  - **Transparente**: participante vê a composição clara `Cota do Jogo + Rateio de Custos` nos cards, página do bolão, tela de pagamento PIX, convite, e-mail e em **Minhas cotas neste bolão**, e precisa marcar ciência obrigatória antes da liberação do QR Code PIX.
- **Prova Auditável do Aceite**: o backend valida `serviceFeeAcknowledged = true` e grava `serviceFeeApplied`, `serviceFeeAcknowledged` e `serviceFeeAcknowledgedAt` em `pool_participations` (registrados automaticamente em `audit_logs`).
- **Arrecadado Líquido**: no Painel do Participante e nos e-mails dos participantes, o valor **Arrecadado (Confirmado)** considera exclusivamente o valor das cotas destinadas aos jogos (sem o rateio de custos).

### 5. Painel Exclusivo de Organização (`/organizacao`)
Central dedicada a administradores, separada da tela pública do bolão:
- Abertura, edição, fechamento (sem envio automático de e-mail, permitindo cadastrar os jogos antes de enviar o resumo) e exclusão de bolões.
- **Contabilidade do Bolão**: cards de **Arrecadado (Cotas)**, **Rateio de Custos** (quando ativo), **Total Gasto nos Jogos** e **Saldo do Caixa** (**Sobrou**, **Faltou** ou **Caixa Zerado**), também enviados no e-mail do organizador.
- **Gerador de Convite para Divulgação** (recolhível/expansível): gera textos formatados compatíveis com WhatsApp nos modos **Formal** e **Engraçado** (3 variações), com cópia em 1 clique e botão **Abrir no WhatsApp**.
- **Participantes**: lista oficial detalhada em ordem alfabética (contatos, cotas, valores).
- **Pagamentos**: conferência manual de PIX, visualização autenticada de comprovantes, confirmação, recusa e reversão.
- **Jogos**: cadastro, edição e exclusão com validação de volante (`[numberRangeMin, numberRangeMax]`), quantidade mín/máx de dezenas, cálculo combinatório automático `C(n, min) × betPrice` e ordenação automática da maior quantidade de dezenas para a menor (no site e nos e-mails).
- **Bilhetes**: upload seguro (máx. 500 KB), visualização autenticada e exclusão.
- **Resultado**: registro com validação obrigatória do volante e da quantidade exata de números sorteados da modalidade (`drawnNumbersCount`), conferência automática de acertos e disparo de e-mail de resultado.

### 6. Administração (`/admin`) e Auditoria (`/auditoria`)
- **Administração (`/admin`)**: gestão de pagamentos pendentes, aprovação/gestão de usuários e perfis (`ADMIN` / `AUDITOR`), **Domínios de Confiança** e CRUD completo de **Tipos de Jogos** (preço da aposta simples, mín/máx dezenas, range do volante e quantidade de números sorteados).
- **Auditoria (`/auditoria`)**: trilha automática (`audit_logs`) via Prisma `$extends` + `AsyncLocalStorage` registrando todas as operações `CREATE`, `UPDATE` e `DELETE` com ator, data/hora e diff (`previousData`, `newData`, `changedFields`), acessível exclusivamente a usuários com perfil `Auditor`.

### 7. Segurança
- **Uploads Protegidos por JWT (`GET /api/uploads/:type/:filename`)**: sem exposição pública de `/uploads`; comprovantes PIX restritos ao próprio participante, `ADMIN` ou `AUDITOR`, com proteção anti-path-traversal e `X-Content-Type-Options: nosniff`.
- **Multer `^2.x` + Magic Bytes + Limite de 500 KB**: validação estrita de extensão + MIME (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.pdf`) e assinatura binária real do arquivo com remoção imediata do disco em caso de arquivo inválido.
- **JWT Obrigatório**: o backend recusa iniciar caso `JWT_SECRET` não esteja definido ou possua menos de 32 caracteres.
- **Rate Limiting (`@nestjs/throttler`)**: 60 req/min global por IP (com `trust proxy`), limites estritos em login (8/min), cadastro (5/min), Google auth (10/min), reenvio de verificação (3/min) e uploads (10–15/min), mantendo `/api/health` isento.

---

## Como rodar localmente

> **Windows / PowerShell**: caso a política de execução bloqueie scripts `.ps1`, use `npm.cmd` e `npx.cmd` no lugar de `npm` e `npx`.

### 1. Backend (`backend/`)
```powershell
cd backend
copy .env.example .env
# Configure DATABASE_URL, AUTH_DATABASE_URL, JWT_SECRET (mín. 32 chars) e opcionais (GOOGLE_CLIENT_ID, BREVO_API_KEY, MAIL_REDIRECT_TO)

npm.cmd install
npm.cmd run prisma:generate
npm.cmd run prisma:push
npm.cmd run start:dev
```

### 2. Frontend (`frontend/`)
```powershell
cd frontend
copy .env.example .env
npm.cmd install
npm.cmd run dev
```

A API roda em `http://localhost:3001/api` e o frontend em `http://localhost:5173`.

---

## Variáveis de Ambiente Principais (`backend/.env`)

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `DATABASE_URL` | Sim | Conexão MySQL do banco principal do app |
| `AUTH_DATABASE_URL` | Sim | Conexão MySQL do banco compartilhado de contas (`contas`) |
| `JWT_SECRET` | Sim | Chave secreta JWT (**mínimo 32 caracteres**) |
| `JWT_EXPIRES_IN` | Não | Expiração do token (padrão `7d`) |
| `FRONTEND_URL` | Sim (prod) | Origem(ns) liberada(s) no CORS e base de links nos e-mails |
| `ADMIN_EMAILS` | Não | E-mails promovidos automaticamente a `ADMIN` no primeiro acesso |
| `GOOGLE_CLIENT_ID` | Não | Client ID OAuth 2.0 do Google para ativar o botão de login social |
| `UPLOADS_DIR` | Não | Diretório persistente de uploads (no Railway: `/app/uploads`) |
| `BREVO_API_KEY` | Não | Chave API transacional da Brevo (recomendado no Railway) |
| `SMTP_FROM` | Não | Remetente dos e-mails (ex.: `Quase Milionários <no-reply@quasemilionarios.com.br>`) |
| `MAIL_REDIRECT_TO` | Não | **Ideal para homologação**: redireciona 100% dos e-mails para um único endereço de teste |

---

## Fluxo de Branches e Deploy

- **`homologacao`**: branch de integração, validação e testes (`www.hmg.quasemilionarios.com.br`).
- **`main`**: branch principal estável de produção (`www.quasemilionarios.com.br`).

Todas as alterações devem ser validadas em `homologacao` antes de promovidas para `main`.

---

## Documentação e Diretrizes

Toda a documentação técnica e governança está em [`docs/`](./docs/README.md):
- [Plano de Implementação](./docs/implementation-plan.md)
- [Diretrizes do Projeto](./docs/project-guidelines.md)
- [Diretrizes e Plano de Testes](./docs/testing-guidelines.md)
- [Guia de Deploy no Railway](./docs/railway-deploy.md)
