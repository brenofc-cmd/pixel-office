# 013: Claude simulado para os testes

Agente: dev-backend. Entrega 2. Pode rodar junto com a 012 e a 020.

## Objetivo

Rodar plano, aprovação, execução e interrupção sem gastar cota.

- `src/server/sdk.ts` (novo): se `PIXEL_OFFICE_SDK_EXECUTABLE` existir, devolve `{ pathToClaudeCodeExecutable }`, espalhado nas opções dos
  três `query()` (dois em `employee.ts`, um em `meeting.ts`). O servidor avisa no console quando a variável está ativa
- `scripts/lib/fake-claude.mjs` (novo): JSON por linha. Responde `control_request` (`initialize`, `interrupt`); a cada mensagem emite
  `system/init`, `assistant` e `result` com custo falso. O texto recebido escolhe o roteiro: responder, demorar até o interrupt, ou chamar
  ferramenta do escritório (`submit_plan`, `update_task`) por `mcp_message`. Hipótese: esta é a parte incerta, provar primeiro
- `meeting.ts`: registrar o id da sessão do resumo em `officeSessions`, para reunião não virar visitante

## Arquivos permitidos

`src/server/sdk.ts`, `employee.ts`, `meeting.ts`, `scripts/lib/fake-claude.mjs`, `scripts/test-control.mjs` (novo), `package.json` (linha `test`).

## Critério de pronto

- `scripts/test-control.mjs` sobe o servidor, entrega um objetivo, recebe o plano, aprova, vê as tarefas na ordem e interrompe uma demorada
- Sem a variável, nada muda. Nenhum processo sobra ao fim
