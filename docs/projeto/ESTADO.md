# Estado

Primeiro arquivo lido e último escrito em toda sessão. Até 40 linhas.

Atualizado em: 2026-12-22

## Feito

- Preparação: `CLAUDE.md`, `docs/projeto/`, equipe `dev-*` em `.claude/agents/` e `.claude/settings.json`.
- Fork criado: `origin` é `brenofc-cmd/pixel-office` (público), `upstream` é o projeto original. Dependências instaladas.
- Entrega 1, branch `entrega-1-abrir-o-dia`: 001 a 006 e 011. Provada com o Claude de verdade, pela API e pela tela (cerca de US$ 0,67).

## Em andamento

- Entrega 1B, branch `entrega-1b-agentes-claude-code`: 007 e 008 feitas, 009 em andamento.
- Em paralelo, em cópias (`git worktree list`): 012 na branch `entrega-2-sala-de-controle`, 013 em `tmp-013`, 020 em `tmp-020`.

## Próximo passo

1. 009 e 010. 2. Entrega 2: 012 a 016. 3. Entrega 3: 017 a 021. Todas já escritas em `tarefas/`.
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
