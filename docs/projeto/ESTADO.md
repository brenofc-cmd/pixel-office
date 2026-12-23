# Estado

Primeiro arquivo lido e último escrito em toda sessão. Até 40 linhas.
Atualizado em: 2026-12-23

## Feito

- Preparação: `CLAUDE.md`, `docs/projeto/`, equipe `dev-*` e `.claude/settings.json`. Fork: `origin` é público, `upstream` é o original.
- Entregas 1 (001 a 006, 011) e 1B (007 a 010, 022, 023). Provadas com o Claude de verdade e com sessões reais.
- Entrega 2, `entrega-2-sala-de-controle`: 012 a 016. Provada com o Claude de verdade (US$ 0,52).
- Entrega 3, `entrega-3-fechar-o-dia` (contém todas as outras): 017 a 021 e 024. Provada com o Claude de verdade (US$ 0,41).
- 025: tarefa de cada agente na etiqueta, aviso no título da aba e por notificação. Provada com um subagente real.

## Em andamento

- Entrega 4, `entrega-4-projetos-e-personagens`: 026 a 028 prontas, conferidas pelo `dev-qa` e aprovadas pelo dono em 2026-12-23.
  Andar dos projetos (sala do dono, uma sala por projeto, responsável e agentes) e personagens redesenhados. Vista funcionando com sessões reais em 2026-12-23.

## Próximo passo

- 029: personagens menos genéricos, pedido do dono ao aprovar a Entrega 4.
- Decisões do dono, abaixo. Cópia que o dono usa: `C:\Users\brend\pixel-office-usar`, com atalho na Área de Trabalho.

## Como testar

- As quatro verificações do `CLAUDE.md` e `npm run test:ui`. Claude simulado: `PIXEL_OFFICE_SDK_EXECUTABLE`, ver `scripts/test-control.mjs`.
- Não há Python nesta máquina: scripts em Node. O computador suspende sozinho e para tudo.

## Falhas conhecidas

- Turno cortado por reinício não entra em `costs.jsonl`; em modo manual, tarefa retida pelo teto perde a aprovação no reinício.
- Passar de um para vários escritórios deixa `events.jsonl` e `costs.jsonl` na pasta antiga. Já era assim no projeto original.
- Um CEO em modelo barato às vezes recusa entrega certa. Funcionário nem sempre indica prova: sai "não verificado".
- `smoke` e `test-claude-sessions` têm limites de tempo curtos: rode sozinhos, não em paralelo.
- Notificação do Windows só testada com simulação. Sessão com nome automático aparece sem tarefa. Digitar e ficar sentado se parecem em tamanho real.

## Pendente do dono

- `npm audit`: 10 vulnerabilidades (1 crítica, 4 altas, 5 moderadas) em dependências do projeto original. Corrigir pede ok.
- GitHub: `entrega-3-fechar-o-dia` enviada ao `origin` em 2026-12-23, com ok do dono. `main` do fork segue igual ao original.
