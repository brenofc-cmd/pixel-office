# 027: Personagens com mais definição

Agente: dev-jogo. Pedido do dono em 2026-12-23: "melhorar o design dos personagens e a qualidade".

## Objetivo

Todo personagem (funcionário, visitante, editor, retrato, dono) fica mais bem desenhado, em pixel art e no estilo atual, sem mudar a assinatura
`drawPerson(b, ox, oy, e, o)` nem o formato de `look`.

- Definição: contorno colorido (tom escuro da própria peça, não preto uniforme), sombra e luz coerentes (luz do alto à esquerda), dobra na roupa,
  sombra da cabeça no pescoço, gola, punho, cinto, sapato com sola
- Proporção: cabeça arredondada em vez de bloco, ombro e braço com forma, mão separada do corpo. A figura continua em 32x48 com os pés no mesmo lugar
- Rosto: olhos legíveis, sobrancelha, nariz e boca discretos, bochecha; funciona em pele clara e escura
- Cabelo: volume com 3 tons e mechas, inclusive de costas e de lado
- Poses: sentado, digitando e esperando distinguíveis de relance, também de costas. Digitar: mãos alternando no teclado. Pose nova `o.anim = "await"`:
  em pé, virado para a frente, uma mão erguida chamando e a outra na cintura
- Papéis: campo opcional `e.role`: `owner`, `lead` ou `agent`. Quem não tem não muda. `lead`: crachá e prancheta ou colete que se vejam em 1x. `owner`:
  blazer e detalhe dourado. O sinal não depende só de cor
- Função `window.agentLook(id, role)` que dá, sempre igual para o mesmo id, uma aparência variada: pele, 8 ou mais cabelos, roupas, acessórios, corpo

## Como

Desenho novo em `web/people.js`, carregado depois de `office.js`. Em `office.js`, só os ganchos mínimos (`personShapes` continua servindo de base).
Desempenho: 40 personagens a 60 quadros. Se usar leitura de pixels, guarde o resultado em cache limitado, por aparência, pose e quadro.

## Arquivos permitidos

`web/people.js` (novo), `web/office.js` (ganchos e correções de desenho em `personShapes`), `web/index.html` e as outras páginas que desenham personagem
(só a linha do script), `web/chareditor.js` (só se a prévia precisar), `web/sprites.html`.

## Critério de pronto

- Todas as opções do editor continuam desenhando, reconhecíveis, sem erro, nas quatro direções; aparência salva antes abre igual em peças e cores
- Antes e depois lado a lado: a diferença é clara em tamanho real, não só ampliada
- `test-layout`, `test-market` e `test:ui` passam

## Situação

Conferida pelo `dev-qa`. O colete do responsável tem a cor da sala (`e.roleColor`). Digitar e ficar sentado seguem parecidos em tamanho real. Falta a aprovação do dono e o commit.
