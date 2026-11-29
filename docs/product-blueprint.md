# Blueprint de Produto, Arquitetura e Diretrizes — Quase Milionários (Studios Melk)

> Documento de referência consolidando todas as funcionalidades, padrões de arquitetura, segurança, LGPD e UX implementados no **Quase Milionários**, para nortear a evolução deste projeto e servir como base para novos projetos da **Studios Melk**.

---

## 1. Stack, Arquitetura e Governança

- **Backend**: NestJS + Prisma ORM + MySQL.
- **Frontend**: React 18 + Vite + TypeScript + Tailwind CSS (com **Tema Claro / Escuro** persistido por usuário).
- **Separação de Bancos**:
  - `DATABASE_URL` (`backend/prisma/schema.prisma`): banco principal da aplicação, usando chaves primárias `CUID`.
  - `AUTH_DATABASE_URL` (`backend/prisma/auth.prisma`): base compartilhada de contas (**Studios Melk Auth** — tabela `contas`), permitindo reutilizar identidades entre múltiplos produtos.
- **Versionamento e Ambientes**:
  - Duas branches permanentes: `homologacao` (integração e validação) e `main` (produção).
  - Deploy automatizado no **Railway** (backend + frontend + MySQL + volume persistente para uploads).
- **Governança de Documentação**: toda mudança funcional ou de regra de negócio atualiza os documentos em `docs/` no mesmo ciclo.
- **Identidade**: créditos **Studios Melk** sempre visíveis na aplicação.

---

## 2. Página Inicial Pública (`/`)

- **Vitrine Pública (`HomePage`)**:
  - Alimentada por endpoint público dedicado (`GET /api/public/overview`) sem exposição de dados pessoais (PII), chaves PIX ou comprovantes.
  - Cards com estatísticas reais da plataforma (bolões ativos, prêmios em disputa com formatação compacta anti-quebra, cotas confirmadas e participantes ativos).
  - Lista de bolões em andamento com acesso direto ao login.
  - Seções **Como funciona**, **Segurança/Auditoria** e cláusula pública de **Rateio de Custos Operacionais**.
  - Botão **Entrar** (`/login`) preservando `redirect` para deep links (ex.: `/boloes/:id`).

---

## 3. Autenticação, Contas e Controle de Acesso

- **Login Tradicional (E-mail e Senha)**:
  - Hash **Argon2id** para todas as novas senhas (com suporte transparente a hashes `bcrypt` legados).
- **Login Social com Google (GIS)**:
  - `GET /api/auth/config` + `POST /api/auth/google` com verificação oficial via `google-auth-library` e criação/sincronização automática da conta.
- **Double Opt-in (Confirmação de E-mail)**:
  - Cadastros por senha exigem confirmação via link `/confirmar-email?token=...`.
  - Token aleatório (32 bytes) salvo apenas como **hash SHA-256** (`email_verification_tokens`), uso único e validade de **24h**.
  - Reenvio de verificação com resposta genérica anti-enumeração.
- **Esqueci Minha Senha (`/redefinir-senha`)**:
  - `POST /api/auth/forgot-password` (rate limit 3 req/min, resposta genérica anti-enumeração).
  - Token salvo apenas como **hash SHA-256** (`password_reset_tokens`), uso único e validade de **1h**.
  - `POST /api/auth/reset-password` atualiza senha com Argon2id, confirma o e-mail, limpa troca obrigatória e registra na auditoria.
- **Reset de Senha pelo Admin + Troca Obrigatória**:
  - Em **Admin → Usuários**, botão **Zerar Senha** (`POST /api/users/:id/reset-password`) gera senha provisória forte de 10 caracteres (sem caracteres ambíguos), exibe uma única vez com botão copiar e marca `deve_trocar_senha = true` em `contas`.
  - No próximo login, o usuário fica retido em `ForceChangePasswordPage` até concluir `POST /api/auth/change-password`.
