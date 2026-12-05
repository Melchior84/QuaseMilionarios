# Plano de Implementação — Quase Milionários

Site para organização de bolões de loteria entre amigos, desenvolvido com **NestJS + Prisma + MySQL + React + Tailwind CSS**, integrado ao **Studios Melk Auth** (`AUTH_DATABASE_URL`) e com créditos **Studios Melk**.

---

## 1. Estrutura do Projeto

```text
QuaseMilionarios/
├── docs/                     # Repositório de documentação, planos e diretrizes
│   ├── README.md
│   ├── implementation-plan.md
│   ├── project-guidelines.md
│   └── testing-guidelines.md
├── backend/                  # API NestJS + Prisma (MySQL)
│   ├── prisma/
│   │   ├── schema.prisma     # Banco principal do app (DATABASE_URL)
│   │   └── auth.prisma       # Banco Studios Melk Auth (AUTH_DATABASE_URL)
│   ├── src/
│   │   ├── auth/             # Login, cadastro no Studios Melk Auth, JWT e verificação de aprovação
│   │   ├── common/           # Guards, decorators e configuração de uploads (Multer)
│   │   ├── prisma/           # PrismaService (app) e AuthPrismaService (auth)
│   │   ├── users/            # Perfil local, aprovação/recusa de cadastros, promoção a admin
│   │   ├── trusted-domains/  # CRUD de domínios de confiança (autoaprovação)
│   │   ├── pools/            # CRUD de bolões, jogos/dezenas e anexos de bilhetes
│   │   └── participations/   # Solicitação de cotas, upload de comprovante e confirmação manual
│   └── .env.example
└── frontend/                 # SPA React + Vite + TypeScript + Tailwind CSS
    └── src/
        ├── pages/            # AuthPage, PendingApprovalPage, PoolsPage, PoolDetailPage, AdminPage
        ├── components/       # Layout (créditos Studios Melk), PixQrCard, PoolFormModal
        ├── contexts/         # AuthContext
        ├── services/         # Cliente HTTP (Axios)
        ├── types/            # Contratos TypeScript da API
        └── utils/            # Formatadores e metadados de status
```

---

## 2. Modelagem de Dados (Prisma + MySQL)

### 2.1 Banco Studios Melk Auth (`backend/prisma/auth.prisma` → `AUTH_DATABASE_URL`)
Cliente Prisma dedicado (`generated/auth-client`) mapeado diretamente à tabela compartilhada `contas` do Studios Melk Auth (`id`, `nome`, `nome_exibicao`, `email`, `senha_hash`, `ativo`, `email_verificado`, `deve_trocar_senha`, `tema`, `criado_em`, `atualizado_em`), sincronizando também `nome_exibicao` e `tema` (`claro`/`escuro`).

### 2.2 Banco do App (`backend/prisma/schema.prisma` → `DATABASE_URL`)
- **`AppUser` (`app_users`)**: vínculo local do usuário (`authUserId`, `name` original preservado, `displayName` opcional para exibição no site e e-mails, `email`, `cpf`, `whatsappPhone`, `role: ADMIN | USER`, `approvalStatus: APPROVED | PENDING | REJECTED`, `themePreference: DARK | LIGHT`, `approvedById`, `approvedAt`).
- **`TrustedDomain` (`trusted_domains`)**: domínios de e-mail confiáveis (`id`, `domain` único, `description`, `active`). Se o domínio do e-mail estiver ativo aqui, o cadastro é aprovado automaticamente; caso contrário, entra como `PENDING` para aprovação manual de um admin.
- **`Pool` (`pools`)**:
  - `id`, `name`, `lotteryType`, `drawReference`, `drawAt`, `joinDeadlineAt` (data/hora limite para ingresso), `allowMultipleQuotas` (`Boolean` — cota única ou múltiplas cotas), `prizeAmount` (`Decimal(14,2)`), `quotaPrice` (`Decimal(10,2)`), `pixPayload` (código PIX Copia e Cola), `pixReceiverName`, `description`, `status` (`OPEN | CLOSED | FINISHED | CANCELLED`), `createdById`.
  - Múltiplos bolões podem ficar `OPEN` simultaneamente.
