# Quase Milionários 🍀

Plataforma para organização de bolões de loteria entre amigos, desenvolvida por **Studios Melk**.

## Stack
- **Backend**: NestJS + TypeScript + Prisma + MySQL (`DATABASE_URL` + `AUTH_DATABASE_URL`)
- **Autenticação**: Integrada ao **Studios Melk Auth** via `AUTH_DATABASE_URL`
- **Frontend**: React + Vite + TypeScript + Tailwind CSS + QR Code PIX automático (`qrcode.react`)

## Funcionalidades
- **Studios Melk Auth + Domínios de Confiança**:
  - Login com conta existente ou criação de nova conta diretamente no banco `AUTH_DATABASE_URL`.
  - Cadastro de **Domínios de Confiança** pelo administrador: e-mails de domínios confiáveis são aprovados automaticamente; demais cadastros aguardam aprovação manual de um admin.
  - O primeiro usuário cadastrado (ou e-mails listados em `ADMIN_EMAILS`) entra automaticamente como `ADMIN`.
- **Múltiplos Bolões Ativos**:
  - Nome, modalidade da loteria, referência do sorteio, data e hora, valor estimado do prêmio, valor da cota e código **PIX Copia e Cola** (o QR Code é gerado automaticamente no site).
- **Cotas e Confirmação Manual de Pagamento**:
  - Cada participante pode solicitar 1 ou mais cotas e anexar comprovante opcional (imagem ou PDF).
  - Apenas participantes com pagamento **confirmado manualmente pelo organizador** aparecem na lista oficial do bolão.
- **Jogos e Bilhetes**:
  - O organizador pode registrar as dezenas/jogos apostados e anexar fotos ou PDFs dos bilhetes.

---

## Como rodar localmente

### 1. Backend (`backend/`)
```bash
cd backend
cp .env.example .env
# Edite o .env configurando DATABASE_URL, AUTH_DATABASE_URL, JWT_SECRET e ADMIN_EMAILS

npm install
npm run prisma:generate
npm run prisma:push
# Se o banco Studios Melk Auth ainda não existir localmente, opcionalmente:
# npm run prisma:auth:push

npm run start:dev
```
> **Compatibilidade com Studios Melk Auth**: se o banco `AUTH_DATABASE_URL` já existir com nomes diferentes de tabela ou colunas, ajuste apenas os mapeamentos `@@map` / `@map` em `backend/prisma/auth.prisma` e rode `npm run prisma:generate`.

### 2. Frontend (`frontend/`)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

A API roda por padrão em `http://localhost:3001/api` e o frontend em `http://localhost:5173`.

---

## Documentação e Diretrizes
Toda a documentação técnica, plano de implementação, diretrizes do projeto e plano de testes está centralizada em [`docs/`](./docs/README.md):
- [Plano de Implementação](./docs/implementation-plan.md)
- [Diretrizes do Projeto](./docs/project-guidelines.md)
- [Diretrizes e Plano de Testes](./docs/testing-guidelines.md)

