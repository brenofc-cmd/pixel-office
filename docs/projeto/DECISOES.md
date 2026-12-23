# Decisões

Uma linha por decisão, com data e motivo.

| Data | Decisão | Motivo |
|---|---|---|
| 2026-12-22 | `CLAUDE_CODE_FORK_SUBAGENT=0` em `.claude/settings.json` | Sem isso o Claude Code roda subagentes em segundo plano e o líder não consegue esperar um terminar |
| 2026-12-22 | `disableBypassPermissionsMode: "disable"` em `.claude/settings.json` | Faz valer a regra "nunca usar bypassPermissions" nas sessões do Claude Code |
| 2026-12-22 | O commit de cada tarefa é feito pelo `dev-lider`, depois do APROVADO do `dev-qa` | Garante um commit por tarefa aprovada; backend e frontend não fazem commit |
| 2026-12-22 | Corrigir os testes no Windows antes de tudo (tarefa 001) | Sem testes rodando, o qa não pode aprovar nada |
| 2026-12-22 | Agentes de desenvolvimento com prefixo `dev-`; `ceo` virou `dev-lider` | CEO e funcionários são do produto. O prefixo separa os dois e evita que o escritório sobrescreva um agente de mesmo nome |
| 2026-12-22 | Novo agente `dev-jogo`, separado do `dev-frontend` | Ver os agentes trabalhando é o centro do produto, e `web/office.js` pede cuidado próprio |
| 2026-12-22 | O escritório também mostra os agentes do Claude Code, só para acompanhar (Entrega 1B) | Pedido do dono: o produto serve para ele ver seus agentes trabalhando |
| 2026-12-22 | Sessões vêm de `claude agents --json`; subagentes, dos arquivos `subagents/*.meta.json` da sessão | O comando é a forma oficial de ler o estado, mas não lista subagentes. Nenhum dos dois exige mudar a configuração do Claude Code |

## Entrega 1 (aprovadas pelo dono em 2026-12-22)

| Data | Decisão | Motivo |
|---|---|---|
| 2026-12-22 | O plano fica guardado no objetivo e só vira tarefa do quadro na aprovação | No modo autônomo, tarefa parada no quadro acorda o gerente, que pode iniciá-la sem aprovação |
| 2026-12-22 | Objetivos em arquivo próprio, `objectives.json`, ao lado de `board.json` | O quadro antigo continua abrindo sem conversão |
| 2026-12-22 | O teto de gasto também segura as próximas tarefas de um plano já aprovado | Hoje não segura: tarefa aprovada pelo dono segue com o teto atingido |

## Fatos do código (lidos em 2026-12-22, commit `b7b84f2`)

- O teto de gasto só impede o que o escritório inicia sozinho. Não segura o que o dono iniciou nem interrompe turno em andamento (`src/server/index.ts:318`).
- `after` só bloqueia o início. Dependência circular é recusada apenas na rota de edição da tela (`src/server/index.ts:877`); `Board.updateTask` não verifica.
- A tarefa não tem campo de prova nem critério de pronto. A Entrega 3 precisa criar o de prova.
- `quota.ts` guarda a cota só em memória: some ao reiniciar, até um agente responder de novo.
- `check-locales.mjs` falha se um idioma não tiver todas as chaves do inglês. Um `pt.json` parcial exige mudar essa verificação na Entrega 3.
- `bypassPermissions` ainda é uma opção de permissão dos funcionários (`src/server/index.ts:530`) e `HOST` pode tirar o servidor de 127.0.0.1 (`src/server/config.ts:146`).
- `claude agents --json` traz `pid, cwd, kind, startedAt, sessionId, name, status` (`busy`, `waiting`, `idle`) e, quando espera, `waitingFor`. Conferido nesta máquina com a versão 2.1.355.
- Os `.meta.json` de subagente trazem `agentType, description, model, finished`, entre outros. Formato não documentado: pode mudar em uma atualização.

## Durante a execução

