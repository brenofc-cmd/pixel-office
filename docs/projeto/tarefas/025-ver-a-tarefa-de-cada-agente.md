# 025: Ver a tarefa de cada agente

Agentes: dev-backend (servidor) e dev-jogo (tela), em paralelo, sem arquivo em comum. Pedido do dono em 2026-12-23.

## O que muda na regra de privacidade

O dono autorizou mostrar na tela o título da sessão e a descrição curta do subagente. Continua proibido: abrir `.jsonl`, enviar `waitingFor`,
caminho completo ou qualquer outro texto, gravar em disco, registrar em log.

## Contrato

- `Visitor.task?: string`, uma linha, até 80 caracteres, sem quebras nem caracteres de controle. Sessão: `name` do comando, a não ser que seja o
  nome automático (pasta mais sufixo, como `pixel-office-00`). Subagente: `description` do meta. Sem texto, o campo não vai
- Mudança só de `task` também é enviada, sem mexer em `since`

## Servidor (`src/server/claude-sessions.ts`, `scripts/test-claude-sessions.mjs`, item 6 do contrato na 007)

- Uma leitura com falha ou demora mantém a última lista. Só na terceira falha seguida a lista esvazia com o motivo
- Subagente sem `finished` e com a mãe viva fica até 60 min sem atividade, não 10. Medido em 2026-12-23: os 61 subagentes dos últimos 4 dias tinham
  `finished: true`, então a marca é confiável e o prazo só cobre órfãos
- Sem tela aberta, a última lista é descartada: reabrir não mostra quem já saiu
- Teste: `task` chega cortada e limpa; texto marcado em `waitingFor` não sai; nenhum texto em log, nem em arquivo

## Tela (`web/visitors.js`, `web/app.js`, `locales/`)

- Etiqueta: nome, depois a tarefa em uma linha com reticências, depois estado e tempo. Quadro do clique e lista "+N": tarefa inteira
- Visitante esperando o dono: título da aba com a contagem, sem perder a da caixa de entrada; e notificação, se a opção já estiver ligada e a página em
  segundo plano. Uma vez por espera. O texto traz só o projeto, porque o Windows guarda as notificações. Clicar traz a página para a frente
- Tarefa só por `textContent`

## Critério de pronto

- 1, 8 e 20 visitantes com tarefas longas, em português, 1024 e 1366 px: estado inteiro, nada fora da cena
- Aviso prova-se com a página em segundo plano; quem já esperava ao abrir a página conta no título
- As quatro verificações e `npm run test:ui` passam. Uma prova com sessão real aberta nesta máquina
