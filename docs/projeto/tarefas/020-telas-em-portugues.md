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
