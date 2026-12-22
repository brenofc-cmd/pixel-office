# 003: O CEO devolve um plano

Agente: dev-backend. Depende de: 002.

## Objetivo

O gerente (`manager: true`) recebe o objetivo e devolve um plano estruturado, sem criar tarefa no quadro.

- Ferramenta nova `submit_plan`, só para o gerente: de 2 a 6 itens, cada um com título, detalhe, dono, critério de pronto e dependências entre os itens
- O plano fica guardado no objetivo, que passa a `aguardando_aprovacao`
- Validação: quantidade, dono existente, critério preenchido, dependência existente e sem ciclo. Erro volta ao CEO com o motivo, para ele corrigir
- Enquanto o plano não é aprovado, o gerente não consegue usar `assign_task`, `start_task` nem `promote_idea`
- Instrução do pedido de plano em `locales/`, com título, critério de pronto e lista de funcionários

## Arquivos permitidos

`src/server/objectives.ts`, `src/server/office-tools.ts`, `src/server/index.ts` (só o encaixe), `locales/en.json`, `locales/tr.json`, `scripts/test-objectives.mjs`.

## Critério de pronto

- Plano válido é guardado e nenhuma tarefa aparece no quadro
- São recusados, com motivo claro: 1 item, 7 itens, dono inexistente, critério vazio, dependência circular
- Funcionário que não é gerente não consegue enviar plano
- Nos três modos de trabalho, nada começa antes da aprovação

## Como testar

`npm test` e `node scripts/check-locales.mjs`. Os testes chamam a ferramenta direto, sem modelo.
