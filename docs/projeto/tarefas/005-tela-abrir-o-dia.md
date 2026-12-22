# 005: Tela "Abrir o dia"

Agente: frontend. Depende de: 004.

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