- **Domínios de Confiança (`trusted_domains`)**:
  - E-mails de domínios cadastrados e ativos são aprovados automaticamente (`APPROVED`).
  - Domínios externos entram como `PENDING` e aguardam aprovação manual de um administrador (`PendingApprovalPage`).
- **Controle de Acesso por Perfis (RBAC)**:
  - `USER` (Participante), `ADMIN` (Organizador/Administrador) e `AUDITOR` (acesso somente leitura à auditoria, exclusivo ou combinado via `isAuditor`).

---

## 4. Perfil do Usuário e Conformidade LGPD (Lei nº 13.709/2018)

- **Meu Perfil (`/perfil`)**:
  - Edição de **Nome de Exibição** (preservando o nome original de cadastro), **CPF** (máscara e validação de dígitos), **WhatsApp** e **Tema Claro/Escuro**.
  - **Opt-out de E-mails**: controle direto para habilitar/desabilitar o recebimento de e-mails dos bolões (`receiveEmails`).
- **Direito de Acesso e Portabilidade (Art. 18, II e V)**:
  - Endpoint `GET /api/auth/export-data` + botão **Baixar meus dados (JSON)** em `/perfil`, exportando perfil completo e histórico de participações.
- **Direito de Eliminação / Anonimização Definitiva (Art. 18, VI e Art. 16)**:
  - Fluxo `POST /api/auth/close-account` em `/perfil` exigindo confirmação explícita (`ENCERRAR`), bloqueado caso o titular seja o único `ADMIN` ativo.
  - Anonimiza nome, e-mail, CPF e WhatsApp em `app_users` **e** nos registros históricos de `audit_logs`, invalida a sessão imediatamente e preserva apenas o histórico financeiro anônimo (`"Usuário removido"`) sem apagar a conta compartilhada em `contas`.
  - **Retorno de ex-usuário**: ao retornar via Login, Google ou Criar Conta (com a senha anterior), um novo cadastro limpo em `app_users` é recriado automaticamente.
- **Política de Privacidade e Termos de Uso (`/privacidade` e `/termos`)**:
  - Página pública (acessível logado ou deslogado) com links no rodapé de todas as telas, em `/perfil` e em `/login`, detalhando dados coletados, finalidades, operadores (Railway, Brevo, Google), retenção, direitos do titular e canal de contato/DPO.

---

## 5. Compliance Jurídico, +18 e Rateio de Custos Operacionais

- **Restrição Ostensiva +18**:
  - Faixa de destaque no topo da `HomePage` (com auto-ocultamento suave após 10s e botão de fechar), selo `18+` na tela de login/cadastro e selo permanente em todos os rodapés.
  - **Declaração Obrigatória de Maioridade**: no cadastro com e-mail fora de `trusted_domains` (detectado via `GET /api/auth/check-domain`), exige marcação explícita validada no backend (`ADULT_CONFIRMATION_REQUIRED`) e persistida em `app_users` (`isAdultConfirmed`, `adultConfirmedAt`) + `audit_logs`.
- **Rateio de Custos Operacionais (Sem Fins Lucrativos)**:
  - Configurável por bolão: sem rateio, embutido (valor único) ou transparente.
  - Modo transparente exibe separadamente `Cota do Jogo + Rateio de Custos` nos cards, página do bolão, card de pagamento PIX, convite, e-mail e resumo de cotas, acompanhado de **tooltip informativo (`ⓘ`)** explicando os custos operacionais diretos cobertos (servidor, domínio, deslocamento até a lotérica, comunicação/taxas bancárias).
  - **Ciência Obrigatória Auditável**: bloqueia o QR Code PIX e o envio da participação até confirmação expressa (validada no backend e gravada em `pool_participations` + `audit_logs`).
  - **Arrecadado Líquido**: participantes visualizam em **Arrecadado (Confirmado)** exclusivamente o valor destinado às apostas oficiais.

---

## 6. Experiência do Participante (Bolões e Pagamentos PIX)

