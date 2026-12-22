# 012: O CEO confere cada tarefa

Agente: dev-backend. Depende de: 008. Entrega 2.

## Objetivo

- Tarefa criada pela aprovação do plano nasce com `review: true`: quando o funcionário diz que terminou, ela vai para `review`, não `done`
- O CEO é acordado, confere o resultado real (arquivos, git, saída de teste) contra o critério de pronto e decide: aprova (`done`) ou
  devolve ao funcionário com uma nota dizendo o que falta. Vale em todos os modos de trabalho, inclusive o manual
- A tarefa dependente só começa depois da aprovação do CEO
- Segunda devolução da mesma tarefa: ela fica `blocked`, o dono é avisado e nada mais é tentado nela sozinho
- O objetivo só conclui quando todas estiverem aprovadas
- Tarefa cujo dono é o próprio CEO não tem quem confira: o plano deve preferir funcionários; se houver uma, ela fica `review` para o dono

## Arquivos permitidos

`src/server/index.ts`, `objectives.ts`, `board.ts`, `office-tools.ts`, `locales/`, `scripts/test-objectives.mjs`.

## Critério de pronto

- Testes sem modelo cobrem: entrega vai para revisão, aprovação libera a dependente, devolução volta ao funcionário, segunda devolução
  bloqueia e chama o dono, objetivo pausado ou teto atingido não acorda o CEO, reinício com tarefa em revisão não a perde
- Funcionário não consegue aprovar a própria tarefa nem a de um colega
- Várias entregas ao mesmo tempo não geram revisão em dobro
- Quadro antigo e tarefas fora de objetivo continuam iguais

## Como testar

As quatro verificações do `CLAUDE.md`. Com o Claude de verdade, só na prova final da Entrega 2.
