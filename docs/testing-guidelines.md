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
- [ ] Upload de bilhete aceita apenas imagens (JPG, PNG, WEBP, GIF) e PDF até 10 MB.

### C. Participações, PIX e Confirmação Manual
- [ ] Participante aprovado solicita 1 ou mais cotas em bolão `OPEN`, calculando `totalAmount = quotas * quotaPrice`.
- [ ] Solicitação em bolão com status diferente de `OPEN` é bloqueada (`400 Bad Request`).
- [ ] Participação recém-criada entra como `PENDING` e **não** aparece em `confirmedParticipants` na resposta de `GET /api/pools/:id`.
- [ ] Somente após `PATCH /api/participations/:id/confirm` por um `ADMIN` o participante aparece em `confirmedParticipants` e soma nos totais (`confirmedQuotas`, `totalRaised`).
- [ ] `allParticipations` e `pendingPaymentsCount` são retornados apenas para usuários `ADMIN`.

### D. Frontend (UI)
- [ ] `PixQrCard` renderiza o QR Code SVG a partir do `pixPayload` e permite copiar o código Copia e Cola.
- [ ] Alterar quantidade de cotas recalcula o valor exibido no cartão PIX e no botão de envio.
- [ ] Usuário `PENDING` ou `REJECTED` vê exclusivamente a `PendingApprovalPage`.
- [ ] Usuário `USER` não visualiza controles administrativos nem a rota `/admin`.

---

## 3. Histórico de Testes
| Data | Tipo | Escopo Coberto | Status |
| --- | --- | --- | --- |
| 2026-11-27 | Build & Typecheck | `prisma generate` (app + auth), `nest build`, `tsc && vite build` | Aprovado |
