# Diretrizes do Workspace — Quase Milionários (Studios Melk)

## Stack e Identidade
- **Stack obrigatória**: NestJS + Prisma + MySQL (backend) e React + Vite + TypeScript + Tailwind CSS (frontend).
- **Créditos**: Manter sempre os créditos **Studios Melk** visíveis na aplicação.
- **Autenticação**: Integrada ao **Studios Melk Auth** via variável `AUTH_DATABASE_URL` (`backend/prisma/auth.prisma`), separada do banco principal do app (`DATABASE_URL` / `backend/prisma/schema.prisma`).

## Branches (`homologacao` e `main`)
- Tanto para o **backend** quanto para o **frontend**, o fluxo de versionamento deve manter obrigatoriamente duas branches permanentes:
  - `homologacao`: branch de integração, validação e testes antes de produção.
  - `main`: branch principal estável (produção).
- Alterações, correções e novos recursos devem ser validados em `homologacao` antes de promovidos para `main`.

## Governança da Documentação (`docs/`)
- Toda alteração funcional, ajuste de diretrizes, mudança de arquitetura ou criação/atualização de testes **deve atualizar os documentos correspondentes em `docs/`** no mesmo ciclo de trabalho:
  - `docs/implementation-plan.md` (arquitetura, modelagem e fluxos)
  - `docs/project-guidelines.md` (diretrizes, regras de negócio e histórico de alterações)
  - `docs/testing-guidelines.md` (estratégia, matriz de cenários e histórico de testes)

## Regras de Negócio Invioláveis
- **Domínios de Confiança**: E-mails cujo domínio não esteja ativo em `trusted_domains` entram como `PENDING` e só acessam o sistema após aprovação manual de um administrador.
- **Múltiplos Bolões**: Podem existir vários bolões `OPEN` simultaneamente.
- **QR Code PIX**: Gerado automaticamente no frontend a partir do código PIX Copia e Cola cadastrado no bolão.
- **Confirmação Manual de Pagamento**: Um participante só aparece na lista oficial de participantes confirmados após confirmação manual do pagamento por um administrador.

## Ambiente Windows / PowerShell
- Quando o PowerShell bloquear a execução de scripts `.ps1`, utilizar `npm.cmd` e `npx.cmd` em vez de `npm` e `npx`.
