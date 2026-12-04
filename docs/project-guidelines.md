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
   - Usuários já cadastrados no Studios Melk Auth entram com as mesmas credenciais, de forma **transparente** (a interface não exibe menções técnicas ao Studios Melk Auth — apenas os créditos **Studios Melk**).
   - Novos cadastros são gravados no banco `AUTH_DATABASE_URL` (tabela `contas`) com hash **Argon2id** (`argon2`), mantendo compatibilidade de verificação com hashes `argon2` e `bcrypt`.
2. **Domínios de Confiança e Aprovação de Cadastro**:
   - O domínio do e-mail é comparado (em minúsculas) contra `trusted_domains` (`active = true`).
   - Se o domínio não for confiável, o usuário nasce com `approvalStatus = PENDING` e fica bloqueado pelo `ApprovedUserGuard` em todas as rotas de bolões e participações até aprovação manual de um administrador.
   - O primeiro usuário criado no app ou e-mails configurados em `ADMIN_EMAILS` nascem como `ADMIN` e `APPROVED`.
3. **Múltiplos Bolões Ativos, Ciclo de Status, Regra de Cotas e Prazos**:
   - O sistema permite múltiplos bolões com status `OPEN` simultaneamente.
   - Campos obrigatórios na abertura: nome, modalidade da loteria, referência do sorteio, data/hora do sorteio, **data/hora limite para ingresso** (`joinDeadlineAt`, não posterior ao sorteio), **regra de cotas** (cota única ou múltiplas cotas), valor do prêmio, valor da cota e código PIX Copia e Cola.
   - **Ciclo automático de status do bolão (`effectiveStatus`)**:
     - **Aberto (`OPEN`)**: da abertura até `joinDeadlineAt`.
     - **Validando Participantes (`VALIDATING_PARTICIPANTS`)**: de `joinDeadlineAt` até +1 hora (janela de confirmação manual de pagamentos PIX).
     - **Aguardando Sorteio (`AWAITING_DRAW`)**: após +1 hora de `joinDeadlineAt` até `drawAt`.
     - **Aguardando Resultado (`AWAITING_RESULT`)**: após `drawAt` até o registro do resultado pelo coordenador.
     - **Encerrado (`FINISHED`)**: após o registro do resultado pelo coordenador.
4. **Cotas, Prazo de Confirmação (+1h) e Confirmação Manual de Pagamento**:
   - Em bolões de **cota única** (`allowMultipleQuotas = false`), cada participante pode ter no máximo 1 cota ativa/pendente. Em bolões de **múltiplas cotas** (`allowMultipleQuotas = true`), pode solicitar 1 ou mais cotas.
   - Novas participações são bloqueadas automaticamente após `joinDeadlineAt`.
   - **Prazo de confirmação (+1h)**: a confirmação manual do pagamento PIX deve ocorrer em até **1 hora após `joinDeadlineAt`**. Participações ainda `PENDING` após esse prazo expiram automaticamente (`EXPIRED`) e não participam do bolão.
   - **Regra de Visibilidade**: Na lista oficial de participantes do bolão, **somente** participações com `paymentStatus = CONFIRMED` são exibidas.
   - A confirmação (`CONFIRMED`) ou recusa (`REJECTED`) do pagamento é sempre uma ação manual exclusiva de administradores (`RolesGuard`).
5. **Jogos e Bilhetes**:
   - Apenas administradores podem cadastrar/remover jogos (dezenas) e anexar/remover bilhetes.
   - A seção **Bilhetes Registrados** só é exibida para os participantes comuns quando o organizador já tiver cadastrado pelo menos um bilhete no bolão.
