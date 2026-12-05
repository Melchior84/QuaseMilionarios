# Diretrizes e Plano de Testes — Quase Milionários

Este documento estabelece as diretrizes para criação, organização e manutenção de testes automatizados e manuais do projeto **Quase Milionários** (**Studios Melk**).

> **Regra de Manutenção**: Sempre que novos testes forem criados ou regras de negócio forem ajustadas, atualize este documento mantendo o catálogo de cenários em sincronia com a base de código.

---

## 1. Estratégia de Testes

### 1.1 Backend (`backend/`)
- **Testes Unitários (`*.spec.ts`)**: colocados ao lado dos services/guards (ex.: `auth.service.spec.ts`, `pools.service.spec.ts`, `participations.service.spec.ts`), usando mocks do `PrismaService` e `AuthPrismaService`.
- **Testes de Integração / E2E (`backend/test/*.e2e-spec.ts`)**: validam rotas HTTP reais com NestJS `Test.createTestingModule`, guards (`JwtAuthGuard`, `ApprovedUserGuard`, `RolesGuard`) e `ValidationPipe`.
- **Framework recomendado**: Jest + `@nestjs/testing` + `supertest`.

### 1.2 Frontend (`frontend/`)
- **Testes de Componentes e Utilitários (`*.test.ts` / `*.test.tsx`)**: foco em formatação (`format.ts`), geração do QR Code PIX (`PixQrCard`), cálculo de cotas e estados de aprovação.
- **Framework recomendado**: Vitest + React Testing Library.

---

## 2. Matriz de Cenários Críticos (Obrigatórios)

### A. Autenticação e Domínios de Confiança
- [ ] Cadastro de novo usuário grava no `AUTH_DATABASE_URL` com senha em hash `bcrypt` e cria `AppUser` local.
- [ ] Cadastro com e-mail já existente no `AUTH_DATABASE_URL` retorna `409 Conflict` orientando a fazer login.
- [ ] Login com conta já existente no `AUTH_DATABASE_URL` cria automaticamente o `AppUser` no primeiro acesso ao Quase Milionários.
- [ ] Primeiro usuário (ou e-mail em `ADMIN_EMAILS`) recebe `role = ADMIN` e `approvalStatus = APPROVED`.
- [ ] Usuário com domínio presente e ativo em `TrustedDomain` recebe `approvalStatus = APPROVED`.
- [ ] Usuário com domínio não cadastrado (ou pausado) recebe `approvalStatus = PENDING` e recebe `403 Forbidden` ao tentar acessar `/api/pools`.
- [ ] Admin aprova usuário pendente (`PATCH /api/users/:id/approve`) e usuário passa a acessar `/api/pools`.

### B. Bolões, Jogos e Bilhetes
- [ ] Admin consegue abrir múltiplos bolões com status `OPEN` simultaneamente.
- [ ] Usuário comum (`USER`) recebe `403 Forbidden` ao tentar criar, editar ou excluir bolões, jogos ou bilhetes.
- [ ] Cadastro de jogo normaliza as dezenas (ex.: `4 12 23` → `04 - 12 - 23`).
- [ ] Upload de bilhete aceita apenas imagens (JPG, PNG, WEBP, GIF) e PDF até 500 KB.

### C. Participações, PIX e Confirmação Manual
- [ ] Participante aprovado solicita 1 ou mais cotas em bolão `OPEN` dentro do prazo (`now <= joinDeadlineAt`), calculando `totalAmount = quotas * quotaPrice`.
- [ ] Em bolão de **cota única** (`allowMultipleQuotas = false`), solicitar mais de 1 cota ou tentar participar novamente com participação `PENDING`/`CONFIRMED` retorna `400 Bad Request`.
- [ ] Solicitação em bolão com status diferente de `OPEN` ou após `joinDeadlineAt` é bloqueada (`400 Bad Request`).
- [ ] Participação recém-criada entra como `PENDING` e **não** aparece em `confirmedParticipants` na resposta de `GET /api/pools/:id`.
- [ ] Participações `PENDING` não confirmadas até **1 hora após `joinDeadlineAt`** mudam automaticamente para `EXPIRED` e não entram na lista oficial.
- [ ] Tentativa de admin confirmar pagamento após 1 hora de `joinDeadlineAt` retorna `400 Bad Request`.
- [ ] Somente após `PATCH /api/participations/:id/confirm` por um `ADMIN` (dentro do prazo) o participante aparece em `confirmedParticipants` e soma nos totais (`confirmedQuotas`, `totalRaised`).
- [ ] `allParticipations` e `pendingPaymentsCount` são retornados apenas para usuários `ADMIN`.

