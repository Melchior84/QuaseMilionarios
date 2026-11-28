# Guia de Deploy no Railway — Quase Milionários

Este guia descreve a configuração padrão da **Studios Melk** para publicar o **Quase Milionários** no **Railway** com dois ambientes (`homologacao` e `production`), conectados às branches `homologacao` e `main`.

---

## 1. Estrutura de Serviços no Railway

Dentro do projeto no Railway, crie **3 serviços** por ambiente (`homologacao` e `production`):

1. **MySQL** (Database do Railway) — banco principal do app (`DATABASE_URL`).
2. **Backend** (GitHub Repo → Root Directory: `backend`) — usa automaticamente [`backend/railway.json`](../backend/railway.json).
3. **Frontend** (GitHub Repo → Root Directory: `frontend`) — usa automaticamente [`frontend/railway.json`](../frontend/railway.json).

> **Branches por ambiente**:
> - Ambiente **`homologacao`** → conectado à branch `homologacao` (tanto no Backend quanto no Frontend).
> - Ambiente **`production`** → conectado à branch `main` (tanto no Backend quanto no Frontend).

---

## 2. Configuração do Serviço Backend (`Root Directory: backend`)

O arquivo `backend/railway.json` já define:
- **Build Command**: `npm run build` *(que executa `npm run prisma:generate && nest build`; o `npm ci` já é executado automaticamente pelo Railway na fase de install)*
- **Start Command**: `npm run start:prod` *(executa `npx prisma db push --schema=prisma/schema.prisma --skip-generate && node dist/main`)*
- **Healthcheck Path**: `/api/health`

> **Importante**: O `startCommand` sincroniza apenas `prisma/schema.prisma` (`DATABASE_URL`), preservando intacto o banco compartilhado `AUTH_DATABASE_URL`.

### Variáveis de Ambiente do Backend
| Variável | Exemplo / Valor | Descrição |
| --- | --- | --- |
| `DATABASE_URL` | `${{MySQL.MYSQL_URL}}` | Referência direta ao plugin MySQL do Railway |
| `AUTH_DATABASE_URL` | `mysql://user:pass@host:port/studios_melk_auth` | Conexão com o banco Studios Melk Auth |
| `JWT_SECRET` | *(string aleatória longa)* | Chave secreta para assinatura JWT |
| `JWT_EXPIRES_IN` | `7d` | Duração do token JWT |
| `FRONTEND_URL` | `https://seu-frontend.up.railway.app` | Origem permitida no CORS (separe múltiplas URLs com vírgula) |
| `ADMIN_EMAILS` | `seu-email@dominio.com.br` | E-mails promovidos automaticamente a ADMIN no primeiro acesso |
| `GOOGLE_CLIENT_ID` | `xxxx.apps.googleusercontent.com` | Opcional: Client ID OAuth 2.0 do Google para ativar o botão "Entrar com o Google" na tela de login |
| `UPLOADS_DIR` | `/app/uploads` | Caminho do Volume persistente para comprovantes e bilhetes |
| `BREVO_API_KEY` | *(chave API Brevo)* | Recomendado no Railway (HTTPS porta 443) para envio dos e-mails de fechamento |
| `MAIL_REDIRECT_TO` | `seu-email@gmail.com` | **Opcional (Homologação)**: redireciona todos os e-mails para um único endereço de teste (deixe vazio em produção) |
| `SMTP_FROM` | `Quase Milionários <no-reply@seudominio.com.br>` | Remetente exibido nos e-mails (usado com Brevo ou SMTP) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | *(opcional)* | Alternativa SMTP tradicional caso não use `BREVO_API_KEY` |

### Volume Persistente (Recomendado)
Para que comprovantes de pagamento e fotos/PDFs de bilhetes não se percam entre deploys:
1. No serviço **Backend**, abra **Volumes → Add Volume**.
2. Defina **Mount Path** como `/app/uploads`.
3. Configure a variável `UPLOADS_DIR=/app/uploads`.

---

## 3. Configuração do Serviço Frontend (`Root Directory: frontend`)

O arquivo `frontend/railway.json` já define:
- **Build Command**: `npm run build` *(o `npm ci` já é executado automaticamente na fase de install)*
- **Start Command**: `npm run start` (`serve -s dist -l ${PORT:-4173}`, com fallback SPA para rotas como `/boloes/:id`, `/perfil` e `/admin`).

### Variáveis de Ambiente do Frontend
| Variável | Exemplo / Valor | Descrição |
| --- | --- | --- |
| `VITE_API_URL` | `https://seu-backend.up.railway.app/api` | URL pública da API do backend (lida durante o `vite build`) |

> **Atenção**: Como o Vite injeta `VITE_API_URL` em tempo de build, sempre faça um **Redeploy** do Frontend após alterar essa variável.

---

## 4. Checklist de Validação Pós-Deploy
- [ ] `GET https://seu-backend.up.railway.app/api/health` retorna `{"status":"ok","app":"quase-milionarios",...}`.
- [ ] Frontend abre sem erros de CORS ao fazer login/cadastro.
- [ ] Atualizar a página (F5) em `/perfil` ou `/boloes/<id>` carrega normalmente (SPA fallback ativo).
- [ ] Upload de bilhete/comprovante persiste após redeploy do backend (Volume `/app/uploads` montado).
