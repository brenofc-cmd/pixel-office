# 002: Objetivo gravado no servidor

Agente: dev-backend. Depende de: 001. Antes, o `dev-arquiteto` confirma tipos e rotas das tarefas 002 a 005 e o `dev-lider` grava o resultado aqui.

## Objetivo

Criar a entidade Objetivo e ligar tarefas a ela, sem rota nem tela.

- Arquivo novo `src/server/objectives.ts`, gravado em `objectives.json` na pasta de dados do escritório
- Campos: `id`, `date` (dia local), `title`, `doneWhen`, `status` e `plan` (vazio até o CEO responder)
- Status: `rascunho`, `aguardando_aprovacao`, `em_andamento`, `pausado`, `concluido`, `encerrado`, só com as passagens válidas entre eles
- Um objetivo aberto por vez em cada escritório
- `Task` ganha `objectiveId?` e `doneWhen?`

## Arquivos permitidos

`src/server/objectives.ts` (novo), `src/server/board.ts`, `scripts/test-objectives.mjs` (novo), `package.json` (só a linha `test`).

## Critério de pronto

- Quadro antigo, sem `objectiveId`, abre com as mesmas tarefas, notas e ideias
- Título vazio é recusado; segundo objetivo aberto é recusado; passagem de status inválida é recusada
- Objetivo gravado volta igual depois de reabrir o arquivo; arquivo corrompido não derruba o servidor

## Como testar

`npm test`, com `test-objectives.mjs` cobrindo cada item acima em pasta temporária.
