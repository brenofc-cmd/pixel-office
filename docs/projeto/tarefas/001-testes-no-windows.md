# 001: Testes rodam no Windows

Agente: dev-backend. Depende de: nada.

## Objetivo

Fazer `npm test` rodar no Windows. Seis scripts usam `await import(path.join(...))` com caminho absoluto. No Windows o Node
recusa com `ERR_UNSUPPORTED_ESM_URL_SCHEME`. A correção é `pathToFileURL(...).href`, como já feito em `scripts/test-layout.mjs`.

## Arquivos permitidos

`scripts/test-archive.mjs`, `test-digest.mjs`, `test-integrations.mjs`, `test-progress.mjs`, `test-retry.mjs`, `test-skills.mjs` (todos em `scripts/`).

## Critério de pronto

- `npm test` termina com sucesso nesta máquina
- Nenhuma verificação foi removida ou afrouxada: o diff só troca a forma de importar
- Se algum teste falhar por outro motivo, ele é relatado com a saída, sem correção fora do escopo

## Como testar

`npm run typecheck`, `npm test`, `node scripts/check-locales.mjs`, `node scripts/smoke.mjs`. Guardar o resultado como linha de base.