- **`PoolParticipation` (`pool_participations`)**:
  - `id`, `poolId`, `userId`, `quotas` (≥ 1; limitado a 1 quando `allowMultipleQuotas = false`), `totalAmount` (`Decimal(10,2)`), `receiptUrl` (opcional), `notes`, `paymentStatus` (`PENDING | CONFIRMED | REJECTED | EXPIRED`), `confirmedById`, `confirmedAt`.
  - **Regra crítica**: somente participações com `paymentStatus = CONFIRMED` aparecem na lista pública oficial de participantes do bolão. Pagamentos `PENDING` não confirmados até **1 hora após `joinDeadlineAt`** são automaticamente marcados como `EXPIRED`.
- **`PoolGame` (`pool_games`)**: jogos/dezenas apostadas no bolão (`id`, `poolId`, `label`, `numbers`).
- **`PoolTicket` (`pool_tickets`)**: anexos de bilhetes do bolão (`id`, `poolId`, `title`, `fileUrl`, `mimeType`).
- **`LotteryGameType` (`lottery_game_types`)**: catálogo administrável de tipos de jogos (`id`, `name`, `betPrice`, `minNumbers`, `maxNumbers`, `description`, `active`), pré-populado com loterias consagradas e extensível para especiais (ex.: Mega da Virada, Quina Friday, Loteca Especial).
- **Resultado do Bolão (`Pool.drawnNumbers`, `resultNotes`, `resultRecordedAt`)**: permite ao administrador registrar as dezenas sorteadas, conferir automaticamente os acertos de cada jogo e disparar e-mail de resultado.
- **`AuditLog` (`audit_logs`) + Perfil `Auditor` (`AppUser.isAuditor` / `UserRole.AUDITOR`)**: trilha automática de auditoria via extensão do Prisma (`$extends`) + `AsyncLocalStorage` capturando todas as operações `CREATE`, `UPDATE` e `DELETE` em todas as tabelas com data/hora, ator, valores anteriores, novos valores e diff campo a campo. Página `/auditoria` acessível exclusivamente a auditores.

---

## 3. Fluxos Principais

1. **Cadastro / Login + Domínios de Confiança**
   - Usuário entra com conta existente do **Studios Melk Auth** ou cria uma nova conta.
   - No primeiro acesso ao **Quase Milionários**, o backend verifica se é o primeiro usuário / consta em `ADMIN_EMAILS` (entra como `ADMIN` + `APPROVED`) ou se o domínio do e-mail está ativo em `TrustedDomain` (`APPROVED`). Caso contrário, entra como `PENDING`.
2. **Gestão de Bolões (Admin)**
   - Criar, editar, alterar status e excluir múltiplos bolões ativos simultaneamente.
   - Cadastrar jogos/dezenas apostadas e anexar fotos/PDFs dos bilhetes registrados.
3. **Participação e Pagamento via PIX**
   - Participante aprovado escolhe o bolão e a quantidade de cotas (1 ou mais).
   - O sistema gera o **QR Code PIX automaticamente** a partir do código PIX Copia e Cola cadastrado e exibe botão para copiar o código e o valor total.
   - Participante envia a solicitação com comprovante opcional (imagem ou PDF).
   - Admin confere e confirma manualmente o pagamento — somente após a confirmação o participante aparece na lista oficial do bolão.
4. **Painel Admin**
   - **Pagamentos Pendentes**: fila unificada entre todos os bolões com visualização do comprovante.
   - **Usuários & Aprovações**: aprovação/recusa de cadastros fora de domínios confiáveis e gestão de perfil `ADMIN`/`USER`.
   - **Domínios de Confiança**: cadastro, pausa/ativação e remoção de domínios.

---

