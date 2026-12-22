# 005: Tela "Abrir o dia"

Agente: dev-frontend. Depende de: 004.

## Objetivo

Tela única para entregar o objetivo e aprovar o plano.

- Campos: objetivo e critério de pronto. Botão "Entregar ao CEO"
- Plano: cada tarefa com dono, critério de pronto e do que depende
- Botões: Aprovar plano, Pedir ajuste (abre campo de texto), Cancelar
- Botão de acesso na barra da página principal, com aviso quando há plano esperando aprovação
- Estados: vazio, CEO planejando, aguardando aprovação, em andamento, erro, sem gerente no escritório

## Arquivos permitidos

`web/objective.js` (novo), `web/objective.css` (novo), `web/index.html`, `web/app.js` (só o encaixe das mensagens), `locales/en.json`, `locales/tr.json`.

## Critério de pronto

- Os seis estados aparecem corretamente e vêm do servidor
- Recarregar a página mantém o estado
- Clique duplo em "Aprovar plano" aprova uma vez só
- Título com HTML aparece como texto
- As telas que já existiam continuam abrindo, sem erro no console

## Como testar

Servidor com `PIXEL_OFFICE_HOME` descartável, abrindo cada estado no navegador com dados de teste em `objectives.json`. Os textos ficam em inglês até a Entrega 3.

## Contrato e textos (já prontos no servidor)

- Rotas, campos e regras: seção "Contrato" de [004](004-aprovar-e-executar.md)
- Textos: `ui.objective.*` em `locales/en.json` e `tr.json`. Use essas chaves; crie outra só se faltar
- Encaixes que já existem: `panelHooks`, `wireModal`, `officeApi`, `cur()` e `openTask` em `web/app.js`; `api`, `t`, `toast` e `escapeHtml`. Siga o padrão de `web/progress.js`
- Como `board.objective` já chega com o quadro, `web/app.js` pode nem precisar mudar
- "CEO planejando" é `rascunho`. Se o gerente estiver `idle` ou `error`, mostre que parou sem plano e o botão de pedir de novo
- `pausado`: aviso e botão Retomar. Tarefa em `todo` sem `autoStart`, `blocked`: botão Iniciar (`POST /board/tasks/:id/start`)
- `web/activity.js` também é permitido: o evento `objective` traz `data.status`; em `{state}` vai o texto de `ui.objective.st.*`
