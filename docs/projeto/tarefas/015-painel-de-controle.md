# 015: Painel da Sala de controle

Agente: dev-frontend. Entrega 2. Pode rodar junto com a 014.

## Objetivo

No quadro do objetivo (🎯), sem abrir nenhum chat, mostrar:

- Progresso do objetivo; por tarefa, dono, estado e motivo da espera (dependência, teto, em revisão pelo CEO, devolvida)
- Por funcionário: o que faz agora e em qual tarefa
- O que espera pelo dono, no topo, com atalho: permissões, perguntas, plano a aprovar, travadas, erro
- Gasto de hoje e teto. Cota usada; se `null` ou com `resetsAt` no passado, "ainda desconhecida"
- Botões Pausar, Parar tudo (confirma na própria tela) e Retomar, conforme `board.halt` (contrato na 014)
- Funciona também sem objetivo aberto

Os dados já chegam à tela: `board`, `e.pending`, `e.status`, `o.costs`, `state.quota`. Reaproveitar `inbox.js` e `costs.js`.

## Arquivos permitidos

`web/objective.js`, `web/objective.css`. Chaves novas com prefixo `ui.control`: listar no retorno os textos em inglês e turco.

## Critério de pronto

- Capturas com dados falsos: sem objetivo, em andamento, esperando o dono, pausado, parado, cota desconhecida
