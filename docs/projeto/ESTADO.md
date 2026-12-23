# Estado

Primeiro arquivo lido e último escrito em toda sessão. Até 40 linhas.

Atualizado em: 2026-12-23, 7:15

## Feito

- Preparação: `CLAUDE.md`, `docs/projeto/`, equipe `dev-*` e `.claude/settings.json`. Fork: `origin` é público, `upstream` é o original.
- Entrega 1, `entrega-1-abrir-o-dia`: 001 a 006 e 011. Provada com o Claude de verdade.
- Entrega 1B, `entrega-1b-agentes-claude-code`: 007 a 010, 022 e 023. Provada com sessões reais.
- Entrega 2, `entrega-2-sala-de-controle`: 012 a 015 aprovadas pelo `dev-qa` com o Claude simulado.
- Entrega 3, `entrega-3-fechar-o-dia` (contém todas as outras): 017 a 020 aprovadas pelo `dev-qa`.

## Em andamento

- 016 e 021: provas das entregas 2 e 3 com o Claude de verdade, na cópia `scratchpad/e3`. Teto de US$ 2 em cada uma.

## Próximo passo

1. Registrar as provas. 2. Atualizar `C:\Users\brend\pixel-office-usar`. 3. Atalho para o dono. 4. Orientação final.

## Como testar

- As quatro verificações do `CLAUDE.md` e `npm run test:ui`. Claude simulado: `PIXEL_OFFICE_SDK_EXECUTABLE`, ver `scripts/test-control.mjs`.
- Não há Python nesta máquina: scripts em Node. O computador suspende sozinho e para tudo.

## Falhas conhecidas

- Turno cortado por reinício não entra em `costs.jsonl`: o gasto real fica um pouco acima do registrado.
- Modo manual: tarefa retida pelo teto perde a aprovação se o escritório reiniciar; precisa de Iniciar.
- Passar de um para vários escritórios deixa `events.jsonl` e `costs.jsonl` na pasta antiga. Já era assim no projeto original.
- Ao reabrir a tela, o estado antigo de um visitante aparece por cerca de 1 s.

## Pendente do dono

- `npm audit`: 10 vulnerabilidades (1 crítica, 4 altas, 5 moderadas) em dependências do projeto original. Corrigir pede ok.
- Nada foi enviado ao GitHub: as branches só existem nesta máquina. Push pede ok.
- Prova por teste no relatório: opcional, o dono informa o comando.
