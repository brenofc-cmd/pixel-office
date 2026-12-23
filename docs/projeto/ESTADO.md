# Estado

Primeiro arquivo lido e último escrito em toda sessão. Até 40 linhas.

Atualizado em: 2026-12-23

## Feito

- Preparação: `CLAUDE.md`, `docs/projeto/`, equipe `dev-*` e `.claude/settings.json`. Fork: `origin` é público, `upstream` é o original.
- Entrega 1, `entrega-1-abrir-o-dia`: 001 a 006 e 011. Provada com o Claude de verdade.
- Entrega 1B, `entrega-1b-agentes-claude-code`: 007 a 010, 022 e 023. Provada com sessões reais.
- Entrega 2, `entrega-2-sala-de-controle`: 012 a 016. Provada com o Claude de verdade (US$ 0,52).
- Entrega 3, `entrega-3-fechar-o-dia` (contém todas as outras): 017 a 021 e 024. Provada com o Claude de verdade (US$ 0,41).
- 025: tarefa de cada agente na etiqueta, aviso no título da aba e por notificação. Provada com um subagente real.

## Em andamento

Nada. As quatro entregas cumprem o "Pronto quando" do `PLANO.md`.

## Próximo passo

- Decisões do dono, abaixo. Cópia que o dono usa: `C:\Users\brend\pixel-office-usar`, com atalho na Área de Trabalho.

## Como testar

- As quatro verificações do `CLAUDE.md` e `npm run test:ui`. Claude simulado: `PIXEL_OFFICE_SDK_EXECUTABLE`, ver `scripts/test-control.mjs`.
- Não há Python nesta máquina: scripts em Node. O computador suspende sozinho e para tudo.

## Falhas conhecidas

- Turno cortado por reinício não entra em `costs.jsonl`: o gasto real fica um pouco acima do registrado.
- Modo manual: tarefa retida pelo teto perde a aprovação se o escritório reiniciar; precisa de Iniciar.
- Passar de um para vários escritórios deixa `events.jsonl` e `costs.jsonl` na pasta antiga. Já era assim no projeto original.
- Um CEO em modelo barato às vezes recusa entrega certa. Funcionário nem sempre indica prova: sai "não verificado".
- Notificação do Windows só testada com simulação. Sessão com nome automático aparece sem tarefa.

## Pendente do dono

- `npm audit`: 10 vulnerabilidades (1 crítica, 4 altas, 5 moderadas) em dependências do projeto original. Corrigir pede ok.
- GitHub: `entrega-3-fechar-o-dia` enviada ao `origin` em 2026-12-23, com ok do dono. `main` do fork segue igual ao original.
- Prova por teste no relatório: opcional, o dono informa o comando.