- **Múltiplos Bolões Simultâneos**:
  - Filtros (`Em andamento`, `Todos`, `Encerrados`) e ciclo de status dinâmico automático: `Aberto` → `Validando Participantes` (+1h após encerramento das inscrições) → `Aguardando Sorteio` → `Aguardando Resultado` → `Encerrado` / `Cancelado`.
  - Selos visuais nos cards: faixa animada **Participando** (que muda para **Participou** quando encerrado) e marcador **Organizador**.
- **Página do Bolão (`/boloes/:id`)** *(visão dedicada ao participante)*:
  - **QR Code PIX automático** + **PIX Copia e Cola** gerados no frontend, com composição `Cota do Jogo + Rateio de Custos`.
  - Suporte a **Cota Única** ou **Múltiplas Cotas** — quando o usuário já possui cotas em um bolão de múltiplas cotas, **Minhas cotas neste bolão** aparece acima e **Novas cotas** fica recolhido por padrão.
  - Envio opcional de comprovante PIX (máx. 500 KB) e observação.
  - **Lista Oficial de Participantes Confirmados** em ordem alfabética (exibe apenas pagamentos confirmados manualmente pelo organizador).
  - **Recado do Organizador** em destaque (quando preenchido).
  - **Números Escolhidos**: privados enquanto o bolão está `OPEN`, exibidos automaticamente após o fechamento ordenados da maior para a menor quantidade de dezenas (com destaque visual de acertos após o resultado).
  - **Bilhetes Registrados**: galeria com miniatura autenticada (ou ícone PDF) e abertura em tela cheia.

---

## 7. Painel Exclusivo de Organização (`/organizacao`)

Central administrativa dedicada a `ADMIN`, separada da tela do participante:

- **Ciclo de Vida do Bolão**:
  - Abertura, edição, fechamento (com modal para **Recado do Organizador** e **sem disparo automático de e-mail**, permitindo cadastrar os jogos antes) e exclusão.
  - **Validação Antecipada de Participantes** (`POST /api/pools/:id/validate-participants`): permite encerrar a janela de +1h antes do prazo quando todos os PIX já foram conferidos, avançando para **Aguardando Sorteio**.
  - Disparo manual de **Enviar E-mail de Resumo** (incluindo recado, jogos, participantes, contabilidade e **bilhetes anexados**).
- **Aba Contabilidade & Convite**:
  - Cards de **Arrecadado (Cotas)**, **Rateio de Custos**, **Total Gasto nos Jogos** (cálculo combinatório automático `C(n, min) × betPrice`) e **Saldo do Caixa** (`Sobrou`, `Faltou` ou `Caixa Zerado`).
  - **Gerador de Convite para WhatsApp** (recolhível) nos modos **Formal** e **Engraçado** (3 variações), com cópia em 1 clique e botão **Abrir no WhatsApp**.
- **Aba Participantes**: lista completa em ordem alfabética com contatos (CPF, WhatsApp, e-mail), cotas e valores.
- **Aba Pagamentos**: conferência manual de PIX, visualização autenticada de comprovantes, confirmar, recusar e reverter.
- **Aba Jogos**: cadastro, edição e exclusão com validação do volante (`[numberRangeMin, numberRangeMax]`, `minNumbers`..`maxNumbers`) e ordenação automática.
- **Aba Bilhetes**: upload seguro com **conversão automática de `.webp` → `.jpg`** no navegador (para 100% de compatibilidade com anexos de e-mail), visualização autenticada e exclusão.
- **Aba Recado Organizador**: edição do recado a qualquer momento com prévia visual em tempo real.
- **Aba Resultado**: validação exata da quantidade de dezenas sorteadas (`drawnNumbersCount`) + conferência automática de acertos + envio de **E-mail com Resultado**.

---

## 8. Administração da Plataforma (`/admin`)

