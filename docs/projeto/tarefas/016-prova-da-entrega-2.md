# 016: Prova da Entrega 2

Agente: dev-qa. Depende de: 012 a 015. Claude de verdade: ok do dono, teto de US$ 2.

- Pela tela: Pausar, Parar tudo no meio de um turno, Retomar até concluir
- O CEO confere cada tarefa. Uma entrega errada de propósito volta ao funcionário. Medir o custo de uma revisão
- O painel responde quem faz o quê, o que travou e quanto gastou, e bate com `board.json` e `costs.jsonl`
- As quatro verificações e `npm run test:ui` passam

## Resultado (2026-12-23): aprovada

Claude de verdade (Haiku 4.5), pela tela em português. Gasto registrado: US$ 0,52.
Parar tudo em 1,3 s e nenhum gasto registrado nos 45 s seguintes. O CEO percebeu um arquivo trocado e devolveu. Também recusou uma entrega certa: na segunda
devolução a tarefa parou e chamou o dono, como previsto. Cada conferência custou de US$ 0,020 a 0,029.
Não verificado: gasto dos turnos interrompidos, que não entra em `costs.jsonl`.
