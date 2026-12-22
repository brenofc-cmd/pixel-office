# 017: Prova de cada tarefa

Agente: dev-backend. Entrega 3. Depende de: 012 (mesmos arquivos). Pode rodar junto com a 015.

## Contrato

- `Task.proof?: { kind: "commit"|"file"|"test"; ref: string; by: string; at: number }`. Quadro antigo abre sem conversão
- O funcionário indica em `update_task`. É só indicação: quem verifica é o servidor, a cada fechamento, e o resultado não fica na tarefa
- `commit`: `^[0-9a-f]{7,40}$`, existe, está em algum ref, data >= criação da tarefa. `execFile`, no `cwd` do dono da tarefa
- `file`: caminho real dentro do `cwd`, não vazio, alterado depois da criação da tarefa
- `test`: só o comando do dono, lido na partida (modo global: `offices[].testCommand` do `config.json`; modo projeto: só `PIXEL_OFFICE_TEST_COMMAND`), com limite de tempo. O texto do agente é ignorado
- Falhou, faltou ou sem comando: "não verificado" e o motivo. Diz o que foi conferido ("o commit existe"), não que o critério foi cumprido

## Arquivos permitidos

`src/server/proof.ts` (novo), `board.ts`, `office-tools.ts`, `locales/`, `scripts/test-proof.mjs` (novo).

## Critério de pronto

- Hash falso, commit antigo, caminho fora da pasta, atalho para fora e arquivo vazio saem "não verificado"
