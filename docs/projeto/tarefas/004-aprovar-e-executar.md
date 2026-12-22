# 004: Aprovar, ajustar, cancelar e executar na ordem

Agente: backend. Depende de: 003.

## Objetivo

Rotas do objetivo e início das tarefas depois da aprovação.

- Rotas: criar objetivo e entregar ao CEO, ler o atual, aprovar, pedir ajuste (com texto), cancelar. Toda mudança é enviada às telas abertas
- Aprovar cria as tarefas no quadro com `objectiveId` e `after`, e inicia pelo `launch` que já existe em `src/server/index.ts`
- Pedir ajuste devolve o objetivo a `rascunho` e manda o texto ao CEO. Cancelar passa a `encerrado`
- Quando todas as tarefas do objetivo ficam `done`, ele passa a `concluido`
- Teto de gasto atingido: a aprovação é recusada com aviso, e as próximas tarefas do plano esperam. Seguem quando o teto sobe ou o dia vira
- Sem gerente no escritório: a entrega ao CEO é recusada com aviso
- Lógica em `objectives.ts`, com o início das tarefas recebido como função, para testar sem modelo

## Arquivos permitidos

`src/server/objectives.ts`, `src/server/index.ts` (rotas e encaixe), `src/server/events.ts` (novos tipos de evento), `locales/en.json`, `locales/tr.json`, `scripts/test-objectives.mjs`, `scripts/smoke.mjs`.

## Critério de pronto

- Plano A, B depois de A, C depois de B: só A começa; B começa quando A fica `done`; C, quando B fica `done`
- Aprovar duas vezes não duplica tarefas
- Cancelar antes da aprovação não deixa tarefa no quadro
- Com o teto atingido, nenhuma tarefa nova do plano começa
- Servidor reiniciado com plano aguardando aprovação: o plano continua lá e pode ser aprovado

## Como testar

`npm test` para as regras. `node scripts/smoke.mjs` para as rotas que não chamam modelo (criar com título vazio, aprovar sem plano).
