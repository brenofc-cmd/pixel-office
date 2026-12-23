# 028: O andar dos projetos

Agente: dev-jogo. Depende de: 026 e 027. Contrato da mensagem na 026.

## Objetivo

Uma segunda cena, o andar dos projetos, mostra a hierarquia: o dono em cima, na sala dele; embaixo, uma sala por projeto, com placa, o responsável e os
agentes dele. O escritório dos funcionários continua como está.

- Duas abas em cima da cena, `data-floor="projects"` e `data-floor="office"`, com contagem: projetos e quantos esperam o dono. A escolha fica em
  `localStorage`. Sem escolha: projetos, se houver sessão; senão, escritório
- Os visitantes saem do escritório (apareceriam duas vezes): `web/visitors.js` sai, e o que serve dele (tempo, quadro do clique, textos) vem para cá
- Sala do dono: central, no alto, mais nobre (tapete, mesa grande, janela), com o nome vindo de `owner` (vazio: texto neutro traduzido). O personagem é
  representação: fica à mesa, sem digitar nem andar. Um quadro na parede mostra números reais: projetos, trabalhando, esperando você
- Sala de projeto (`data-project="<projectId>"`): placa com o nome, piso e parede próprios, mesa do responsável em destaque com a palavra "responsável" na
  etiqueta, mesas dos agentes na frente. Uma linha ou corredor liga cada sala à do dono. Projeto sem subagente: só o responsável, sem mesa fantasma
- Outras sessões do mesmo projeto ficam na sala, com etiqueta de sessão
- Estado: trabalhando senta e digita, tela acesa; esperando o dono usa a pose `await`, balão e a sala inteira se destaca (também na placa, com texto);
  parado fica sentado, tela apagada. Sala com alguém esperando é encontrada de relance
- `parked` não vira sala nem alarme: um arquivo discreto "em segundo plano (N)" que abre a lista
- Etiquetas em DOM, `textContent`: nome ou tipo, tarefa em uma linha com reticências, estado e tempo. Clique abre o quadro com o texto inteiro
- Sem sessão ou com a leitura desligada: a sala do dono e uma frase dizendo o que fazer

## Tamanho

Colunas conforme a quantidade: 1, 2, 3; 4 em 2x2; 5 e 6 em 3x2; mais que isso, 3 colunas com rolagem vertical. Em tela estreita, menos colunas. A sala cresce
com os agentes; nada se sobrepõe. Escala em passos que mantêm o pixel nítido (2, 1,5, 1,25, 1): com poucos projetos, tudo maior. Mais de 12 agentes numa
sala: "+N", que abre a lista. Ordem estável: a sala não muda de lugar quando o estado muda.

## Como

Canvas e código próprios em `web/projects.js` e `web/projects.css`. `office.js` só ganha o necessário para não desenhar quando está escondido. Reaproveite os
desenhos globais dele (`drawPerson`, `outlineRect`, `drawPlant`...). Parar de desenhar quando a aba do navegador ou o andar está escondido; respeitar
movimento reduzido. O editor de móveis e a reunião abrem no escritório: trocar de andar sozinho.

## Arquivos permitidos

`web/projects.js` e `web/projects.css` (novos), `web/visitors.js` (remover), `web/office.js` (encaixe), `web/app.js` (mensagens), `web/index.html`, `web/people.js` (ajuste pequeno),
`locales/`, `scripts/test-ui.mjs` (testes novos), `scripts/check-locales.mjs` (prefixo), `src/server/index.ts` não.

## Critério de pronto

- 0, 1, 2, 5 e 12 projetos, a 1366 e 1024 px, em português: nada sobreposto, nada cortado sem reticências, hierarquia clara sem explicação
- `test:ui` prova: mesma pasta com títulos diferentes dá duas salas; subagente na sala da mãe; um responsável por sala; retângulos das salas e das etiquetas sem
  sobreposição com 1, 2, 5 e 12; título com HTML aparece como texto; troca de aba; `parked` sem sala
- Título da aba do navegador e notificação de espera (025) continuam, sem contar `parked`

## Situação

Conferida pelo `dev-qa`, e os cinco defeitos leves foram corrigidos depois. `parked` aparece como "parada, sem processo aberto". Falta a aprovação do dono e o commit.