| Data | Decisão | Motivo |
|---|---|---|
| 2026-12-22 | Entregas seguidas, sem ok entre elas | Pedido do dono |
| 2026-12-22 | Teste de tela próprio (`scripts/lib/browser.mjs`), no Chrome ou Edge já instalado, fora do `npm test` | O critério das entregas é o que o dono vê e clica. Evita dependência nova |
| 2026-12-22 | Agentes em paralelo, liberado pelo dono, só em arquivos que não se cruzam. O `dev-qa` confere uma cópia congelada do índice do git | Pedido do dono, para acelerar. Consome a cota mais rápido |
| 2026-12-22 | O CEO revisa cada tarefa do plano, usando a etapa `review` que o quadro já tem | Pedido do dono: o CEO ordena tudo e garante que foi feito direito. Custa um turno do CEO por revisão |
| 2026-12-22 | A revisão do CEO não substitui a prova da Entrega 3 | O CEO também é um modelo e pode errar; commit, arquivo e teste são verificados pelo servidor |
| 2026-12-22 | Claude simulado por `PIXEL_OFFICE_SDK_EXECUTABLE`, só para teste | Testar pausa e parada sem gastar cota |
| 2026-12-22 | Prova por teste só roda o comando que o dono puser em `config.json` | O servidor executa sem perguntar: não pode vir de um agente. Sem comando, sai "não verificado" |
| 2026-12-22 | Não havia rota de pausar: `pausado` só nascia no reinício | Achado do `dev-arquiteto`; a 014 cria |
| 2026-12-22 | Visitante mostra só pasta do projeto, tipo e estado, sem título da sessão nem descrição do subagente | A 010 mostrou que o Claude Code gera o título a partir da conversa, e o plano proíbe conteúdo de conversa na tela |
| 2026-12-23 | Pedido de permissão mostra o comando inteiro, com caracteres invisíveis escritos por extenso | A 021 mostrou que o dono aprovava sem ver o que ia rodar |
| 2026-12-23 | Comando de teste do dono, ao abrir com `--dir`, só pela variável `PIXEL_OFFICE_TEST_COMMAND` | Nesse modo o `config.json` fica na pasta em que os agentes escrevem |
| 2026-12-23 | Visitante mostra o título da sessão e a descrição curta do subagente | Autorizado pelo dono: sem isso ele não sabia em que cada agente trabalha. Substitui a decisão de 22/12. Só na tela: nada é gravado nem registrado |

## Entrega 4 (pedido do dono em 2026-12-23; resultado ainda sem aprovação dele e sem commit)

| Data | Decisão | Motivo |
|---|---|---|
| 2026-12-23 | Projeto: dentro de um repositório git, o repositório; fora dele, cada conversa, e só se juntam as de mesma pasta e mesmo título. Pasta pessoal e raiz do disco nunca contam como repositório | Duas conversas na mesma pasta podem ser projetos diferentes; duas no mesmo repositório são o mesmo |
| 2026-12-23 | Responsável é a sessão interativa mais antiga do projeto. Projeto só com segundo plano mostra a sessão, sem responsável | Nada de personagem inventado |
| 2026-12-23 | Sessão de segundo plano sem processo aberto vai para o arquivo "em segundo plano", sem sala nem alarme | Sessões antigas bloqueadas chamariam o dono para sempre |
| 2026-12-23 | Andar dos projetos em cena própria (`web/projects.js`), com abas; `web/visitors.js` removido | Cabe qualquer quantidade sem mexer no escritório, e ninguém aparece duas vezes |
| 2026-12-23 | O dono é representação: fica à mesa, sem digitar. Nome em `ownerName`, vazio por padrão | A cena só mostra atividade real |
| 2026-12-23 | A notificação do Windows traz a pasta, não o nome do projeto | O nome do projeto pode ser o título da conversa, e o Windows guarda notificações |
| 2026-12-23 | Dar ordens a sessões do Claude Code pelo escritório ficou fora | Só investigado; ver o relatório da entrega |
| 2026-12-23 | Conversa renomeada fora de git mantém a sala | A sala trocava de lugar e de cor quando o título mudava. Corrigido antes de o líder pedir para deixar como limite; ele decide se fica |

## Entrega 5 (pedido do dono em 2026-12-23; falta a aprovação dele e o commit)

| Data | Decisão | Motivo |
|---|---|---|
| 2026-12-23 | Aparência do andar dos projetos sai do nome da função (`web/archetypes.js`), só para quem não tem aparência própria | O sorteio pelo id deixava todos genéricos; o dono pediu |
| 2026-12-23 | Só o nome do subagente define a função. Responsável é supervisão; sessão extra é generalista | Título de conversa é texto livre e daria função errada |
