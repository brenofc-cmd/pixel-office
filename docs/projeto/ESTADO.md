# Estado

Primeiro arquivo lido e último escrito em toda sessão. Até 40 linhas.

Atualizado em: 2026-12-22

## Feito

- Preparação: `CLAUDE.md`, `docs/projeto/`, equipe `dev-*` em `.claude/agents/` e `.claude/settings.json`.
- Fork criado: `origin` é `brenofc-cmd/pixel-office` (público), `upstream` é o projeto original.
- Dependências instaladas com `npm ci`.
- Tarefas 001 a 006 aprovadas pelo dono.

## Em andamento

- Entrega 1, branch `entrega-1-abrir-o-dia`. 001 a 005 feitas. Falta a 006, a prova com um objetivo real.

## Próximo passo

1. Dono: ok para a 006, que gasta cota.
2. Entrega 1B: mostrar os agentes do Claude Code (tarefas 007 a 010).

## Linha de base (2026-12-22, código original, Windows, Node 26)

- Passam: `typecheck`, build, `check-locales`, `smoke`, `test-layout`, `test-market`
- Falham com `ERR_UNSUPPORTED_ESM_URL_SCHEME`: `test-archive`, `test-digest`, `test-integrations`, `test-progress`,
  `test-retry`, `test-skills`. É a tarefa 001.

## Pendente do dono

- `npm audit` aponta 10 vulnerabilidades em dependências do projeto original (1 crítica, 4 altas, 5 moderadas), todas com
  correção disponível. Se atingem o nosso uso local: não verificado. Corrigir muda o `package-lock.json` e pede ok.
- Nada foi enviado ao GitHub: a branch só existe nesta máquina. Push pede ok.
