# 006: Prova da Entrega 1

Agente: dev-qa. Depende de: 005. **Gasta cota do Claude: pedir ok do dono antes.**

## Objetivo

Provar o critério de pronto da entrega com um objetivo real e pequeno.

## Arquivos permitidos

Nenhum do projeto. O trabalho dos funcionários acontece em um repositório git temporário, fora deste.

## Critério de pronto

- Um objetivo real vira um plano de 2 a 6 tarefas
- Um clique aprova, e as tarefas começam na ordem das dependências (conferido em `events.jsonl`)
- O gasto é registrado em `costs.jsonl`
- Um quadro antigo abre sem erro
- Reiniciar no meio de uma tarefa não perde o objetivo nem o plano. Registrar o que acontece com a tarefa interrompida
- `npm run typecheck`, `npm test`, `node scripts/check-locales.mjs` e `node scripts/smoke.mjs` passam

## Como testar

Escritório com `PIXEL_OFFICE_HOME` descartável, um gerente e dois funcionários, teto de gasto diário baixo. Anexar os trechos dos arquivos acima ao resultado.
