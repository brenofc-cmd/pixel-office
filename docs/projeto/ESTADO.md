# Estado

Primeiro arquivo lido e último escrito em toda sessão. Até 40 linhas.

Atualizado em: 2026-12-22

## Feito

- Preparação: `CLAUDE.md`, `docs/projeto/`, equipe `dev-*` em `.claude/agents/` e `.claude/settings.json`.
- Fork criado: `origin` é `brenofc-cmd/pixel-office` (público), `upstream` é o projeto original. Dependências instaladas.
- Entrega 1, branch `entrega-1-abrir-o-dia`: 001 a 006 e 011. Provada com o Claude de verdade, pela API e pela tela (cerca de US$ 0,67).
- Entrega 1B, branch `entrega-1b-agentes-claude-code`: 007 a 010 e 022. Provada com sessões reais (cerca de US$ 0,33).

## Em andamento

Cópias de trabalho: `git worktree list`. O que está sem commit nelas espera o `dev-qa`.

- Entrega 2, cópia `e2`: 012 e 013 com commit. 014 em andamento. 015 feita na cópia `t015`. Conferir 014 e 015 juntas, depois 016.
- Entrega 3: 017 (`t017`) e 018 (`t018`) em andamento, 019 (`t019`) feita. Conferir as três juntas, depois 021.
- 020 (`t020`) parada: reprovada duas vezes, a segunda por 2 px em 1366 px. Correção conhecida (1.5em para 1.25em), espera o ok do dono.
- Cópia para o dono usar: `C:\Users\brend\pixel-office-usar`. Atualizar a cada entrega aprovada.

## Próximo passo

1. Entrega 2: 014 a 016. 2. Entrega 3: 017 a 021. Todas já escritas em `tarefas/`.
- O dono aprovou em 2026-12-22 seguir sem parar entre as entregas e criar as tarefas das entregas 2 e 3 sem pedir ok.
  Claude de verdade só na prova final de cada entrega, teto de US$ 2 em cada uma.

## Como testar

- As quatro verificações do `CLAUDE.md` e `npm run test:ui` (tela no Chrome já instalado, sem gastar).
- Não há Python nesta máquina: scripts em Node.

## Falhas conhecidas

- Turno cortado por reinício não entra em `costs.jsonl`: o gasto real fica um pouco acima do registrado.
- Não verificado pela tela: enviar texto de Pedir ajuste, cancelar durante o planejamento, pausa e teto.

## Pendente do dono

- `npm audit` aponta 10 vulnerabilidades em dependências do projeto original (1 crítica, 4 altas, 5 moderadas), todas com
  correção disponível. Se atingem o nosso uso local: não verificado. Corrigir muda o `package-lock.json` e pede ok.
- Nada foi enviado ao GitHub: as branches só existem nesta máquina. Push pede ok.
