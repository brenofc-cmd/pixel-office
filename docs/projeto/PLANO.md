# Plano

Três entregas, uma branch para cada. Uma entrega só começa depois do ok do dono na anterior.

## Entrega 1: Abrir o dia (`entrega-1-abrir-o-dia`)

- Entidade Objetivo: id, data, título, critério de pronto, status (`rascunho`, `aguardando_aprovacao`, `em_andamento`, `pausado`, `concluido`, `encerrado`)
- Cada tarefa do quadro ganha `objectiveId` opcional. Quadros antigos continuam abrindo.
- Tela "Abrir o dia": campo do objetivo e botão "Entregar ao CEO"
- O CEO devolve de 2 a 6 tarefas, cada uma com dono, critério de pronto e dependências. Nada começa antes da aprovação.
- Botões: Aprovar plano, Pedir ajuste, Cancelar

**Pronto quando:** um objetivo real vira plano, o dono aprova com um clique e as tarefas começam na ordem das dependências.

Tarefas: 001 a 006 em [tarefas/](tarefas/).

## Entrega 2: Sala de controle (`entrega-2-sala-de-controle`)

- Painel do objetivo: progresso, tarefa e estado de cada funcionário, o que espera pelo dono, gasto do dia e cota usada
- Pausar: não inicia novas tarefas. Parar tudo: interrompe também os turnos em andamento.

**Pronto quando:** sem abrir nenhum chat, o dono sabe quem faz o quê, o que travou e quanto gastou.

Tarefas: a definir no início da entrega.

## Entrega 3: Fechar o dia (`entrega-3-fechar-o-dia`)

- Relatório em Markdown salvo por data: concluído, não concluído e motivo, decisões que dependem do dono, gasto, sugestão para amanhã
- Cada item concluído traz prova: commit, arquivo ou resultado de teste. Sem prova, aparece como "não verificado".
- Números vêm do quadro, do git e do registro de gastos, nunca do texto de um agente
- Histórico dos dias anteriores
- Textos em português das telas novas e das telas principais (`locales/pt.json`). O que faltar cai no inglês.

**Pronto quando:** o dono fecha o dia e o relatório bate com o git e com o quadro.

Tarefas: a definir no início da entrega.

## Fora do escopo

Contas de usuário, nuvem, celular, 3D, novos temas, loja nova, publicar pacote, trocar de framework, reescrever `web/office.js`.
