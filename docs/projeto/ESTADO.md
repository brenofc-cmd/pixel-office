# Estado

Primeiro arquivo lido e último escrito em toda sessão. Até 40 linhas.

Atualizado em: 2026-12-22

## Feito

- Preparação: `CLAUDE.md`, `docs/projeto/`, equipe `dev-*` em `.claude/agents/` e `.claude/settings.json`.
- Fork criado: `origin` é `brenofc-cmd/pixel-office` (público), `upstream` é o projeto original. Dependências instaladas.
- Entrega 1, branch `entrega-1-abrir-o-dia`: 001 a 006 e 011. Provada com o Claude de verdade, pela API e pela tela (cerca de US$ 0,67).

## Em andamento (2026-12-22, 15:30)

Cópias de trabalho: ver `git worktree list`. Trabalho sem commit nelas ainda espera o `dev-qa`.

- Entrega 1B (pasta principal): 007, 008, 009 e 022 com commit. 010 reprovada uma vez (título da sessão vinha da conversa); correção feita,
  prova sendo repetida.
- Entrega 2: 013 com commit em `tmp-013`, já juntada à branch da entrega. 012 (cópia `e2`) reprovada uma vez, corrigida, em conferência.
  015 (cópia `t015`) feita, espera a 014 para ser conferida; textos em `scratchpad/p015/keys.json`.
- Entrega 3: 020 (cópia `t020`) reprovada uma vez, corrigida, em conferência.
- Depois da 012: 014 e 017 em paralelo só se não tocarem os mesmos arquivos (as duas mexem em `locales/`).

## Próximo passo

1. 009 e 010. 2. Entrega 2: 012 a 016. 3. Entrega 3: 017 a 021. Todas já escritas em `tarefas/`.
- O dono aprovou em 2026-12-22 seguir sem parar entre as entregas e criar as tarefas das entregas 2 e 3 sem pedir ok.
  Claude de verdade só na prova final de cada entrega, teto de US$ 2 em cada uma.

## Como testar

- As quatro verificações do `CLAUDE.md` e `npm run test:ui` (tela no Chrome já instalado, sem gastar).
- Não há Python nesta máquina: scripts em Node.

## Falhas conhecidas

- Turno cortado por reinício não entra em `costs.jsonl`: o gasto real fica um pouco acima do registrado.
- Não verificado pela tela: enviar texto de Pedir ajuste, cancelar durante o planejamento, pausa e teto.

## Pendente do dono

- `npm audit` aponta 10 vulnerabilidades em dependências do projeto original (1 crítica, 4 altas, 5 moderadas), todas com
  correção disponível. Se atingem o nosso uso local: não verificado. Corrigir muda o `package-lock.json` e pede ok.
- Nada foi enviado ao GitHub: as branches só existem nesta máquina. Push pede ok.
