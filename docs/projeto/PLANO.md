# Plano

Quatro entregas, uma branch para cada, na ordem 1, 1B, 2, 3. Uma entrega só começa depois do ok do dono na anterior.

## Entrega 1: Abrir o dia (`entrega-1-abrir-o-dia`)

- Entidade Objetivo: id, data, título, critério de pronto, status (`rascunho`, `aguardando_aprovacao`, `em_andamento`, `pausado`, `concluido`, `encerrado`)
- Cada tarefa do quadro ganha `objectiveId` opcional. Quadros antigos continuam abrindo.
- Tela "Abrir o dia": campo do objetivo e botão "Entregar ao CEO"
- O CEO devolve de 2 a 6 tarefas, cada uma com dono, critério de pronto e dependências. Nada começa antes da aprovação.
- Botões: Aprovar plano, Pedir ajuste, Cancelar

**Pronto quando:** um objetivo real vira plano, o dono aprova com um clique e as tarefas começam na ordem das dependências.

Tarefas: 001 a 006 em [tarefas/](tarefas/).

## Entrega 1B: Seus agentes do Claude Code (`entrega-1b-agentes-claude-code`)

- O escritório mostra as sessões do Claude Code abertas neste computador e os subagentes delas, cada um como personagem visitante
- Cada um mostra nome, projeto e estado: trabalhando, esperando o dono, parado. Quem termina vai embora
- Só acompanha: não envia mensagem, não aprova, não interrompe, não gasta cota
- O conteúdo das conversas nunca é lido para a tela, gravado nem registrado. Exceção autorizada pelo dono em 2026-12-23: o título da sessão e a descrição curta do subagente aparecem na tela

**Pronto quando:** o dono abre o Claude Code em qualquer projeto, chama um subagente, e vê os dois no escritório com o estado certo em até 10 segundos.

Tarefas: 007 a 010 em [tarefas/](tarefas/).

## Entrega 2: Sala de controle (`entrega-2-sala-de-controle`)

- Painel do objetivo: progresso, tarefa e estado de cada funcionário, o que espera pelo dono, gasto do dia e cota usada
- Pausar: não inicia novas tarefas. Parar tudo: interrompe também os turnos em andamento.
- O CEO comanda e confere (pedido do dono em 2026-12-22): cada tarefa entregue passa pela revisão dele contra o critério de pronto.
  Ele aprova ou devolve dizendo o que falta. Na segunda devolução da mesma tarefa, para e chama o dono

**Pronto quando:** sem abrir nenhum chat, o dono sabe quem faz o quê, o que travou e quanto gastou. Nenhuma tarefa do plano fecha sem a revisão do CEO.

Tarefas: 012 a 016 em [tarefas/](tarefas/).

## Entrega 3: Fechar o dia (`entrega-3-fechar-o-dia`)

- Relatório em Markdown salvo por data: concluído, não concluído e motivo, decisões que dependem do dono, gasto, sugestão para amanhã
- Cada item concluído traz prova: commit, arquivo ou resultado de teste. Sem prova, aparece como "não verificado".
- Números vêm do quadro, do git e do registro de gastos, nunca do texto de um agente
- Histórico dos dias anteriores
- Textos em português das telas novas e das telas principais (`locales/pt.json`). O que faltar cai no inglês.

**Pronto quando:** o dono fecha o dia e o relatório bate com o git e com o quadro.

Tarefas: 017 a 021 em [tarefas/](tarefas/).

## Fora do escopo

Contas de usuário, nuvem, celular, 3D, novos temas, loja nova, publicar pacote, trocar de framework, reescrever `web/office.js`.
