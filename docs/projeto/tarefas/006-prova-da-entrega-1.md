# 006: Prova da Entrega 1

Agente: dev-qa. Depende de: 005. **Gasta cota do Claude: ok dado pelo dono em 2026-12-22, com teto de US$ 2 no total.**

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

## Limites desta prova

- Teto total de US$ 2, somando todas as tentativas. Acima de US$ 1,50, não iniciar mais nada.
- Modelo mais barato. Pasta de dados e repositório temporários. Nunca `bypassPermissions`.
- Encerrar só os processos que a própria prova iniciou.

## Resultado, parte 1: pela API (2026-12-22)

Aprovado pelo `dev-qa`. Plano de 2 tarefas, ordem das dependências, reinício, quadro antigo e teto conferidos. Gasto: US$ 0,2291.
Um turno cortado pelo reinício não entra em `costs.jsonl`: o gasto real é um pouco maior que o registrado.

## Parte 2: pela tela

O critério da entrega é o clique do dono, então falta provar pela tela, no navegador:

- Abrir o dia, escrever o objetivo e entregar ao CEO, tudo por cliques e digitação na página
- O plano aparece na tela com dono, critério de pronto e dependências. Um clique em Aprovar inicia as tarefas
- Duplo clique em Aprovar não inicia nada em dobro
- A tela mostra o objetivo concluído ao fim. Sem erros no console
- Pedir ajuste e Cancelar: só conferir que os botões aparecem e que Cancelar encerra sem criar tarefa

## Resultado, parte 2 (2026-12-22)

Aprovado pelo `dev-qa` no Chrome, com cliques e digitação reais. Gasto somado das duas partes: cerca de US$ 0,67.
Defeito achado: duplo clique em Aprovar fecha a janela. Vira a tarefa 011.
Não verificado: enviar o texto de Pedir ajuste ao CEO, cancelar durante o planejamento, pausa e teto pela tela.