- **Pagamentos Pendentes**: visão consolidada de todos os bolões.
- **Usuários & Aprovações**: aprovar, recusar, promover/rebaixar `ADMIN`, gerenciar perfil `AUDITOR` e **Zerar Senha** (senha provisória).
- **Domínios de Confiança**: cadastrar, pausar/ativar e remover domínios auto-aprovados.
- **Tipos de Jogos (Modalidades de Loteria)**: cadastrar, editar, pausar e excluir modalidades configurando valor da aposta, mínimo/máximo de dezenas, quantidade sorteada e faixa do volante.

---

## 9. Auditoria Completa (`/auditoria`)

- **Interceptação automática via Prisma Extension** (`PrismaService`) registrando `CREATE`, `UPDATE` e `DELETE` com `actorId`, `actorName`, `actorEmail`, `previousData`, `newData` e `changedFields`.
- **Proteção de PII na Auditoria**:
  - Mascaramento automático de `cpf` (`***.***.***-XX`) e `whatsappPhone` (`(**) *****-XXXX`) em todos os novos logs.
  - Redação de hashes (`[REDACTED]`) e exclusão de tabelas de tokens temporários da auditoria.
  - Anonimização retroativa de `audit_logs` quando o titular encerra sua conta.
- Filtros por tabela, ação, busca textual e paginação.

---

## 10. Comunicação e E-mails Transacionais (`MailService`)

- Suporte a **Brevo API HTTPS** (produção/homologação), **SMTP (Nodemailer)** e **log no terminal** (desenvolvimento).
- **Redirecionamento Seguro em Homologação (`MAIL_REDIRECT_TO`)**: desvia 100% dos e-mails para um endereço de teste com banner indicando o destinatário original.
- **Anexos Reais**: envio automático dos bilhetes registrados nos e-mails de resumo (com proteção contra extensões não suportadas pela Brevo).
- **Templates**: confirmação de e-mail, recuperação de senha, resumo de bolão fechado (participante + organizador com contabilidade) e resultado com conferência de acertos.

---

## 11. Segurança da Informação e Upload Seguro

- `JWT_SECRET` obrigatório no bootstrap (mínimo 32 caracteres).
- Uploads privados servidos exclusivamente via endpoint autenticado (`GET /api/uploads/:type/:filename`) com controle de permissão (dono do comprovante / admin / auditor).
- Validação rigorosa de uploads: limite de **500 KB**, allowlist de extensão/MIME e verificação real de **magic bytes** binários.
- Rate limiting global e restritivo em rotas sensíveis (`login`, `register`, `forgot-password`, `change-password`, `close-account`, `export-data`, `uploads`).
- `ValidationPipe` global com `whitelist: true` e `forbidNonWhitelisted: true`.

---

## 12. Checklist Rápido para Novos Projetos (Studios Melk)

Ao iniciar ou evoluir outro projeto da Studios Melk, use esta lista como padrão mínimo:

- [ ] Branches permanentes `homologacao` e `main` + `MAIL_REDIRECT_TO` em homologação.
- [ ] Autenticação integrada ao **Studios Melk Auth** (`AUTH_DATABASE_URL`) com Argon2id + Google Login + Double Opt-in + Esqueci minha senha + Reset pelo Admin (`deve_trocar_senha`).
- [ ] `JWT_SECRET` obrigatório (>= 32 chars), rate limiting (`@nestjs/throttler`) e `ValidationPipe` estrito.
- [ ] Uploads privados atrás de JWT, limite de tamanho, allowlist de extensão/MIME e validação de magic bytes.
- [ ] Auditoria automática via Prisma Extension com mascaramento de PII (`cpf`, telefone, hashes).
- [ ] Conformidade LGPD: `/privacidade` e `/termos` públicos, exportação de dados (`export-data`), opt-out de e-mails e encerramento/anonimização definitiva de conta.
- [ ] Tema Claro/Escuro persistido por usuário e créditos **Studios Melk** visíveis.
- [ ] Documentação viva em `docs/` atualizada a cada ciclo de entrega.
