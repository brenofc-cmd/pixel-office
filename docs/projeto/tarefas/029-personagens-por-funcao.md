# 029: Personagens por função

Agente: dev-jogo. Depende de: 027 e 028. Pedido do dono em 2026-12-23: "melhorar o design dos personagens, acho que ainda estão muito genéricos".

## Objetivo

No andar dos projetos, dá para dizer a função de cada um sem ler a etiqueta, e duas pessoas da mesma função continuam diferentes.

- `web/archetypes.js`: 8 arquétipos (supervisão, pesquisa, programação, design, conferência, planejamento, escrita, generalista), cada um com roupa,
  2 ou 3 cores, acessório, objeto de mesa e gesto de trabalho
- Nome para arquétipo: palavra inteira ou pedaço entre hífens, sem acento, pt e en. Ordem: conferência, planejamento, supervisão, design, pesquisa, escrita,
  programação; o resto é generalista. Só o nome de subagente conta: nome de sessão é texto livre (a sessão extra é generalista, o responsável é supervisão)
- Por id, sempre igual: gênero, pele, cabelo, altura, rosto, sobrancelha, nariz, boca, volume do cabelo e um traço marcante
- Gesto só com estado "working". Parado: braços cruzados. Esperando: em pé, mão erguida
- Vale só para quem não tem aparência própria: os traços vão em `e.arch`, fora do formato de `look`

## Arquivos permitidos

`web/archetypes.js` (novo), `web/people.js`, `web/office.js` (3 linhas), `web/projects.js`, `web/index.html`, `scripts/test-archetypes.mjs` (novo), `package.json` (teste).

## Critério de pronto

- `typecheck`, `build`, `test-layout`, `test-market`, `test-archetypes`, `check-locales`, `test-ui` e `smoke` passam
- Funcionários contratados e aparências salvas desenham igual a antes

## Situação

Feita pelo `dev-jogo`, verificações passando. 3000 desenhos sem arquétipo comparados com o commit anterior: nenhum diferente.
Falta conferência do `dev-qa`, aprovação do dono e commit. Vistas de costas e de lado têm só a roupa do tronco, sem os detalhes (o andar só mostra de frente).