6. **Lista Oficial e Perfil de Usuário**:
   - A lista oficial de participantes confirmados é exibida sempre em **ordem alfabética** (pelo nome de exibição `displayName || name`).
   - Cada usuário possui uma página de **Perfil** (`/perfil`) onde pode informar **CPF**, **Celular/WhatsApp** e definir um **Nome de exibição** para o site e e-mails, mantendo o nome original do cadastro preservado. CPF e WhatsApp não são expostos na lista pública de participantes (visíveis apenas ao próprio usuário e administradores).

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
- Suportar **Tema Escuro (Dark) e Tema Claro (Light)** via Tailwind `darkMode: 'class'`, mantendo a paleta esmeralda + dourado em ambas as versões e salvando a preferência do usuário no banco (`AppUser.themePreference`) e em `localStorage` (`qm_theme`).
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
| 2026-11-27 | Tema Claro/Escuro | Adicionada versão clara (Light Mode) e persistência de preferência de tema por usuário (`AppUser.themePreference` + `ThemeContext`). |
| 2026-11-27 | UX / Autenticação | Removidas menções visíveis ao "Studios Melk Auth" na UI e mensagens de erro para tornar a autenticação unificada transparente ao usuário (mantendo os créditos Studios Melk). |
| 2026-11-27 | Regras de Bolão | Adicionadas opções de cota única vs múltiplas cotas, data/hora limite para ingresso e expiração automática de pagamentos não confirmados em até 1h após o fechamento. |
| 2026-11-27 | Perfil & UX | Adicionada página de Perfil (`/perfil`) com CPF, WhatsApp e nome de exibição (preservando nome original), ordenação alfabética dos participantes e exibição de bilhetes apenas quando cadastrados pelo organizador. |
| 2026-11-27 | Deploy Railway | Configurados `backend/railway.json`, `frontend/railway.json`, healthcheck `/api/health`, suporte a `UPLOADS_DIR` para Volumes e guia `docs/railway-deploy.md`. |
| 2026-11-27 | Studios Melk Auth | Alinhado `backend/prisma/auth.prisma` e `AuthService` à tabela real `contas` (`nome`, `nome_exibicao`, `senha_hash`, `ativo`, `tema`) do Studios Melk Auth. |
| 2026-11-27 | Autenticação / Argon2id | Adicionado suporte a `argon2id` (`argon2`) no cadastro e login para compatibilidade total com as senhas da tabela `contas` do Studios Melk Auth. |
| 2026-11-27 | E-mails de Fechamento | Adicionado `MailModule` (padrão Brevo API + Nodemailer SMTP igual ao NesInfor) enviando resumo completo para participantes confirmados e relatório detalhado para o organizador ao fechar o bolão. |
| 2026-11-27 | Tipos de Jogos & Resultado | Adicionada aba exclusiva de admin para gerenciar tipos de jogos (valor, mín/máx dezenas), registro de resultado com conferência automática de acertos por jogo e envio de e-mail de resultado. |
| 2026-11-27 | Combinações & Valores | Validado range mín/máx de dezenas por loteria no cadastro de jogos, com cálculo combinatório automático `C(n, minNumbers) × betPrice` exibido em tempo real e no resumo de custos do bolão. |
| 2026-11-27 | Volante & Edição de Jogos | Adicionado range de números permitidos por modalidade (`numberRangeMin`–`numberRangeMax`) com bloqueio de dezenas inválidas e suporte a edição/exclusão de jogos já registrados. |
| 2026-11-27 | Ordenação de Dezenas | Dezenas dos jogos e resultados sorteadas normalizadas e exibidas sempre em ordem numérica crescente (`parseNormalizedNumbers`). |
| 2026-11-27 | Ciclo de Status do Bolão | Implementados os 5 status automáticos por prazo/resultado: Aberto, Validando Participantes (+1h), Aguardando Sorteio, Aguardando Resultado e Encerrado. |
| 2026-11-27 | Auditoria & Perfil Auditor | Adicionado perfil acumulável `Auditor` (Usuário Auditor, Admin Auditor ou Somente Auditor), trilha automática `audit_logs` para `CREATE`/`UPDATE`/`DELETE` em todas as tabelas e página exclusiva `/auditoria`. |
| 2026-11-27 | Segurança / Uploads | Removido acesso público a `/uploads`; implementado `UploadsModule` (`GET /api/uploads/:type/:filename`) com JWT obrigatório, validação anti-path-traversal, `X-Content-Type-Options: nosniff` e restrição de comprovantes ao dono/admin/auditor. |
| 2026-11-27 | Segurança / JWT | Removido fallback hardcoded de `JWT_SECRET`; inicialização (`bootstrap`, `AuthModule`, `JwtStrategy`) exige `JWT_SECRET` preenchido com pelo menos 32 caracteres. |
| 2026-11-27 | Segurança / Rate Limiting | Ativado `@nestjs/throttler` globalmente (60 req/min por IP com `trust proxy`), limites estritos em login (8/min), cadastro (5/min) e uploads (10–15/min), e `@SkipThrottle()` em `/api/health`. |
| 2026-11-27 | Segurança / Multer v2 | Atualizado `multer` para `2.x`, adicionada allowlist de extensões (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.pdf`), validação binária de *magic bytes* e limite máximo de **500 KB** por upload. |
| 2026-11-27 | Login Social Google | Implementado login social com Google Identity Services (`GET /api/auth/config`, `POST /api/auth/google`, `google-auth-library` e componente `GoogleButton`), integrado ao banco de contas e às regras de domínios de confiança/aprovação manual. |
| 2026-11-27 | Contabilidade do Organizador | Adicionado resumo contábil no Painel do Organizador (`PoolDetailPage`) e no e-mail de fechamento do organizador (`MailService`) com total arrecadado, total gasto nos jogos e saldo (quanto sobrou, faltou ou caixa zerado). |
| 2026-11-27 | Validação de Resultado | Adicionado `drawnNumbersCount` em `LotteryGameType` (ex.: Mega-Sena 6, Quina 5, Lotofácil 15, Lotomania 20) e validação obrigatória de quantidade exata, sem duplicatas e dentro do volante `[numberRangeMin, numberRangeMax]` na divulgação do resultado (backend e frontend). |
| 2026-11-27 | Convite de Divulgação | Adicionado no Painel do Organizador (`PoolInviteGenerator`) o gerador de convite formatado nos modos **Formal** e **Engraçado**, com todas as informações do bolão, edição livre, cópia com 1 clique e atalho para compartilhar no WhatsApp. |
| 2026-11-27 | Redirecionamento de E-mails (HMG) | Adicionada variável opcional `MAIL_REDIRECT_TO` em `MailService` para redirecionar todos os e-mails em homologação para um único endereço de teste, identificando o destinatário original no assunto e no topo da mensagem. |
| 2026-11-27 | Painel de Organização | Criado o painel exclusivo **Organização** (`/organizacao`) para administradores concentrarem abertura/edição/fechamento de bolões, contabilidade, gerador de convites, confirmação manual de pagamentos PIX, cadastro de jogos, anexação de bilhetes e divulgação de resultados. |
| 2026-11-27 | Migração para Organização | As seções **Jogos / Dezenas Apostadas**, **Bilhetes Registrados**, **Resultado do Sorteio** e o painel do organizador foram removidas de **Bolões** (`/boloes/:id`) e permanecem exclusivamente em **Organização**. O selo **Organizador** continua exibido no card do bolão em `PoolsPage`. |
| 2026-11-27 | Favicon Trevo & Ordenação de Jogos | Adicionado ícone de trevo da sorte (`/favicon.svg`) no navegador e ordenação automática dos jogos da maior quantidade de dezenas para a menor nos painéis do site e em todos os e-mails. |
| 2026-11-27 | Divulgação de Números ao Fechar | Enquanto o bolão está `OPEN`, os jogos cadastrados pelo organizador ficam privados em **Organização**; ao fechar o bolão (`CLOSED`/`FINISHED`), o card **Números Escolhidos** passa a ser exibido automaticamente para todos os participantes ao lado de **Participantes Confirmados** (com destaque de acertos quando houver resultado). |
| 2026-11-27 | Preferência de E-mails no Perfil | Adicionado campo `AppUser.receiveEmails` (default `true`) editável em **Meu Perfil** (`/perfil`) com aviso claro; participantes que desmarcarem a opção não recebem e-mails automáticos de fechamento nem de resultado. |
| 2026-11-28 | Double Opt-in (Verificação de E-mail) | Implementada verificação obrigatória de e-mail para novos cadastros via senha (`email_verification_tokens` com hash SHA-256 e validade de 24h, `POST /api/auth/verify-email`, `POST /api/auth/resend-verification` e página `/confirmar-email`), bloqueando login até confirmação da posse do e-mail. |
| 2026-11-28 | Rateio de Custos Operacionais | Adicionados `hasServiceFee`, `serviceFee` e `showServiceFeeToParticipants` em `Pool`; o organizador define se há rateio de custos operacionais (sem fins lucrativos, para cobrir servidor, domínio, deslocamento até a lotérica e taxas bancárias), qual valor e se deseja exibi-lo de forma embutida ou transparente (`Cota do Jogo + Rateio de Custos`, inclusive no card PIX) com ciência obrigatória antes da liberação do QR Code PIX, persistida em `pool_participations` (`serviceFeeAcknowledged`, `serviceFeeAcknowledgedAt`, `serviceFeeApplied`) e registrada automaticamente em `audit_logs`. O total arrecadado exibido aos participantes considera apenas o valor das cotas destinadas aos jogos. Cláusula de Rateio de Custos Operacionais publicada na `HomePage`. |
| 2026-11-28 | Página Principal Pública (HomePage) | Criada página inicial pública (`HomePage` em `/`) com estatísticas reais da plataforma (`GET /api/public/overview` sem exposição de PII/PIX), vitrine de bolões em andamento, passo a passo, pilares de segurança/auditoria e botão **Entrar** no canto superior direito levando para `/login`. |
| 2026-11-28 | Encerramento de Conta (LGPD) | Implementado encerramento definitivo de vínculo (`POST /api/auth/close-account` em `/perfil` exigindo confirmação `ENCERRAR`), anonimizando dados pessoais em `app_users` (`deletedAt`, `"Usuário removido"`), invalidando sessões no `JwtStrategy`, preservando integralmente o histórico financeiro em `pool_participations` e registrando tudo em `audit_logs`. |
| 2026-11-28 | Fechamento sem Envio Automático | Fechar um bolão (`OPEN` → `CLOSED`) não dispara mais e-mails automaticamente, permitindo ao organizador cadastrar todos os jogos antes de clicar manualmente em **Enviar E-mail de Resumo**. |
| 2026-11-28 | Validação Antecipada de Participantes | Adicionado `Pool.participantsValidatedAt` e `POST /api/pools/:id/validate-participants`, permitindo ao organizador encerrar a janela de validação antes de completar 1h e avançar o bolão diretamente para **Aguardando Sorteio**. |
| 2026-11-28 | Aviso Ostensivo +18 e Declaração de Maioridade | Adicionada faixa/selo ostensivo **18+** na Home (com auto-ocultamento após 10s e botão de fechar), tela de Login e rodapé da aplicação; cadastros com e-mail fora dos domínios confiáveis exigem declaração explícita de maioridade (`confirmAdult`), validada no backend (`POST /api/auth/register`) e gravada em `app_users` (`isAdultConfirmed`, `adultConfirmedAt`) + `audit_logs`. |
| 2026-11-28 | Recado de Fechamento do Organizador | Adicionado campo `Pool.closingNotes` (`closing_notes`), preenchível no modal de fechamento do bolão ou na aba exclusiva **Recado Organizador** em `/organizacao`; exibido em destaque na tela do bolão (`PoolDetailPage`) e incluído nos e-mails de resumo enviados aos participantes e ao organizador. |
| 2026-11-28 | Bilhetes no Bolão e em Anexo no E-mail | Bilhetes anexados pelo organizador passam a ser exibidos na página do bolão (`/boloes/:id`) em card dedicado **Bilhetes Registrados** (com visualização autenticada) e enviados automaticamente como anexos reais (Brevo API / SMTP) no **E-mail de Resumo** para participantes e organizadores. |
| 2026-11-28 | Reset de Senha e Troca Obrigatória | Adicionado botão **Zerar Senha** em **Admin → Usuários** (`POST /api/users/:id/reset-password`) que gera uma senha provisória forte, aplica hash Argon2id em `contas` (`deve_trocar_senha = true`), registra o evento em `audit_logs` (sem salvar a senha) e obriga o usuário a redefinir sua senha no próximo login (`ForceChangePasswordPage` + `POST /api/auth/change-password`). |
| 2026-11-28 | Esqueci Minha Senha (Recuperação por E-mail) | Implementado fluxo completo de recuperação de senha (`password_reset_tokens` com hash SHA-256, uso único e validade de 1h, `POST /api/auth/forgot-password` anti-enumeração, `POST /api/auth/reset-password`, e-mail `enviarRecuperacaoSenha`, link "Esqueci minha senha" em `AuthPage` e página `/redefinir-senha` em `ResetPasswordPage`). |
| 2026-11-28 | Adequação LGPD (Privacidade, Portabilidade e PII na Auditoria) | Criada página pública **Política de Privacidade e Termos de Uso** (`/privacidade` e `/termos`, com links no rodapé e na tela de login/cadastro), endpoint `GET /api/auth/export-data` + botão **Baixar meus dados (JSON)** em `/perfil`, mascaramento automático de `cpf`/`whatsappPhone` em `audit_logs` (`PrismaService`) e anonimização de PII em `audit_logs` ao encerrar a conta (`closeAccount`). |
| 2026-11-29 | Páginas Iniciais Temáticas & Seletor no Admin | Criadas páginas iniciais temáticas `HomeYearEndPage` (Festas de Final de Ano), `HomeSaoJoaoPage` (Festa de São João), `HomeIndependencePage` (Independência do Brasil) e `HomeEasterPage` (Páscoa), mantendo `HomePage` intacta e preservando 100% das informações legais (+18, Rateio de Custos e LGPD); adicionada tabela `site_configs` (`SiteConfig.homePageVariant`: `CLASSIC` / `YEAR_END` / `SAO_JOAO` / `INDEPENDENCE` / `EASTER`), endpoints `GET/PATCH /api/public/site-config`, rotas de pré-visualização `/preview/home/*` e aba **Página Inicial** em `/admin`. |
| 2026-11-29 | Premiação, Chave PIX do Participante e Controle de Repasse | Adicionados `Pool.wonPrizeAmount` (`won_prize_amount`), `AppUser.pixKey` (`pix_key`, opcional em `/perfil`, mascarado em `audit_logs` e visível apenas ao próprio titular e `ADMIN`) e `PoolParticipation.prizePaidAt`/`prizePaidById` com `PATCH /api/pools/:id/prize-payout/:userId`; cálculo automático do rateio proporcional por cotista, cópia da chave PIX em 1 clique, controle de quem já foi pago vs pendente em `/organizacao` e status de repasse na página do bolão e no **E-mail de Resultado**. |
| 2026-11-29 | Canal de Feedback, Bugs e Solicitações (com Histórico de Conversa) | Criadas tabelas `user_feedbacks` (`UserFeedback`) e `feedback_messages` (`FeedbackMessage`), ambas auditadas automaticamente em `audit_logs`, e módulo `FeedbackModule` (`/api/feedback`, `/api/feedback/my`, `PATCH /api/feedback/:id/reply`, `POST/PATCH/DELETE /api/feedback/:id/messages`); em `/feedback`, o formulário de abertura de novo chamado inicia recolhido e tanto participantes quanto administradores podem trocar, editar e excluir mensagens mantendo todo o histórico da conversa. |
| 2026-11-29 | Uso de Créditos de Prêmios em Novos Bolões | Participantes com prêmios a receber (ainda não pagos via PIX) podem sinalizar o uso de créditos ao ingressar em um novo bolão (`usePrizeCredit: true`), com abatimento automático FIFO, cálculo do valor restante em PIX (ou cobertura 100%), estorno automático em caso de recusa/expiração e aviso completo ao organizador em **Admin → Pagamentos** e **Organização → Participantes / Resultado**. |
| 2026-11-29 | Carteira de Prêmios & Solicitação de Saque PIX | Criada tela **Carteira** (`/carteira`) com saldo disponível, resumo de prêmios/créditos/saques, extrato cronológico completo e solicitação de saque via PIX (com reserva de saldo contra uso duplo e cancelamento pelo participante); criada aba **Saques** em `/admin` com cópia de PIX em 1 clique e baixa sincronizada com o controle de repasse do bolão premiado. |
| 2026-11-29 | Acertos entre Organizadores (Créditos Cruzados) | Quando um participante utiliza créditos de prêmio de um bolão criado pelo Organizador A para ingressar em um bolão criado pelo Organizador B, o sistema identifica automaticamente o repasse necessário, exibe avisos claros em **Pagamentos** e **Resultado → Rateio**, e consolida o saldo a transferir (com chave PIX do organizador credor e baixa individual ou em lote) na nova aba **Acertos** em `/admin`. |
| 2026-11-29 | Hardening: Lock Transacional & Auditoria Financeira | Operações de consumo de créditos de prêmio, reativação de participações com crédito e solicitação de saque PIX agora executam em transação MySQL com lock por usuário (`SELECT ... FOR UPDATE`), prevenindo gasto/saque duplicado concorrente; tabelas `prize_credit_usages` e `prize_withdrawal_requests` integradas à auditoria automática (`audit_logs`) com mascaramento de `pixKey`. |
| 2026-11-29 | Hardening: Helmet, CORS Seguro, Cookie HttpOnly & Bloqueio de Senha Provisória | Ativado `helmet` + `cookie-parser` + `enableShutdownHooks()` e CORS restrito a `FRONTEND_URL` em produção; JWT movido de `localStorage` para cookie `HttpOnly` (`qm_access_token`) com `POST /api/auth/logout` e `withCredentials: true`; `ApprovedUserGuard` agora bloqueia no backend qualquer acesso às rotas de negócio enquanto `mustChangePassword` estiver ativo. |
| 2026-11-29 | Hardening: Anti-CSRF, Multer, Token Restrito ao Cookie & Bilhetes | Atualizado `multer` contra CVEs de DoS; middleware anti-CSRF exige `X-Requested-With: XMLHttpRequest` em requisições mutáveis com cookie `HttpOnly`; `accessToken` removido do corpo JSON das rotas de login/cadastro; DTOs `class-validator` adicionados em `UsersController` e bilhetes de bolões `OPEN` restritos a `ADMIN`/`AUDITOR` em `UploadsController`. |
| 2026-11-30 | Direito ao Arrependimento (72h + >24h do Fechamento) | Participante com participação `CONFIRMED` em bolão `OPEN` pode desistir atendendo simultaneamente: (1) até 72h após o envio do pagamento (`createdAt`) e (2) mais de 24h de antecedência do fechamento do bolão (`joinDeadlineAt`). O participante sai da lista oficial e o valor pago vai automaticamente para sua **Carteira** como crédito (disponível para novos bolões ou saque via PIX). |
| 2026-11-30 | Limite Anti-Abuso no Direito ao Arrependimento (Máx. 2 Desistências por Bolão) | Ao exercer o direito ao arrependimento pela 2ª vez no mesmo bolão, o participante fica bloqueado de retornar a esse bolão (nem via PIX, nem usando créditos da carteira); a regra é aplicada no backend (`ParticipationsService.create`), sinalizada no tooltip `ⓘ` (`RegretRightTooltip`) e exibida em avisos claros no bolão e na confirmação de desistência. |
| 2026-11-30 | Atualização LGPD & Termos de Uso | `PrivacyTermsPage` atualizada com cláusulas de Carteira/Créditos/Saques/Acertos entre Organizadores, Direito ao Arrependimento (72h + >24h + limite de 2 desistências), Feedbacks, cookie `HttpOnly` e anonimização de Chave PIX; `exportMyData()` expandido com créditos, saques, estornos e feedbacks; `closeAccount()` agora anonimiza também `pixKey` e `notes` em solicitações históricas de `prize_withdrawal_requests`. |
| 2026-12-02 | Fluxo PIX invertido + Inclusão manual pelo organizador | Para evitar que participantes façam o PIX e esqueçam de registrar a cota no site, o botão "Participar e gerar PIX" agora registra imediatamente a participação como `PENDING` e só então abre o QR Code PIX (acessível novamente em "Minhas cotas neste bolão", com envio opcional posterior de comprovante). Além disso, o organizador ganhou o botão "+ Incluir Participante" na aba Pagamentos da Organização para incluir usuários aprovados manualmente (`CONFIRMED` ou `PENDING`). |
| 2026-12-02 | Escopo de e-mail `[Organizador]` e estabilidade de layout | O e-mail `[Organizador]` no fechamento do bolão (e a cópia do resultado) agora é enviado apenas para o organizador criador do bolão (`createdBy`), e não mais para todos os admins. Também corrigida a quebra de linha de "Atualizado às hh:mm:ss" no painel do organizador e admin durante a atualização automática. |
| 2026-12-02 | Filtros e ordenação alfabética em Admin > Usuários | Adicionada barra de busca em `AdminPage` (aba Usuários) com filtro por Todos os campos, Nome/Apelido, E-mail, Telefone/WhatsApp ou CPF (com normalização de acentos e dígitos), filtro por status (`Todos`, `Pendentes`, `Aprovados`, `Recusados`) e ordenação alfabética automática (A–Z). |
| 2026-12-02 | Remoção do checkbox "Marcar bolão como Encerrado" | Removido o checkbox redundante da aba Resultado em `OrganizationPage`; ao registrar o resultado do sorteio, o bolão agora é sempre marcado automaticamente como `FINISHED` no backend (`PoolsService.saveResult`). |
| 2026-12-02 | Mesclagem de contas duplicadas e prevenção (CPF único) | Administradores agora podem unificar contas duplicadas em Admin → Usuários (`POST /api/users/merge`), transferindo participações, créditos de prêmio, saques, feedbacks e dados cadastrais faltantes em transação única com auditoria. Também adicionada detecção automática de possíveis duplicados (mesmo CPF, WhatsApp ou nome), bloqueio de CPF duplicado no perfil com dica mascarada do e-mail original e lembrete na aba Criar Conta. |
| 2026-12-02 | Clareza UX de participação na listagem de Bolões | Substituída a fita dependente de hover em `PoolsPage` por uma faixa superior sempre visível (mobile e desktop) diferenciando 4 estados com cor/ícone/CTA distintos: **Você está participando** (verde), **Cota reservada / PIX em análise** (âmbar), **Aberto • Você ainda não adquiriu cota** (azul + botão destacado **Garantir cota**) e **Encerrado sem cota** (neutro). Adicionados também resumo no cabeçalho e filtro rápido (`Todos` / `Participando` / `Sem cota`). |
| 2026-12-02 | Central de Resultados (`/resultados`) | Criada a Central de Resultados acessível no menu superior (`Resultados`). Admins cadastram/editam dezenas oficiais por Tipo de Jogo + Concurso, e o sistema sincroniza automaticamente todos os bolões referentes àquele sorteio. Na aba Resultado da Organização, não é mais possível cadastrar dezenas manualmente: ela apenas consome da Central, permite registrar eventuais prêmios (`wonPrizeAmount`) e mantém o envio de e-mail com resultado e premiação. |
| 2026-12-02 | Saldo disponível para jogos na aba Organização > Jogos | Adicionado painel financeiro no topo da aba Jogos (`OrganizationPage`) exibindo **Arrecadado p/ Jogos**, **Custo Total dos Jogos** e **Disponível para Jogar** (com estimativa de apostas simples restantes e prévia ao vivo do saldo após o jogo em digitação/edição). |
| 2026-12-02 | Filtro "Apenas bolões que participo" na Central de Resultados | `GET /api/results` agora identifica para o usuário logado em quais bolões vinculados ele possui participação (`userParticipates`, `myConfirmedQuotas`, `userParticipatesInAnyPool`). Na `ResultsCenterPage`, adicionado o filtro **Apenas bolões que participo (N)** e selo verde destacando os bolões do próprio usuário. |
| 2026-12-02 | Integração WhatsApp via links `wa.me` | Criado utilitário `frontend/src/utils/whatsapp.ts` com formatação de telefone brasileiro (+55) e mensagens prontas. Adicionados botões de WhatsApp em: Organização → Pagamentos (lembrete PIX ou confirmação no privado do participante), Organização → Resultado e Central de Resultados (compartilhar resultado no grupo), e Admin → Usuários (enviar senha provisória direto no WhatsApp). |
| 2026-12-02 | Layout em lista expansível na Central de Resultados | `ResultsCenterPage` convertida de grid de cards para lista compacta ordenada pelo resultado mais recente (`drawDate`/`createdAt` decrescente), exibindo tipo de jogo, concurso, bolinhas e botão **Expandir/Recolher** que revela observações, bolões vinculados e ações. |
| 2026-12-03 | Separação de papéis: Organizador (`ORGANIZER`) vs Administrador (`ADMIN`) | Criado o papel `ORGANIZER`, permitindo atribuir o poder de organizar bolões (acesso a `/organizacao` e gestão completa dos próprios bolões) sem conceder acesso ao Painel Admin (`/admin`). Administradores mantêm poder elevado sobre toda a plataforma, gestão de usuários/papéis, domínios, tipos de jogos, Central de Resultados, feedbacks, saques e acertos. |
| 2026-12-03 | Agrupamento por status em Admin > Usuários | Usuários em `AdminPage` agora são separados visualmente em seções: **Pendentes de Aprovação** no topo (A–Z), **Usuários Aprovados** logo abaixo (A–Z) e **Recusados** ao final (A–Z). |
| 2026-12-03 | Travas anti-flood em Feedbacks | `FeedbackService.create` agora limita usuários não-admin a no máximo **2 chamados abertos simultaneamente** (`OPEN`/`IN_REVIEW`) e exige **cooldown de 10 minutos** entre novos chamados. Adicionado endpoint `DELETE /api/feedback/user/:userId/open` e botão **Limpar N abertos** no Admin para remoção em massa de spam, além de aviso preventivo em `FeedbackPage`. |
| 2026-12-03 | Linha do Tempo e retorno de status de bolões no Admin | Criada a aba **Bolões** no Painel Admin (`/admin`), restrita a administradores, com linha do tempo interativa (`Aberto → Validando PIX → Aguardando Sorteio → Aguardando Resultado → Encerrado`) permitindo retroceder para estágios anteriores com ajuste de prazo de ingresso e registro em auditoria. |
| 2026-12-03 | Agrupamento alfabético em Organização > Pagamentos | A aba **Pagamentos** em `OrganizationPage` agora separa visualmente **Pendentes de Confirmação** (no topo), **Pagamentos Confirmados** (abaixo) e **Recusados / Expirados / Estornados** (ao final), todas as listas em ordem alfabética (A–Z). |
| 2026-12-03 | Grupos / Setores de participantes (`Infor`, `Intec`, `Colaboradores`) | Criada a aba **Grupos** no Admin e os grupos iniciais `Infor` (com todos os usuários e bolões atuais vinculados), `Intec` e `Colaboradores`. Ao aprovar um participante pendente, o admin seleciona o(s) grupo(s); ao criar/editar um bolão, o organizador escolhe o grupo ou **Todos**. Participantes só veem e participam dos bolões do(s) seu(s) grupo(s) ou de **Todos**, enquanto a **Central de Resultados** divulga as dezenas oficiais para todos. |
