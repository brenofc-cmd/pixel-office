# 007: Ler as sessões do Claude Code

Agente: dev-backend. Depende de: Entrega 1 fechada.

## Objetivo

Arquivo novo `src/server/claude-sessions.ts` que descobre quem está trabalhando fora do escritório.

- Sessões: `claude agents --json`, a cada poucos segundos e só com alguma tela aberta. Nunca duas chamadas ao mesmo tempo
- Subagentes: `~/.claude/projects/<projeto>/<sessão>/subagents/*.meta.json`, só das sessões vivas
- Saída por agente: id, sessão mãe, nome ou tipo, descrição curta, projeto (nome da pasta), estado, desde quando
- Os funcionários do próprio escritório não aparecem de novo como visitantes
- Sem Claude Code instalado, comando com erro ou formato diferente: lista vazia e motivo, sem derrubar o servidor

## Arquivos permitidos

`src/server/claude-sessions.ts` (novo), `scripts/test-claude-sessions.mjs` (novo), `package.json` (só a linha `test`),
`src/server/employee.ts` (só registrar o id da sessão, item 2 do contrato).

## Critério de pronto

- Com dados falsos: sessão ocupada, esperando e parada; subagente ativo e terminado; JSON inválido; pasta inexistente
- Nenhum trecho de conversa aparece na saída nem nos registros: o teste procura um texto marcado e não acha
- Nada é escrito em `~/.claude`

## Como testar

`npm test`, com comando e pasta falsos. Uma leitura real nesta máquina, mostrando só quantidade e estados.

## Contrato (dev-arquiteto, vale para 007, 008 e 009; H = hipótese)

1. Tipos: `Visitor { id; kind: "session"|"subagent"; parentId?; name; task?; project; state: "working"|"waiting"|"idle"; since: number }`
   e `Snapshot { list: Visitor[]; reason: null|"off"|"missing"|"failed"|"format" }`. `id` é o sessionId ou `sessionId/agent-xxx`.
   `busy/waiting/idle` viram `working/waiting/idle`; outro valor vira `idle`. `since`: última troca de estado vista. Na sessão, 0
   ("desconhecido": a tela mostra só o estado) na primeira leitura e na primeira depois de uma falha, de ficar desligado ou sem tela;
   sessão que surge depois usa `startedAt`.
   (Mudou na 025: uma falha ou demora mantém a última lista; só a terceira seguida esvazia com o `reason`. Sem lista anterior, o motivo
   vai na primeira. Sem tela aberta a lista é descartada. Subagente sem `finished`: 60 min sem atividade, não os 10 do item 3.) No subagente, na primeira vez, a data do meta.
   Mensagem `{type:"visitors", ...Snapshot}` e campo `visitors` no `init`. Global, não por escritório. Sem rota nova.
   Envia só se mudou. `setTimeout` encadeado de 3 s, só com cliente conectado; conexão dispara leitura já. Desligado: não lê nada,
   envia uma vez lista vazia com `"off"`. Chave `visitors` nas configurações, ligada por padrão, checkbox `data-key="visitors"`.
2. Funcionários ficam fora: `export const officeSessions = new Set<string>()` em `employee.ts`, preenchido na mensagem `init` do SDK.
   O leitor ignora esses ids e os subagentes deles. Não filtrar por pasta: esconderia sessão do dono.
   H: não se sabe se sessões do SDK aparecem no comando. A 007 confere na leitura real.
3. Subagente ativo: `finished !== true`, sessão mãe viva, e data do `agent-xxx.jsonl` vizinho (só `stat`, nunca abrir) depois do início
   da sessão e há menos de 10 min. Sem `.jsonl`, usar a data do meta. Estado sempre `working`.
   Procurar em `<dir>/projects/*/<sessionId>/subagents`.
4. Mundo (009): visitantes em pontos livres e alcançáveis, fora de móveis, portas e entrada; lounge, depois arquivo, depois o resto.
   Subagente no ponto livre mais próximo da mãe. Parados no lugar, fora de `emps`, sem bloquear caminho nem ocupar mesa. Recalcular quando
   `office.scene` mudar. Máximo 12: quem espera, depois sessões, depois subagentes; o resto em "+N" no lounge. Escondidos no editor.
   Encaixe em `office.js`: `items(t)` e `overlay(t)` no desenho; clique e hover só se nenhum funcionário for achado.
   `drawPerson` com transparência e anel tracejado. Recriar etiquetas se `setEmployees` as apagar.
5. Testes: `PIXEL_OFFICE_CLAUDE_BIN` (se `.mjs`, roda com `process.execPath`) e `PIXEL_OFFICE_CLAUDE_DIR` (padrão `CLAUDE_CONFIG_DIR` ou
   `~/.claude`), lidas a cada ciclo.
6. (Mudou na 025.) Privacidade: do comando, só `sessionId, cwd, status, startedAt, name`; do meta, só `agentType, finished, description`.
   Vai à tela o tipo (40), `basename(cwd)` e `task`: `name` da sessão (menos o automático, pasta mais sufixo) ou `description` do subagente,
   uma linha, até 80, sem controle. Nunca abrir `.jsonl`, enviar `waitingFor`, caminho completo ou outro texto, nem gravar em disco. Não
   registrar `task`, saída do comando nem texto de erro de JSON: só o `reason`. Na tela, `textContent`.
7. Windows: `execFile` sem shell, `windowsHide`, limite de 10 s e de 1 MB. `ENOENT` vira `missing`; erro ou demora, `failed`; formato, `format`.
