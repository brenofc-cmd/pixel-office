# 014: Pausar e Parar tudo

Agente: dev-backend. Entrega 2. Depende de: 012 e 013.

## Contrato

- `halt?: "pause" | "stop"` em `store.setMeta("_office","halt",...)`: sobrevive ao reinício e vai em `boardPayload` como `board.halt`
- Rotas em `/api/offices/:office`: `POST /pause`, `POST /stop-all`, `POST /resume`. `/objective/resume` usa a mesma retomada
- As três respondem o quadro (`boardPayload`). Com o escritório parado, também dão 409 `/board/ideas/:id/promote` com `start` e `/objective/resume` sem objetivo pausado (este como antes)
- Pausar: objetivo `em_andamento` vira `pausado`. Turno em andamento termina. Chat do dono e mensagens entre colegas seguem
- Parar tudo, nesta ordem: grava `stop`; encerra reunião sem resumo e aborta resumo em curso; interrompe todos com
  `interrupt({task:"todo",resume:false})`; limpa `taskQueue`; tarefa ainda `doing` volta a `todo` sem `autoStart`
- Tarefa interrompida: `todo`, com nota "parada pelo dono" e sessão preservada. Planejamento interrompido: objetivo fica `rascunho`
- Mensagem nova do dono no chat de um funcionário, com o escritório parado, é atendida: só o que o dono pede na hora roda
- Retomar: limpa `halt`, `objectives.resume` se `pausado`, `launch` do que tem `autoStart` e nada aberto, `runObjective`, `poke()` em todos,
  `nudgeManager` e a revisão do CEO (012)
- Teto atingido: Retomar não inicia tarefa sozinho (nem a que o dono iniciou); ela fica com `capWait` e começa quando o teto subir ou virar o dia. A tarefa guarda `startedBy`
- Recado entre colegas com o escritório parado não é entregue (a ferramenta responde isso, também ao CEO); pausado, segue

## Nada recomeça sozinho: pontos a segurar

`launch`, `runObjective`, `afterTurn` (em `pause` entrega só dono e colegas; em `stop`, nada), `deliverHeld` (em `stop` responde vazio a quem espera),
`runRetry`, `recover`, `startDiscovery`, `managerNeeded`, a revisão do CEO, atualização automática, `checkStuck`, `reviveTask` e `planBlock`
(barra `assign_task`, `start_task`, `promote_idea` do CEO). 409 com texto claro em `/board/tasks/:id/start`, `/board/start-all`,
`/board/discover`, `/objective`, `/approve`, `/adjust`.

## Arquivos permitidos

`src/server/index.ts`, `employee.ts`, `meeting.ts`, `locales/` (inclui os textos da 015, prefixo `ui.control`), `scripts/test-control.mjs`.

## Critério de pronto

- Com o Claude simulado: pausar e parar durante tarefa, reunião, planejamento e revisão; reiniciar parado; retomar. Nada começa sozinho
- Parar tudo encerra os turnos em até 5 s

## Acréscimos vindos da 012

- Tarefa que esperava o dono (`needsBoss`) e que ele devolve para `todo` recomeça sozinha, com o escritório em andamento, e zera `returns`
- O funcionário mover a própria entrega de `review` para `doing`/`todo` não pode zerar o limite de duas chamadas ao CEO
- Textos `ui.control.*` prontos em inglês, turco e português: `scratchpad/p015/keys.json`. Entram em `en` e `tr`; o português fica para a 020
