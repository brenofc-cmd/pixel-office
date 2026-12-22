# 011: Duplo clique em Aprovar e teste de tela

Agente: dev-frontend. Depende de: 006. Fecha a Entrega 1.

## Objetivo

- Duplo clique em Aprovar não fecha a janela "Abrir o dia". Causa: em `wireModal` (`web/app.js`), o segundo clique cai no
  fundo escuro porque o cartão encolheu. Um clique simples no fundo continua fechando qualquer janela
- Guardar em `scripts/lib/browser.mjs` o controlador de navegador usado na prova (Chrome ou Edge já instalado, sem dependência
  nova), e um teste de tela `scripts/test-ui.mjs` que cobre este defeito com dados falsos e sem chamar modelo nenhum

## Arquivos permitidos

`web/app.js` (só `wireModal`), `scripts/lib/browser.mjs` (novo), `scripts/test-ui.mjs` (novo), `package.json` (só um comando novo `test:ui`).

## Critério de pronto

- `npm run test:ui` passa com a correção e falha sem ela
- Sem navegador instalado, o teste avisa e termina sem erro. `npm test` continua sem depender de navegador
- O teste usa pasta de dados e perfil do navegador temporários, e encerra só o que abriu

## Como testar

`npm run test:ui`, com e sem a correção. Depois as quatro verificações de sempre.
