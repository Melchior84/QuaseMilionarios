# Documentação — Quase Milionários

Repositório central de documentação técnica, arquitetura, diretrizes, testes e deploy do projeto **Quase Milionários** (**Studios Melk**).

## Índice

- [README Principal](../README.md) — Visão geral completa das funcionalidades, segurança, variáveis de ambiente, setup local e fluxo de branches.
- [Blueprint de Produto e Referência Studios Melk](./product-blueprint.md) — Catálogo completo de funcionalidades, padrões de segurança, LGPD, auditoria e checklist reutilizável para novos projetos.
- [Plano de Implementação](./implementation-plan.md) — Arquitetura, modelagem de dados (`DATABASE_URL` e `AUTH_DATABASE_URL`), fluxos principais e estrutura do projeto.
- [Diretrizes do Projeto](./project-guidelines.md) — Padrões técnicos, regras de negócio invioláveis, convenções de código e histórico detalhado de alterações.
- [Diretrizes de Testes](./testing-guidelines.md) — Estratégia de testes (unitários, integração/E2E e frontend), matriz de cenários críticos e checklist de validação.
- [Guia de Deploy no Railway](./railway-deploy.md) — Configuração de serviços (`backend`, `frontend`, MySQL, Volume, `GOOGLE_CLIENT_ID`, `MAIL_REDIRECT_TO` e branches `homologacao` / `main`).

---

## Regra de Ouro da Documentação

> **Obrigatório**: Toda alteração funcional, ajuste de arquitetura, mudança de regra de negócio, criação ou atualização de testes e qualquer alteração de diretrizes **deve atualizar os documentos correspondentes nesta pasta (`docs/`) no mesmo ciclo de trabalho** (incluindo o histórico de revisões no final de [Diretrizes do Projeto](./project-guidelines.md)).
