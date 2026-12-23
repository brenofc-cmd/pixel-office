# 026: Projetos e nome do dono no servidor

Agente: dev-backend. Pedido do dono em 2026-12-23: cada projeto com um responsável e seus agentes, e o dono no escritório dele.

## Regra de agrupamento (decidida, em `DECISOES.md`)

1. Sessão dentro de um repositório git (a pasta dela ou uma acima tem `.git`): o projeto é o repositório. Todas as sessões dele ficam juntas
2. Fora de repositório: cada conversa é um projeto. Só se juntam as de mesma pasta e mesmo título
3. A pasta pessoal do usuário e a raiz do disco nunca contam como repositório
4. Responsável: a sessão interativa mais antiga do projeto (`startedAt`, depois id). As outras são "sessão", não responsáveis
5. Subagente fica no projeto da sessão que o chamou

## Contrato da mensagem (dev-frontend e dev-jogo leem daqui)

- `Visitor` ganha `projectId: string` e, só no responsável, `lead: true`. `project` passa a ser o nome do projeto: no caso 1, o nome da pasta do
  repositório; no caso 2, o título da conversa, ou a pasta se não houver título
- `projectId` é opaco (contador em memória por chave, como `p1`): não pode ser caminho nem hash de caminho. Estável enquanto o servidor vive
- `kind: "background"` do comando: usa `state` quando não há `status`: `blocked` vira `waiting`, `working`/`running`/`busy` viram `working`, resto `idle`
- `parked: true` na sessão `background` sem `pid` (não há processo aberto): não conta como projeto, não é responsável, `projectId` vazio
- `init` ganha `owner: string` (nome configurado, vazio se não houver) e mudança em configurações é enviada como `{type:"owner", owner}`
- `ownerName` em `config.json`, padrão vazio. Em `GET/PUT /api/settings`: uma linha, até 40 caracteres, sem controle; vazio apaga. Campo de texto no
  painel de configurações, perto de `visitors`. Textos em `en`, `pt` e `tr`. Nenhum nome real no código

## Privacidade

Vale o item 6 da 007 com a 025. Novo: do comando também se leem `kind`, `state` e só a presença de `pid`. Procurar `.git` é só checar se existe; nada é
aberto. O caminho nunca sai do servidor nem vai para log. Guardar em memória o resultado da busca do `.git` por pasta, com validade curta.

## Arquivos permitidos

`src/server/claude-sessions.ts`, `src/server/config.ts`, `src/server/index.ts` (só configurações, `init` e envio), `web/settings.js`, `web/index.html` (só o
campo), `locales/`, `scripts/test-claude-sessions.mjs`, `scripts/smoke.mjs` (só se preciso).

## Critério de pronto

- Testes: mesma pasta sem git e títulos diferentes dão dois projetos; mesma pasta com git e títulos diferentes, um; subpasta do repositório, um; mesma
  pasta e título, um; pasta pessoal com `.git` ainda separa; sessão sem título; responsável mais antigo; ele sai e outro assume, com o mesmo `projectId`
  no caso 1; `background` com e sem `pid`
- Nenhum caminho completo, `waitingFor` ou texto de conversa na mensagem ou no log
- `ownerName` inválido é recusado; salvo, sobrevive a reinício
- As quatro verificações do `CLAUDE.md` passam

## Detalhes fechados na execução

- `parked`: nunca `lead`, mantém `project` e `state`; os subagentes dela não são enviados. Subagente herda `project` e `projectId` da mãe
- Conversa sem título fora de git nunca se junta a outra. Projeto só com `background` não tem `lead`
- Renomear a conversa fora de git mantém o `projectId`, a não ser que o título novo já seja de outro projeto ou outra sessão ainda use o id antigo
- Notificação do sistema: só o nome da pasta
