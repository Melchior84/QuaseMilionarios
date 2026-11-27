# Documentação — Quase Milionários

Repositório central de documentação técnica, arquitetura, diretrizes e testes do projeto **Quase Milionários** (**Studios Melk**).

## Índice

- [Plano de Implementação](./implementation-plan.md) — Arquitetura, modelagem de dados (`DATABASE_URL` e `AUTH_DATABASE_URL`), fluxos principais e estrutura do projeto.
- [Diretrizes do Projeto](./project-guidelines.md) — Padrões técnicos, regras de negócio, convenções de código e governança de alterações.
- [Diretrizes de Testes](./testing-guidelines.md) — Estratégia de testes (unitários, integração/E2E e frontend), cenários críticos e checklist de validação.
- [Guia de Deploy no Railway](./railway-deploy.md) — Configuração de serviços (`backend`, `frontend`, MySQL, Volume, variáveis e branches `homologacao` / `main`).

---

## Regra de Ouro da Documentação

> **Obrigatório**: Toda alteração funcional, ajuste de arquitetura, mudança de regra de negócio, criação ou atualização de testes e qualquer alteração de diretrizes **deve atualizar os documentos correspondentes nesta pasta (`docs/`) no mesmo ciclo de trabalho** (incluindo o histórico de revisões no final de [Diretrizes do Projeto](./project-guidelines.md)).
