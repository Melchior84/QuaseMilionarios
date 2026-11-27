# Diretrizes do Projeto — Quase Milionários

Este documento define os padrões técnicos, regras de negócio e política de manutenção do projeto **Quase Milionários** (**Studios Melk**).

> **Política de Atualização Obrigatória**: Sempre que houver qualquer alteração nas regras de negócio, arquitetura, stack, fluxo de testes ou convenções do projeto, este documento (e os demais arquivos em `docs/`) **deve ser atualizado junto com o código**, registrando a mudança no Histórico de Alterações ao final.

---

## 1. Identidade e Stack Obrigatória
- **Marca e Créditos**: Todo o produto exibe os créditos **Studios Melk** (rodapé e telas de autenticação).
- **Backend**: NestJS + TypeScript + Prisma ORM + MySQL.
- **Autenticação**: Integrada ao **Studios Melk Auth** via variável de ambiente `AUTH_DATABASE_URL` (schema dedicado `backend/prisma/auth.prisma`).
- **Banco do App**: MySQL via variável de ambiente `DATABASE_URL` (schema `backend/prisma/schema.prisma`).
- **Frontend**: React + Vite + TypeScript + Tailwind CSS.
- **QR Code PIX**: Gerado automaticamente no frontend a partir do código PIX Copia e Cola cadastrado no bolão (`qrcode.react`).

---

## 2. Regras de Negócio Invioláveis

1. **Autenticação e Cadastro Unificados (`Studios Melk Auth`)**:
   - Usuários já cadastrados no Studios Melk Auth entram com as mesmas credenciais.
   - Novos cadastros são gravados no banco `AUTH_DATABASE_URL` com hash `bcrypt`/`bcryptjs` compatível.
2. **Domínios de Confiança e Aprovação de Cadastro**:
   - O domínio do e-mail é comparado (em minúsculas) contra `trusted_domains` (`active = true`).
   - Se o domínio não for confiável, o usuário nasce com `approvalStatus = PENDING` e fica bloqueado pelo `ApprovedUserGuard` em todas as rotas de bolões e participações até aprovação manual de um administrador.
   - O primeiro usuário criado no app ou e-mails configurados em `ADMIN_EMAILS` nascem como `ADMIN` e `APPROVED`.
3. **Múltiplos Bolões Ativos**:
   - O sistema permite múltiplos bolões com status `OPEN` simultaneamente.
   - Campos obrigatórios na abertura: nome, modalidade da loteria, referência do sorteio, data/hora do sorteio, valor do prêmio, valor da cota e código PIX Copia e Cola.
4. **Cotas e Confirmação Manual de Pagamento**:
   - Um participante aprovado pode solicitar 1 ou mais cotas por bolão (`quotas >= 1`), com envio opcional de comprovante (imagem ou PDF até 10 MB).
   - **Regra de Visibilidade**: Na lista oficial de participantes do bolão, **somente** participações com `paymentStatus = CONFIRMED` são exibidas.
   - A confirmação (`CONFIRMED`) ou recusa (`REJECTED`) do pagamento é sempre uma ação manual exclusiva de administradores (`RolesGuard`).
5. **Jogos e Bilhetes**:
   - Apenas administradores podem cadastrar/remover jogos (dezenas) e anexar/remover bilhetes.
   - Todos os usuários aprovados podem visualizar jogos e bilhetes dos bolões.

---

## 3. Padrões de Código e Arquitetura

### Backend (`backend/`)
- Seguir arquitetura modular do NestJS (`module`, `controller`, `service`, `dto`).
- Validar todos os payloads com `class-validator` + `ValidationPipe` global (`whitelist: true`, `transform: true`, `forbidNonWhitelisted: true`).
- Proteger rotas autenticadas com `JwtAuthGuard` + `ApprovedUserGuard`; rotas administrativas devem incluir `RolesGuard` + `@Roles(UserRole.ADMIN)`.
- Nunca misturar tabelas do app no `auth.prisma` nem alterar destrutivamente a estrutura do banco `AUTH_DATABASE_URL`.
- Sempre regenerar ambos os Prisma Clients (`npm run prisma:generate`) após alterações nos schemas.

### Frontend (`frontend/`)
- Tipar todas as respostas da API em `frontend/src/types/index.ts`.
- Centralizar chamadas HTTP e tratamento de erros em `frontend/src/services/api.ts`.
- Manter interface responsiva (mobile-first), pensando no uso via celular para leitura/cópia do PIX.
- Garantir `npm run build` (`tsc && vite build`) limpo antes de finalizar qualquer alteração.

---

## 4. Fluxo de Alterações e Versionamento

### Estratégia de Branches (`homologacao` e `main`)
Tanto para o **backend** quanto para o **frontend**, o projeto mantém duas branches permanentes:
- **`homologacao`**: branch destinada à integração de novas funcionalidades, correções e validação de testes antes de produção.
- **`main`**: branch principal estável (produção), recebendo apenas alterações já validadas em `homologacao`.

### Checklist de Alteração
Antes de concluir qualquer nova funcionalidade, correção ou ajuste de diretriz:
1. Trabalhar/integrar na branch `homologacao` antes de promover para `main`.
2. Atualizar o código e criar/atualizar os testes correspondentes (ver [Diretrizes de Testes](./testing-guidelines.md)).
3. Validar os builds do backend e frontend sem erros de TypeScript.
4. Atualizar os documentos afetados em `docs/` (`implementation-plan.md`, `project-guidelines.md`, `testing-guidelines.md`).
5. Registrar a mudança no **Histórico de Alterações** abaixo.

---

## 5. Histórico de Alterações
| Data | Autor / Agente | Resumo da Alteração |
| --- | --- | --- |
| 2026-11-27 | Inicial | Criação do repositório de documentação e definição das diretrizes iniciais do projeto Quase Milionários. |
| 2026-11-27 | Regra de Workspace | Adicionada estratégia de branches `homologacao` e `main` (backend e frontend) e criada regra permanente `AGENTS.md`. |