## 4. Histórico do Plano
| Data | Versão | Descrição |
| --- | --- | --- |
| 2026-11-27 | 1.0 | Criação inicial da arquitetura, implementação do MVP e validação de builds. |
| 2026-11-27 | 1.1 | Adicionada versão clara (Light/Dark Mode) com persistência de preferência de tema por usuário (`theme_preference` + `PATCH /api/auth/preferences` + `localStorage`). |
| 2026-11-27 | 1.2 | Adicionadas regras de cota única vs múltiplas cotas (`allow_multiple_quotas`), data/hora limite para ingresso (`join_deadline_at`) e expiração automática de pagamentos não confirmados após 1h do fechamento (`EXPIRED`). |
| 2026-11-27 | 1.3 | Criada página de Perfil (`/perfil`) com CPF, Celular/WhatsApp e nome de exibição (mantendo o nome de cadastro), ordenação alfabética da lista oficial de participantes e exibição condicional de Bilhetes Registrados. |
| 2026-11-27 | 1.4 | Adicionada configuração de deploy no Railway (`backend/railway.json`, `frontend/railway.json`, endpoint `/api/health`, suporte a `UPLOADS_DIR` e guia `docs/railway-deploy.md`). |
| 2026-11-27 | 1.5 | Adicionado módulo de e-mails (`MailModule` — Brevo API + SMTP/Nodemailer) com envio automático ao fechar o bolão para participantes confirmados e organizadores + botão de reenvio manual. |
| 2026-11-27 | 1.6 | Adicionado painel exclusivo de admin para cadastro de Tipos de Jogos (`lottery_game_types`), registro de resultado do sorteio com conferência automática de acertos por jogo e disparo de e-mail de resultado. |
| 2026-11-27 | 1.7 | Adicionada validação de intervalo mín/máx de dezenas por tipo de loteria e cálculo automático de combinações `C(n, k) × valor_aposta_simples` (ex.: 12 dezenas na Mega-Sena = 924 × R$ 6,00 = R$ 5.544,00) ao cadastrar jogos. |
| 2026-11-27 | 1.8 | Adicionado intervalo de números do volante (`number_range_min`, `number_range_max`, ex.: 01 a 60 na Mega-Sena) em `lottery_game_types` e edição de jogos cadastrados (`PATCH /api/pools/:id/games/:gameId`). |
| 2026-11-27 | 1.9 | Implementado perfil acumulável `Auditor` (`is_auditor` / `AUDITOR`), auditoria automática de todas as tabelas (`audit_logs`) e página exclusiva `/auditoria`. |
| 2026-11-27 | 1.10 | Removido serving público de `/uploads`; comprovantes e bilhetes agora são servidos exclusivamente via `GET /api/uploads/:type/:filename` autenticado (`JwtAuthGuard` + `ApprovedUserGuard`) com controle de acesso por proprietário/admin/auditor para comprovantes. |
| 2026-11-29 | 1.11 | Implementado uso de **Créditos de Prêmios** em novos bolões (`pool_participations.prize_credit_used` + tabela `prize_credit_usages`), endpoint `GET /api/participations/my-prize-credits`, alocação FIFO no backend com cálculo automático do PIX restante, devolução automática em recusas/expirações, e exibição completa ao participante (`PoolDetailPage`/`PixQrCard`) e ao organizador (`AdminPage` e `OrganizationPage`). |
| 2026-11-29 | 1.12 | Implementada **Carteira de Prêmios & Saques** (Opção 1): tabela `prize_withdrawal_requests` (`PrizeWithdrawalRequest`, enum `WithdrawalStatus`), módulo `WalletModule` (`/api/wallet/me`, `/api/wallet/withdrawals`, `/api/wallet/admin/withdrawals`), reserva automática de saldo em saques pendentes, página `/carteira` (`WalletPage.tsx`) com extrato cronológico e solicitação/cancelamento de saque PIX, e aba **Saques** em `AdminPage.tsx` integrada ao controle de repasse (`prizePaidAt`). |
| 2026-11-29 | 1.13 | Implementado controle de **Acertos entre Organizadores** para créditos cruzados (`prize_credit_usages.settled_at` / `settled_by_id`), endpoints `GET /api/wallet/admin/settlements`, `PATCH /api/wallet/admin/settlements/:id/settle` e `PATCH /api/wallet/admin/settlements/settle-pair`, avisos de repasse em **Admin/Organização → Pagamentos** e **Organização → Resultado**, e aba **Acertos** em `AdminPage.tsx` com consolidação por par e cópia da chave PIX do organizador recebedor. |
| 2026-11-29 | 1.14 | Hardening de segurança financeira: adicionado lock transacional `SELECT ... FOR UPDATE` em `app_users` via `prisma.$transaction` nas mutações de saldo de créditos (`ParticipationsService.create` e `updateStatus`) e solicitações de saque (`WalletService.createWithdrawalRequest`), eliminando race conditions/double-spend; registradas tabelas `prize_credit_usages` e `prize_withdrawal_requests` na auditoria automática (`PrismaService` + labels em `AuditPage.tsx`). |
| 2026-11-29 | 1.15 | Hardening HTTP e de sessão: instalados `helmet` e `cookie-parser` em `main.ts`, CORS restritivo em produção (bloqueia cross-origin sem `FRONTEND_URL`), `enableShutdownHooks()`, bloqueio de `mustChangePassword` no backend (`JwtStrategy` + `ApprovedUserGuard`), e migração do JWT para cookie `HttpOnly` (`qm_access_token`) com endpoint `POST /api/auth/logout` e `withCredentials: true` no frontend (sem armazenar token em `localStorage`). |
| 2026-11-29 | 1.16 | Hardening adicional de segurança: atualizado `multer` (`npm audit fix` eliminando CVEs de DoS), implementada proteção anti-CSRF exigindo header `X-Requested-With: XMLHttpRequest` em requisições mutáveis autenticadas por cookie (`main.ts` + `api.ts`), removido `accessToken` do corpo JSON em `AuthController`, adicionados DTOs validados em `UsersController` e bloqueio de download de bilhetes de bolões `OPEN` para participantes comuns em `UploadsController`. |
| 2026-11-30 | 1.17 | Implementado **Direito ao Arrependimento**: novo status `PaymentStatus.REFUNDED` e campos `refunded_at`, `refund_reason`, `refund_credit_amount` e `refund_credit_paid_at` em `pool_participations`, endpoint `POST /api/participations/:id/withdraw-regret` (transacional com lock `FOR UPDATE`, validando cumulativamente janela de até 72h após `createdAt` e antecedência > 24h antes de `joinDeadlineAt`), integração automática do crédito na Carteira/Saques/Acertos entre Organizadores (`ParticipationsService` + `WalletService`) e UI em `PoolDetailPage`, `WalletPage` e `OrganizationPage`. |
| 2026-11-30 | 1.18 | Auditoria individual de alocações de crédito: `ParticipationsService.create()` agora grava cada `tx.prizeCreditUsage.create(...)` explicitamente dentro da transação (em vez de nested create), garantindo registro `CREATE` individual em `audit_logs` (`prize_credit_usages`) para 100% das movimentações financeiras. |
| 2026-11-30 | 1.19 | Corrigido `Proxy` em `PrismaService` para encaminhar `$transaction` ao cliente Prisma estendido (`extended.$transaction`), garantindo que todas as operações executadas dentro de transações (`withdrawByRegret`, `create`, `updateStatus`, `createWithdrawalRequest`) disparem os hooks automáticos de `audit_logs`. |
| 2026-12-02 | 1.20 | Invertido o fluxo de participação PIX ("Reservar Cota → Depois exibir QR Code PIX") em `PoolDetailPage`, adicionado endpoint `PATCH /api/participations/:id/receipt` para anexar/trocar comprovante em participações `PENDING`, e criada inclusão manual de participante pelo organizador (`POST /api/pools/:poolId/participations/manual` + formulário "+ Incluir Participante" em `OrganizationPage`). |
| 2026-12-02 | 1.21 | Corrigido envio de e-mails em `PoolsService.sendClosingEmails` e `sendResultEmails` para destinar o e-mail `[Organizador]` (e cópia de resultado) exclusivamente ao organizador criador do bolão (`pool.createdBy`), sem disparar para todos os usuários com papel `ADMIN`. Estabilizado layout do cabeçalho de atualização automática em `OrganizationPage` e `AdminPage`. |
| 2026-12-02 | 1.22 | Adicionada ferramenta transacional de mesclagem de contas duplicadas (`POST /api/users/merge` em `UsersController`/`UsersService`), validação de CPF único entre contas ativas em `AuthService.updateProfile` (com dica mascarada do e-mail original), detecção automática de possíveis duplicados + UI de mesclagem em `AdminPage` e aviso anti-duplicidade na tela de cadastro (`AuthPage`). |
| 2026-12-02 | 1.23 | Criada a **Central de Resultados** (`DrawResult` / tabela `draw_results`, `DrawResultsModule` com `GET/POST/PATCH/DELETE /api/results` e página `ResultsCenterPage` em `/resultados`). Resultados lançados na Central são consumidos automaticamente por todos os bolões correspondentes (mesmo `lotteryType` + `drawKey` normalizado), com sincronização bidirecional ao registrar resultado em `OrganizationPage`. |
| 2026-12-03 | 1.24 | Adicionado papel `ORGANIZER` ao enum `UserRole` (`USER`, `ORGANIZER`, `ADMIN`, `AUDITOR`), separando Organizadores de Administradores: `ORGANIZER` acessa `/organizacao` e gerencia integralmente apenas os próprios bolões (`ensureCanManagePool` + validação de ownership em `PoolsService`, `ParticipationsService` e `UploadsController`), enquanto `ADMIN` mantém controle total da plataforma (`/admin`, gestão de usuários, domínios, tipos de jogos, Central de Resultados, saques e acertos). |
| 2026-12-03 | 1.25 | Adicionado endpoint exclusivo de admin `PATCH /api/pools/:id/admin-status` (`AdminRewindPoolStatusDto` + `PoolsService.adminSetPoolStatus`) e nova aba **Bolões (Linha do Tempo)** em `AdminPage`, permitindo visualizar os 5 estágios do bolão em stepper clicável e retroceder o status (com atalhos `+15/+30/+60 min` ao reabrir inscrições, proteção contra reabertura se houver crédito/saque na carteira e trilha completa em `audit_logs`). |
| 2026-12-03 | 1.26 | Implementado sistema de **Grupos / Setores** (`PoolGroup`, `UserGroup` N:N e `Pool.groupId` opcional): criado `GroupsModule` (`/api/groups`), semente automática dos grupos `Infor`, `Intec` e `Colaboradores`, aprovação de usuários com seleção obrigatória de grupo (`PATCH /api/users/:id/approve` + `PATCH /api/users/:id/groups`), seleção de grupo no cadastro/edição de bolões (`PoolFormModal` com opção `Todos`), isolamento de visualização/participação em `PoolsService`/`ParticipationsService` e preservação da **Central de Resultados** pública para todos (filtrando apenas `linkedPools` por grupo). |
| 2026-12-04 | 1.27 | Evoluído vínculo de grupos em bolões para relação N:N (`PoolAllowedGroup` / `pool_allowed_groups` + `groupIds?: string[]` em `CreatePoolDto`/`UpdatePoolDto`), permitindo que cada bolão seja aberto a **Todos os grupos**, a **somente 1 grupo** ou a **múltiplos grupos selecionados** em `PoolFormModal`. |
| 2026-12-04 | 1.28 | Adicionado endpoint público `GET /api/public/lottery-news` (`PoolsService.getLotteryNews` com consumo de Google News RSS pt-BR para Mega-Sena / Loterias Caixa, cache em memória de 30 min e fallback silencioso) e componente temático `LotteryNewsSection` exibindo as 3 notícias mais recentes nas 5 capas (Home clássica e temáticas sazonais). |
| 2026-12-04 | 1.29 | Implementados **Bolões Multi-Concurso (Série / Teimosinha)** com arrecadação única: nova tabela `pool_draws` (`PoolDraw`, `PoolDrawStatus`, `DrawPrizeDestination`) auditada em `PrismaService` e `AuditPage`, vínculo opcional `drawId` em `PoolGame` e `PoolTicket`, endpoints `POST/PATCH/DELETE /api/pools/:id/draws` e `POST /api/pools/:id/draws/:drawId/copy-games` (Teimosinha), saldo livre com suporte a reinvestimento de prêmios intermediários (`REINVEST`) ou liberação para carteira (`WALLET`), gestão completa em `OrganizationPage` (`MultiDrawManager`) e visualização da série em `PoolsPage`/`PoolDetailPage`. |
| 2026-12-05 | 1.30 | Implementada a **Fase 1 da Monetização SaaS (Assinaturas)**: extensão de `SiteConfig` (`monetizationEnabled`, `freeTrialDays`, `freeModeNotice`), novas tabelas auditadas `subscription_plans`, `user_subscriptions` e `subscription_invoices`, módulo global `BillingModule` com seed automático dos 4 planos (Participante R\$ 9,90/mês ou R\$ 29,90/ano; Organizador R\$ 19,90/mês ou R\$ 99,90/ano), `SubscriptionGuard` + `@RequireSubscription` protegendo `POST /pools` e `POST /pools/:poolId/participations` (desligado por padrão em modo gratuito), auto-upgrade de `USER → ORGANIZER` ao conceder nível Organizador, página `/planos`, card **Minha Assinatura** em `/perfil` e aba **Monetização** (`AdminBillingPanel`) no Painel Admin. |
