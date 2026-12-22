# 009: Visitantes no escritório

Agente: dev-jogo. Depende de: 008. O `dev-arquiteto` escolhe antes onde eles ficam, sem ocupar as 12 mesas.

## Objetivo

Cada sessão e subagente aparece como personagem, visualmente diferente dos funcionários, com nome, projeto e estado.

- Subagente fica perto da sessão que o chamou
- Esperando o dono chama atenção; trabalhando anima; parado fica parado
- Clique mostra os detalhes. Não há chat

## Arquivos permitidos

`web/visitors.js` (novo), `web/office.js` (só o encaixe), `web/index.html`, `web/app.js` (só a mensagem), `locales/`.

## Critério de pronto

- 0, 1, 8 e 20 visitantes funcionam; o que não couber aparece como contagem
- Os funcionários e o editor de móveis continuam iguais
- `test-layout` e `test-market` passam

## Como testar

Dados falsos no navegador para cada estado e quantidade.