### D. Frontend (UI)
- [ ] `PixQrCard` renderiza o QR Code SVG a partir do `pixPayload` e permite copiar o código Copia e Cola.
- [ ] Alterar quantidade de cotas recalcula o valor exibido no cartão PIX e no botão de envio.
- [ ] Usuário `PENDING` ou `REJECTED` vê exclusivamente a `PendingApprovalPage`.
- [ ] Usuário `USER` não visualiza controles administrativos nem a rota `/admin`.
- [ ] Alternar entre tema Claro e Escuro atualiza a interface imediatamente, persiste em `localStorage` (`qm_theme`) e salva via `PATCH /api/auth/preferences` quando autenticado.
- [ ] Ao fazer login em outro navegador/sessão, a preferência `themePreference` do usuário é restaurada automaticamente.
- [ ] A seção **Bilhetes Registrados** fica oculta para participantes comuns quando `tickets.length === 0` e aparece automaticamente após o organizador anexar um bilhete.
- [ ] A lista oficial de participantes confirmados é exibida em ordem alfabética (A→Z) usando `displayName || name`.
- [ ] Página `/perfil` valida CPF e Celular/WhatsApp, salva `displayName` preservando o campo `name` original, e reflete o novo nome de exibição na barra superior e na lista de participantes.
- [ ] Ao fechar um bolão (`OPEN` → `CLOSED`), cada participante confirmado recebe o e-mail com suas cotas, valor arrecadado, lista oficial em ordem alfabética (usando `displayName || name`) e jogos cadastrados; o organizador recebe o relatório detalhado com contatos/CPF, pendências e totais.
- [ ] Somente administradores acessam o CRUD de **Tipos de Jogos** (`POST/PATCH/DELETE /api/lottery-types`), validando `minNumbers <= maxNumbers` e `betPrice > 0`; tipos ativos aparecem no modal de abertura de bolão.
- [ ] Ao registrar o resultado do sorteio (`PATCH /api/pools/:id/result`), cada jogo exibe as dezenas acertadas destacadas e a quantidade exata de acertos (`hitsCount`), e `POST /api/pools/:id/send-result-emails` dispara o e-mail de conferência aos participantes confirmados e organizadores.
- [ ] Ao cadastrar um jogo (`POST /api/pools/:id/games`), dezenas duplicadas ou fora do range `[minNumbers, maxNumbers]` da modalidade retornam `400 Bad Request`, e o valor é calculado via `C(n, minNumbers) × betPrice` (ex.: Mega-Sena com 12 dezenas a R$ 6,00 = 924 combinações = R$ 5.544,00).
- [ ] Dezenas fora do volante permitido (`[numberRangeMin, numberRangeMax]`, ex.: `61` na Mega-Sena 01–60) são bloqueadas na UI e no backend (`400 Bad Request`), tanto na criação quanto na edição (`PATCH /api/pools/:id/games/:gameId`).
- [ ] Ciclo de status automático (`effectiveStatus`): `OPEN` (até `joinDeadlineAt`) → `VALIDATING_PARTICIPANTS` (até +1h) → `AWAITING_DRAW` (até `drawAt`) → `AWAITING_RESULT` (após `drawAt` sem resultado) → `FINISHED` (após registro do resultado).
- [ ] Auditoria: todas as mutações (`CREATE`, `UPDATE`, `DELETE`) em todas as tabelas gravam em `audit_logs` com data/hora, ator e valores anteriores/novos; somente usuários com `isAuditor = true` ou `role = AUDITOR` acessam `GET /api/audit-logs` e `/auditoria` (inclusive um admin sem perfil de auditor recebe `403 Forbidden`); admin pode ativar/remover `isAuditor` dele mesmo e de outros usuários.
- [ ] Segurança de Uploads: acesso direto sem token a `/uploads/...` ou `/api/uploads/...` retorna `401/404`; comprovantes PIX (`receipts`) só podem ser abertos pelo próprio participante, `ADMIN` ou `AUDITOR` (outros usuários recebem `403 Forbidden`).
- [ ] Segurança JWT: a API falha na inicialização (`bootstrap`) caso `JWT_SECRET` esteja ausente ou possua menos de 32 caracteres.
- [ ] Rate Limiting: exceder 8 tentativas/min em `/api/auth/login`, 5/min em `/api/auth/register` ou 60 req/min global retorna `429 Too Many Requests`, enquanto `/api/health` permanece isento.
- [ ] Validação de Uploads: arquivos acima de 500 KB, extensões fora da allowlist (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.pdf`) ou com *magic bytes* forjados são rejeitados (`400 Bad Request`) e removidos do disco.
- [ ] Login Social Google: `GET /api/auth/config` retorna `googleClientId`; `POST /api/auth/google` valida o ID token com `OAuth2Client.verifyIdToken`, exige `email_verified = true`, cria/sincroniza a conta e respeita `trusted_domains` e aprovação manual para domínios não confiáveis.
- [ ] Contabilidade do Organizador: o Painel do Organizador na página do bolão e o e-mail de fechamento do organizador exibem corretamente Total Arrecadado (Confirmado), Total Gasto nos Jogos e o Saldo do Caixa (Sobrou, Faltou ou Caixa Zerado).
- [ ] Validação de Resultado: `PATCH /api/pools/:id/result` e a UI rejeitam dezenas repetidas, dezenas fora do volante `[numberRangeMin, numberRangeMax]` da modalidade ou quantidade diferente de `drawnNumbersCount` (ex.: 6 na Mega-Sena, 5 na Quina, 15 na Lotofácil).
- [ ] Gerador de Convite (Organizador): no Painel do Organizador, gerar convite nos modos **Formal** e **Engraçado** produz texto formatado com modalidade, concurso, prêmio, valor/regra de cotas, prazos de ingresso/PIX/sorteio e link direto, permitindo copiar ou abrir no WhatsApp.
- [ ] Painel de Organização (`/organizacao`): acessível exclusivamente a `ADMIN`; centraliza abertura/edição/fechamento/exclusão de bolões, contabilidade, convite, confirmação de pagamentos PIX, jogos, bilhetes e resultado. A página do bolão (`/boloes/:id`) não exibe Jogos, Bilhetes, Resultado nem controles de organizador, e o card do bolão mantém o selo **Organizador** para o criador.
- [ ] Ordenação de Jogos & Favicon: jogos são exibidos ordenados da maior quantidade de dezenas para a menor tanto na API/painel quanto nos e-mails de fechamento e resultado; o navegador exibe o favicon de trevo da sorte (`/favicon.svg`).
- [ ] Visibilidade dos Números Escolhidos: enquanto `status = OPEN`, participantes comuns não veem jogos rascunho na API nem na tela do bolão; após o organizador fechar o bolão (`CLOSED`/`FINISHED`), o card **Números Escolhidos** aparece ao lado de **Participantes Confirmados** com os jogos ordenados da maior para a menor quantidade de dezenas.
- [ ] Preferência de E-mails (`/perfil`): desmarcar "Receber e-mails dos bolões" salva `receiveEmails = false` via `PATCH /api/auth/profile` e impede o envio de e-mails de fechamento e resultado para aquele usuário, mantendo-o normalmente na lista oficial do bolão.
- [ ] Double Opt-in (Verificação de E-mail): `POST /api/auth/register` grava `emailVerified = false`, envia link `/confirmar-email?token=...` e não libera JWT; `POST /api/auth/login` retorna `403` (`EMAIL_NOT_VERIFIED`) enquanto não confirmado; `POST /api/auth/verify-email` valida o token SHA-256 (uso único, 24h), marca `emailVerified = true` e libera o acesso; `POST /api/auth/resend-verification` reenvia o link sem expor se o e-mail existe.
- [ ] Rateio de Custos Operacionais: ao criar bolão com `hasServiceFee = true` e `serviceFee > 0`, o participante paga unicamente `(quotaPrice + serviceFee) * quotas`; com `showServiceFeeToParticipants = true`, o participante vê `Cota do Jogo + Rateio de Custos` (incluindo no card de pagamento PIX) e precisa confirmar ciência do rateio antes da liberação do QR Code PIX e do envio da participação (validado no backend com `400 Bad Request` se omitido e gravado em `pool_participations` + `audit_logs` com data/hora e valor aplicado); o campo **Arrecadado (Confirmado)** exibido ao participante (site e e-mail) mostra exclusivamente o valor líquido das cotas (sem o rateio).
- [ ] Página Principal Pública (`/`): visitante não autenticado vê a `HomePage` com estatísticas reais de `GET /api/public/overview` (sem PII/PIX), bolões em andamento e botão **Entrar** no topo direito (`/login`); links diretos para `/boloes/:id` redirecionam para `/login?redirect=...` e retornam ao bolão após o login.
- [ ] Encerramento de Conta (LGPD): `POST /api/auth/close-account` exige `confirmation = "ENCERRAR"`, bloqueia caso seja o único `ADMIN` ativo, anonimiza `app_users` com `deletedAt`, registra a operação em `audit_logs`, preserva `pool_participations` (exibindo `"Usuário removido"`) e invalida o JWT imediatamente.
- [ ] Validação Antecipada de Participantes: com o bolão em `VALIDATING_PARTICIPANTS`, acionar `POST /api/pools/:id/validate-participants` grava `participantsValidatedAt`, expira eventuais pendências restantes e avança `effectiveStatus` imediatamente para `AWAITING_DRAW`.
- [ ] Restrição +18: faixa e selos **18+** visíveis na Home, Login e rodapé; no cadastro (`POST /api/auth/register`), e-mails fora de `trusted_domains` exigem `confirmAdult = true` (retornando `400 Bad Request` caso omitido) e gravam `isAdultConfirmed` + `adultConfirmedAt` em `app_users` e `audit_logs`.
- [ ] Recado de Fechamento do Organizador: ao clicar em **Fechar Bolão** em `/organizacao`, abre modal com campo opcional de recado (`closingNotes`); também pode ser editado na aba **Recado Organizador**, aparece em destaque na página do bolão (`/boloes/:id`) e é enviado nos e-mails de resumo (`POST /api/pools/:id/send-closing-emails`).
- [ ] Bilhetes no Bolão e Anexos no E-mail: ao anexar bilhetes em `/organizacao`, eles passam a aparecer para todos os participantes no card **Bilhetes Registrados** em `/boloes/:id` (com imagem/PDF autenticados via JWT) e são enviados como anexos reais no **E-mail de Resumo** (Brevo API `attachment` em base64 e SMTP Nodemailer `attachments`).
- [ ] Reset de Senha pelo Admin: `POST /api/users/:id/reset-password` (somente `ADMIN`, bloqueado para a própria conta) gera senha provisória, marca `deve_trocar_senha = true` em `contas` e registra em `audit_logs`; no próximo login, o usuário fica retido em `ForceChangePasswordPage` até concluir `POST /api/auth/change-password` com senha diferente da provisória.
- [ ] Esqueci Minha Senha: `POST /api/auth/forgot-password` retorna mensagem genérica sem expor existência do e-mail, grava token SHA-256 com validade de 1h em `password_reset_tokens` e envia link `/redefinir-senha?token=...`; `POST /api/auth/reset-password` valida o token de uso único, atualiza o hash Argon2id em `contas`, limpa `deve_trocar_senha = false`, confirma o e-mail e registra em `audit_logs`.
- [ ] Adequação LGPD: página `/privacidade` acessível logado e deslogado (com links no rodapé e em `/login`); `GET /api/auth/export-data` e botão **Baixar meus dados (JSON)** em `/perfil` exportam perfil e participações; `PrismaService` mascara `cpf` e `whatsappPhone` em novos registros de `audit_logs`; `POST /api/auth/close-account` anonimiza também registros históricos de `audit_logs` do titular.
- [ ] Seletor de Página Inicial: em `/admin` → aba **Página Inicial**, o administrador pode pré-visualizar (`/preview/home/classic`, `/preview/home/year-end`, `/preview/home/sao-joao`, `/preview/home/independence` e `/preview/home/easter`) e alternar entre **Clássica** (`CLASSIC`), **Festas de Final de Ano** (`YEAR_END`), **Festa de São João** (`SAO_JOAO`), **Independência do Brasil** (`INDEPENDENCE`) e **Páscoa** (`EASTER`) via `PATCH /api/public/site-config` (registrado em `audit_logs`), refletindo imediatamente em `/` para visitantes deslogados.
- [ ] Premiação, Chave PIX e Controle de Repasse: participante pode cadastrar opcionalmente sua **Chave PIX** em `/perfil` (mascarada em `audit_logs`, incluída em `export-data` e removida no `close-account`); ao informar `wonPrizeAmount > 0` em `PATCH /api/pools/:id/result`, `/organizacao` exibe a tabela de rateio com a chave PIX copiável de cada cotista e controle de **Marcar Pago / Desfazer** (`PATCH /api/pools/:id/prize-payout/:userId`), enquanto `/boloes/:id` mostra o valor de direito, o status do repasse (sem expor chave PIX de terceiros) e lembrete para cadastrar a chave PIX se ainda estiver vazia.
- [ ] Feedback e Solicitações (Conversa): em `/feedback`, o formulário de novo chamado inicia recolhido e expande sob demanda; participante aprovado cria chamado (`POST /api/feedback`) e troca, edita e exclui suas próprias mensagens (`POST/PATCH/DELETE /api/feedback/:id/messages`); `ADMIN` visualiza todos na aba **Feedbacks** de `/admin`, atualiza status e pode enviar, editar e excluir mensagens no histórico da conversa, com tudo auditado em `audit_logs`.

---

## 3. Histórico de Testes
| Data | Tipo | Escopo Coberto | Status |
| --- | --- | --- | --- |
| 2026-11-27 | Build & Typecheck | `prisma generate` (app + auth), `nest build`, `tsc && vite build` | Aprovado |
| 2026-11-29 | Créditos de Prêmios (Schema + Build Frontend) | `prisma db push --skip-generate` (MySQL local sincronizado com `prize_credit_used` e `prize_credit_usages`) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-11-29 | Carteira de Prêmios & Saques (Schema + Build Frontend) | `prisma db push --skip-generate` (`prize_withdrawal_requests` sincronizada no MySQL local) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-11-29 | Acertos entre Organizadores (Schema + Build Frontend) | `prisma db push --skip-generate` (`settled_at` e `settled_by_id` em `prize_credit_usages`) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-11-29 | Hardening: Lock Transacional + Auditoria Financeira | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-11-29 | Hardening: Helmet, CORS, Cookie HttpOnly & mustChangePassword | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-11-29 | Hardening: Multer, Anti-CSRF, DTOs e Uploads | `npm audit fix` (multer corrigido), `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-11-30 | Direito ao Arrependimento (Schema + Build Frontend) | `prisma db push --skip-generate` (`REFUNDED` e campos `refund_*` sincronizados no MySQL local) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-11-30 | Regra Anti-Abuso (2ª Desistência) + Auditoria em Transações | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-11-30 | Atualização LGPD & Termos de Uso | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-02 | Fluxo PIX invertido + Inclusão manual pelo organizador | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-02 | Correção de destinatário do e-mail `[Organizador]` e layout auto-refresh | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-02 | Filtros e ordenação alfabética em Admin > Usuários | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-02 | Remoção do checkbox "Marcar bolão como Encerrado" | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-02 | Mesclagem de contas duplicadas + CPF único + detector de duplicados | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-02 | Clareza UX de participação em Bolões (`PoolsPage`) | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-02 | Central de Resultados (`DrawResult` + sync automático em bolões) | `npx.cmd prisma db push`, `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-02 | Aba Resultado da Organização restrita a Eventuais Prêmios + E-mail | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-02 | Saldo disponível para jogos em Organização > Jogos | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-02 | Filtro "Apenas bolões que participo" na Central de Resultados | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-02 | Integração WhatsApp (`wa.me`) em Organização, Resultados e Admin | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-02 | Lista expansível e ordenação recente na Central de Resultados | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-03 | Separação RBAC `ORGANIZER` vs `ADMIN` + ownership de bolões | `npx.cmd prisma db push`, `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-03 | Separação Pendentes (topo) e Aprovados (abaixo) em Admin > Usuários | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-03 | Travas anti-flood em Feedbacks + limpeza em massa no Admin | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-03 | Linha do Tempo e retorno de status de bolões (`AdminPage`) | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-03 | Separação Pendentes/Confirmados em ordem alfabética (Organização > Pagamentos) | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-03 | Grupos / Setores (`PoolGroup` / `UserGroup` + isolamento em bolões e resultados) | `npx.cmd prisma db push`, seed `Infor`/`Intec`/`Colaboradores`, `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-04 | Múltiplos grupos por bolão (`pool_allowed_groups` + `PoolFormModal`) | `npx.cmd prisma db push`, migração `pool_allowed_groups`, `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-04 | Radar de Notícias de Loterias nas 5 páginas da Home | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-04 | Compactação da capa (Hero + Bolões + Notícias acima da dobra) | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-04 | Radar de Notícias discreto na área logada (`/boloes`) | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-04 | Auto-provisionamento de conta Auth em `POST /api/users/:id/reset-password` | `npm.cmd --prefix backend run build` (`nest build`) | Aprovado |
| 2026-12-04 | Bolões Multi-Concurso (Série / Teimosinha, Saldo Livre e Destino de Prêmios) | `npx.cmd prisma db push`, `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-04 | Redesign UX **Séries de Bolões (Pool)** (prêmio por concurso, `SeriesCockpitPanel` e cards diferenciados) | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-04 | Menu dedicado de Séries na Organização (4 abas independentes com seleção sincronizada) | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-04 | E-mails por concurso (`drawId`) + resumo de valores dos jogos em `PoolDetailPage` | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-04 | Aba **Divulgação** (`PoolBroadcastPanel`) com prévia completa antes do envio | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-04 | Estorno de premiação e reabertura de concurso (`POST /api/pools/:id/revert-prize`) | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-04 | Consolidação final Multi-Concurso (Central de Resultados, trava financeira `updateDraw`, Home pública e cabeçalhos dinâmicos) | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-04 | Identidade visual diferenciada dos cards de Série vs Bolão Isolado (`PublicPoolCard` + `PoolsPage`) | `npx.cmd nest build` (backend) e `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-04 | Auditoria completa com suporte a `createMany` no `PrismaService` | `npx.cmd nest build` (backend) | Aprovado |
| 2026-12-04 | Separação dos dashboards de Bolões Avulsos (`/`) e Séries (`/series`) + filtro na Organização | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-05 | Fundação de Monetização SaaS (Fase 1: Prisma schema, `BillingModule`, `/planos`, Perfil e Admin) | `npx.cmd prisma db push` + `npx.cmd nest build` (backend) + `npm.cmd --prefix frontend run build` (frontend) | Aprovado |
| 2026-12-05 | Correção do contador de destinatários em `PoolBroadcastPanel.tsx` (`sendClosingEmails` / `sendResultEmails`) | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
| 2026-12-05 | Ocultação completa de Planos & Assinaturas quando `monetizationEnabled = false` (`Layout`, `ProfilePage`, `PlansPage`) | `npm.cmd --prefix frontend run build` (`tsc && vite build`) | Aprovado |
