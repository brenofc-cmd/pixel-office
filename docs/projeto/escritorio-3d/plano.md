# Escritório 3D: plano

23/12/2026. Fontes, links e datas em `E:\dev\escritorio-3d-plano\pesquisa.md`. Marcas: **[F]** fato conferido, **[H]** hipótese, **[R]** recomendação.

## Conclusão

1. Dá para fazer, sem jogar fora o que existe: os dados reais continuam iguais e o 3D entra como uma tela nova, ao lado da 2D. **[R]**
2. Já há vários escritórios 3D de agentes, quase todos com dias ou semanas de vida. Nos que abrimos, nenhum junta um andar por projeto, a sua sala no topo e personagens com vida própria. **[F]**
3. O maior risco é o peso neste computador. Por isso o primeiro passo é um prédio pequeno, só para medir. **[R]**

## O que os outros fazem e vale trazer

| Ideia | De onde | Quando | Motivo |
|---|---|---|---|
| Aviso "precisa de você" visível de longe, no andar | [claude-pixel-office](https://github.com/BramHagen/claude-pixel-office), Fallout Shelter | Agora | É a informação mais útil; bonito sem informar é a queixa que se repete |
| Prédio que abre, com elevador para pular de andar | [mac-tower](https://github.com/VuVietAnh2309/mac-tower-skill), [claude-office](https://github.com/paulrobello/claude-office) (2D) | Agora | É a sua ideia, já provada por outros |
| Livres tomam café, conversam e descansam | [claude-pixel-office](https://github.com/BramHagen/claude-pixel-office) | Agora | A nossa tela 2D já tem regras parecidas |
| Modo econômico | [mac-tower](https://github.com/VuVietAnh2309/mac-tower-skill) | Agora | Memória e placa de vídeo modestas |
| O mesmo tipo de agente é sempre o mesmo personagem | [agent-office](https://github.com/PeterHasitschka/agent-office) (2D) | Agora | Resolve o "agente que some" |
| Histórico do que cada agente fez; resumo de ontem | [agents-observe](https://github.com/simple10/agents-observe), [Star Office](https://github.com/ringhyacinth/Star-Office-UI) | Depois | Útil, mas não depende do 3D |
| Dar ordens clicando no personagem | [Claw3D](https://github.com/iamlukethedev/Claw3D), [MiniEmpireOS](https://github.com/erenayd58/miniempireos) | Depois | Muda o produto de "ver" para "mandar"; pede decisão própria |
| Cidade, carros, clima, primeira pessoa | mac-tower e outros | Não fazer | Pesa e não informa |
| Copiar um projeto inteiro | todos | Não fazer | Novos demais, ou exigem trocar a nossa base |

## Decisão técnica **[R]**

**3D de verdade com aparência de blocos (voxel), feito com Three.js, em uma página nova servida pelo programa atual.**

- **Por que blocos:** combina com o visual de hoje, é leve e os bonecos podem ser montados em código, com as cores e funções que já existem. Evita depender de desenho de terceiros. Se faltar móvel, os pacotes [KayKit](https://kaylousberg.itch.io/furniture-bits) são livres, inclusive para uso comercial **[F]**.
- **Por que Three.js:** licença livre (MIT), funciona sem etapa de montagem, como o resto da tela **[F]**. Fica guardado no computador, sem internet. É dependência nova: precisa do seu ok.
- **Câmera:** prédio aberto na frente, três distâncias (prédio, andar, pessoa). Ela nunca se move sozinha.
- **Convivência com a 2D:** a 2D segue como está e continua sendo a padrão. O 3D abre em outro endereço, numa cópia separada da que você usa. Se o 3D falhar, a 2D não percebe.
- **Peso:** 7,9 GB de memória no total e 1,1 GB livre na medição de hoje; vídeo Intel UHD 630 e GeForce GT 710 **[F]**. Regras: 30 quadros por segundo no máximo, menos quando nada se move, parado com a aba oculta, sem sombras em tempo real, detalhes só no andar em foco. Usar uma tela por vez, 2D ou 3D.

**O que se aproveita [F]**, em `E:\dev\pixel-office-projetos`:

- Dados: sessões, projeto, responsável e estado, lidos a cada 3 s (`src/server/claude-sessions.ts:13-28`) e enviados à tela (`src/server/index.ts:1695-1699`). Uma página nova em `web/` já é servida (`src/server/index.ts:645`).
- Divisão por projeto (`web/projects.js:46`) e função de cada agente (`web/archetypes.js:19`).
- Vida ociosa: personalidades (`web/office.js:682-691`), escolha do que fazer (`web/office.js:569`), conversas (`web/office.js:832`) e volta à mesa quando há trabalho (`web/office.js:548`).
- **Atenção:** essa vida só existe no escritório dos funcionários. No andar dos projetos, todos ficam sentados (`web/projects.js:282`). As regras servem de modelo; o código é ligado ao desenho 2D.

**Novo:** prédio, câmera, bonecos em blocos, caminhos e elevador, equipe fixa.

## O prédio **[R]**

- **Topo:** sala do CEO, você, com seus objetos e o logo da sua empresa.
- **Meio:** um andar por projeto, com cor e placa próprias, mesa do responsável na frente e a equipe atrás.
- **Térreo:** cozinha, sofás e entrada, comuns a todos. **Em volta:** terreno simples.

| Projetos | O que acontece |
|---|---|
| 1 | Prédio baixo: térreo, um andar e o topo. Tudo legível de uma vez |
| 5 | Sete níveis. De longe, cor e aviso por andar; os nomes aparecem ao aproximar |
| 12 | Catorze níveis. De longe só cor, número de agentes e aviso. O painel do elevador lista os andares, com quem espera por você primeiro |

Os andares não trocam de lugar. Projeto sem conversa aberta apaga a luz e sai do prédio no dia seguinte.

## Regra da vontade própria **[R]**

A tela não pode mentir, então o estado real sempre manda:

| Estado real | O que se vê |
|---|---|
| Trabalhando | Na mesa, digitando. Se estava na cozinha, o sinal de trabalho acende na hora e ele volta |
| Esperando você | Na mesa, mão levantada, aviso no andar. Nunca passeia |
| Livre | Vontade própria: café, sofá, conversa, janela ou a própria mesa, sempre com sinal de "livre" |

- **Personalidade:** cada um tem um jeito fixo (cafezeiro, sociável, sonhador) que muda a chance de cada escolha. São sorteios simples, sem gastar cota de IA.
- **Quem some ao terminar:** hoje o subagente só aparece enquanto trabalha (`src/server/claude-sessions.ts:183-188`). Proposta: **equipe fixa**. Os agentes que você já tem cadastrados viram moradores, com nome e mesa. Descansam como "livre" e vão à mesa quando são chamados. Agente avulso entra como visitante e vai embora pelo elevador.
- Isso exige que o servidor passe a ler a lista de agentes cadastrados: só o nome, nunca as instruções.

## Próximos passos

Cada etapa termina com algo para você ver e aprovar.

1. **Protótipo de peso.** Terreno, prédio de 3 andares, 10 bonecos em blocos e zoom, com dados de mentira. Medimos memória e fluidez aqui, e repetimos com 14 níveis e 40 bonecos. Se ficar pesado, paramos ou simplificamos.
2. **Dados reais.** Um andar por projeto, estados certos, aviso de longe. Conferido lado a lado com a 2D.
3. **Sua sala no topo,** com logo e objetos, e o elevador.
4. **Equipe fixa e vontade própria,** com a cozinha e os sofás do térreo.
5. **Acabamento:** aparência por função, 12 projetos, modo econômico. Só então você decide se o 3D vira a tela principal.

Antes da etapa 1, `CLAUDE.md` e `docs/projeto/PLANO.md` precisam mudar: os dois ainda listam 3D como "fora do escopo". Nada foi editado.

## Riscos e o que não se sabe

- **Memória e fluidez:** nenhum projeto parecido publica consumo de memória. Só o protótipo responde.
- **Subagente que cai sem avisar** pode aparecer trabalhando por até 1 hora (`src/server/claude-sessions.ts:31`). Já é assim na 2D, mas no 3D engana mais. **[H]** Um sinal de "sem notícia" resolve.
- **Formato dos dados:** a leitura dos subagentes não é oficial e pode mudar numa atualização do Claude Code.
- **Virar enfeite:** se a 2D responder mais rápido "quem precisa de mim?", o 3D falhou, mesmo bonito.
- **Opinião do público:** Reddit, X, LinkedIn e YouTube não abriram. As opiniões vêm quase só do Hacker News.
- **Projetos de referência:** lemos descrição e licença; o código deles não foi testado nem revisado.

## Suas decisões

1. **Aprovar o protótipo com Three.js (dependência nova)?** Recomendo sim: é pequeno e responde ao maior risco.
2. **Aparência de blocos ou realista?** Recomendo blocos: mais leve e com a cara do que você já tem.
3. **Equipe fixa que descansa, ou só quem está ativo?** Recomendo equipe fixa, sempre marcada como "livre". Sem ela, o prédio fica vazio na maior parte do tempo.

Na etapa 3 vou precisar do arquivo do logo e da lista dos seus objetos.
