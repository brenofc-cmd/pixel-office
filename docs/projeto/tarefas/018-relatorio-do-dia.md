# 018: Relatório do dia no servidor

Agente: dev-backend. Entrega 3. Depende de: 014 e 017.

## Contrato

- `<pasta de dados>/reports/AAAA-MM-DD.md`, data local, escrita atômica. Histórico é a lista dos arquivos. Incluir `reports` em `LEGACY_DATA` e
  `RESERVED_OFFICE_IDS`
- Rotas em `/api/offices/:office`: `POST /day/close` devolve `{date, markdown}` (409 se já está fechando); `GET /reports` devolve `{dates}`;
  `GET /reports/:date` valida `^\d{4}-\d{2}-\d{2}$`
- Seções: objetivo e hora; Concluído (tarefa, dono, prova); Não concluído (motivo: estado, dependência, teto, parado); Decisões suas; Gasto;
  Git (commits do dia); Testes; Amanhã
- Fontes: quadro, eventos, gastos e git. Nota de agente só em "travada", com o rótulo "nota do agente (não verificada)"
- Fechar de novo no mesmo dia sobrescreve. Só se fecha hoje. Objetivo aberto não muda de estado: aparece como não concluído
- Amanhã, sem modelo, até 3 itens: decisões pendentes; travadas; retomar o objetivo; conferir não verificados; ideias novas.
  Sem nada: "Abrir um novo objetivo"
- `GET /reports/:date`: 400 com data fora do formato, 404 sem relatório daquele dia
- `testCommand`, lido na partida: modo global, `offices[].testCommand` ou a raiz do `config.json` (o primeiro, se virar vários); modo projeto ignora o arquivo e aceita só `PIXEL_OFFICE_TEST_COMMAND` (primeiro escritório)
- O teste roda uma vez por fechamento, na pasta do primeiro dono que o pediu; dono com outra pasta sai "não verificado"

## Arquivos permitidos

`src/server/report.ts` (novo), `ledger.ts`, `config.ts`, `index.ts`, `locales/` (inclui os textos da 019, prefixo `ui.report`),
`scripts/test-report.mjs` (novo), `package.json` (testes da 017 e da 018).

## Critério de pronto

- Com repositório, quadro e gastos temporários, cada número do relatório bate com a fonte. Dia vazio e pasta sem git funcionam
