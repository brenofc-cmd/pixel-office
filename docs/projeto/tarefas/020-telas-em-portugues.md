# 020: Telas em português

Agente: dev-frontend. Entrega 3. Pode começar já; completa no fim com as chaves novas.

- `locales/pt.json` parcial, português do Brasil, direto e claro. O que faltar cai no inglês (o servidor já mescla)
- `scripts/check-locales.mjs`: `en` e `tr` continuam estritos. Só `pt` é parcial: proíbe chave que não exista no inglês, exige as mesmas
  variáveis `{...}` e todas as chaves dos prefixos obrigatórios
- Obrigatórios: `ui.objective`, `ui.board`, `ui.chat`, `ui.costs`, `ui.strip`, `ui.inbox`, `ui.toast`, `ui.legend`, `ui.settings`, `ui.visitors`,
  `ui.control`, `ui.report`, `server.objective`, `server.report`, `server.halt`, `status`, e as soltas `ui.title`, `ui.brand`, `ui.hireButton`,
  `ui.offlineBanner`, `ui.closedBanner`. Prefixo que ainda não existe no inglês não é erro
- `web/shared.js`: `LOCALE_TAG` do português vira `pt-BR`
- Textos que instruem os agentes: traduzir só se vierem nos prefixos acima, sem mudar nome de ferramenta nem de estado
- Arquivos: `locales/pt.json`, `scripts/check-locales.mjs`, `web/shared.js` (só `LOCALE_TAG`)
- Pronto quando: `check-locales` falha ao faltar chave obrigatória, sobrar chave ou faltar em `en`/`tr`. Capturas das telas principais em
  português, sem texto cortado

## Segunda parte (2026-12-22)

Contratar e configurar o CEO são os primeiros passos do dono, então também entram como obrigatórios: `ui.hire`, `ui.profile`, `ui.perms`,
`ui.models`, `ui.efforts`, `ui.presets`, `ui.welcome`, `ui.meeting`, `ui.activity`, `ui.events`, `ui.away`, `ui.notify`, `ui.themes`.
"0 nota" vira "0 notas": ajuste mínimo do plural em `t()` de `web/shared.js`, só para o português.

## Correção depois da 1ª reprovação (2026-12-22)

Em 1024x700 o topo em português corta "Reunião" e deixa "+ Contratar" fora da tela (em inglês já cortava "+ Hire").

- O topo cabe inteiro a partir de 1024 px, em português e em inglês, com folga para mais um botão ("Fechar o dia", da 019): compactar ou
  esconder rótulos secundários, mantendo o nome na dica do mouse e no `aria-label`
- Arquivo a mais: `web/style.css` (só o topo). Em 1366 px nada muda. "1 dias" em `ui.costs.days` vira "1 dia"
