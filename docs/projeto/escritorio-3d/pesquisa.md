# Escritório 3D de agentes — pesquisa de mercado

Consulta: 23/12/2026. Só leitura; nada baixado, instalado ou clonado (uma página em PDF foi salva sozinha pela ferramenta de leitura e não foi usada).
Marcas: **[fato]** aberto na fonte; **[relato]** opinião de usuário/autor; **[hipótese]** conclusão minha; **[não confirmado]** só resumo de busca.
"Push" = campo `pushed_at` da API do GitHub. Estrelas lidas em 23/12/2026. O conteúdo das páginas veio resumido por um leitor automático; os detalhes finos de licença merecem releitura do arquivo original antes de copiar código.

## Decisão em resumo [hipótese]

- **Já existe coisa muito parecida**, quase toda com dias ou semanas de vida. Entre os projetos que abri, nenhum junta os cinco: dados reais do Claude Code + um andar por projeto + sala do dono no topo + rotina ociosa + sem compilação. Não abri todos os resultados do GitHub, então isto não é prova de que não exista.
- O mais perto: [claude-pixel-office](https://github.com/BramHagen/claude-pixel-office) (MIT, `node server.mjs` sem pacotes npm, three.js local, lê sessões reais, café/cozinha/jogos; **sem andares**; 13 dias, 0★). [punk-office](https://github.com/samuelrms/punk-office) é parecido (dados reais, ociosos descansam, sem build; sem andares; 1 dia, 0★). Em 2D, andares por projeto já existem em [claude-office](https://github.com/paulrobello/claude-office) e [agent-office](https://github.com/PeterHasitschka/agent-office).
- Caminho: manter o nosso servidor e escrever a tela em Three.js (MIT), JavaScript puro, **lendo claude-pixel-office como primeira referência de código** (MIT; marca AdCalls fica de fora) e acrescentando o que falta: prédio com um andar por projeto e dono no topo.
- Recomendo corte 2,5D (prédio aberto de lado/isométrico, câmera quase fixa, zoom em 3 níveis) em vez de mundo livre; terreno: um plano simples. Manter um modo leve.
- O estado precisa ser legível de longe e sem animação: cor por andar + ícone "precisa de você". A reclamação que se repete é de tela bonita que não informa.
- 0★ ou menos de 1 mês (marcados com ⚠) é sinal de moda, não de maturidade: ler o código antes de confiar.

## a) Projetos parecidos

| Projeto | O que faz | Licença: código / arte | Atividade | Melhor que o nosso | Falha |
|---|---|---|---|---|---|
| [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents) (2D) | Personagens pixel por terminal; extensão VS Code e `npx` | MIT ([API](https://api.github.com/repos/pablodelucca/pixel-agents)) / arte credita JIK-A-4 "Metro City", termos não informados no README | push 14/12/2026; 10.762★; 119 issues | Editor de layout, pacotes externos de móveis/bichos, conta-gotas de uso, roteiro de orquestração (quadro de tarefas, times) | Só Claude Code; sem hooks cai em heurística; issues de subagente invisível ([#93](https://github.com/pixel-agents-hq/pixel-agents/issues?q=is%3Aissue+sort%3Acomments-desc), fechada 22/03/2026) e sem assento (#380, 06/08/2026) |
| [claude-office](https://github.com/paulrobello/claude-office) (2D) | "Chefe" + subagentes; **prédio com andares**, Central com os chefes de todas as sessões | MIT ([API](https://api.github.com/repos/paulrobello/claude-office)) / sem licença de arte separada na página | push 08/12/2026; 642★; v0.25.1 (nov/2026, pelo changelog) | Navegação de andares, quadro branco com 12 modos, painel git, lixeira que enche com o contexto, impressora ao gerar relatório, dia/noite | Pesado de montar: Python 3.13 + Node + Next.js + PixiJS; rotina ociosa não descrita |
| ⚠ novo, 0★ [agent-office](https://github.com/PeterHasitschka/agent-office) (2D) | Repositório = andar, sessão = sala, subagente = figura | MIT / arte não informada | criado e último push 26/11/2026; 0★ | Papel por palavra-chave configurável, figura vai à "máquina" ao usar skill, monitorzinho para shell em segundo plano, o mesmo tipo de subagente vira funcionário fixo, `--demo` | Um dia de atividade; exige compilar TypeScript |
| [Star Office UI](https://github.com/ringhyacinth/Star-Office-UI) (2D) | Sala pixel que mostra 6 estados, "memorando de ontem" (OpenClaw) | MIT no README (API: "Other") / **arte só não comercial** | push 11/03/2026; 7.632★ | Áreas físicas por estado; resumo do dia anterior; celular | Parado há 9 meses; arte trava uso comercial |
| [Outworked](https://github.com/outworked/outworked) (2D) | App Electron: orquestrador divide o objetivo entre agentes | **GPL-3.0** ([API](https://api.github.com/repos/outworked/outworked)) | push 01/04/2026; 395★ | Manda trabalho, não só observa | GPL contamina quem copiar; Electron; [dúvidas no HN](https://news.ycombinator.com/item?id=47545642) sobre uso de assinatura e auto-aprovação |
| ⚠ novo [agent-office-3d](https://github.com/vitormenoli/agent-office-3d) (3D) | Escritório isométrico por hooks do Claude Code; PT-BR; 1ª pessoa | MIT / modelos **feitos em código**, fontes OFL ([ATTRIBUTIONS](https://raw.githubusercontent.com/vitormenoli/agent-office-3d/main/ATTRIBUTIONS.md)) | criado 05/12, push 21/12/2026; 142★ | 3D, filtro por projeto, níveis de qualidade, estado `unknown` após 5 min sem evento | Sem andares (planejado) e sem rotina ociosa descrita; exige compilar (React + Vite); sem WebGL, tela preta; 18 dias de vida |
| [Claw3D](https://github.com/iamlukethedev/Claw3D) (3D) | Escritório 3D para OpenClaw/Hermes: chat, standup, revisão de PR, editor | MIT / arte sem licença separada | push 04/11/2026; 2.539★; 50 issues | Editor de escritório, clicar no agente e agir | Não lê Claude Code direto; Next.js/TypeScript; falhas de gateway ([issues](https://github.com/iamlukethedev/Claw3D/issues?q=is%3Aissue+sort%3Acomments-desc), mar/2026) |
| [The Delegation](https://github.com/arturitu/the-delegation) (3D) | Times de personagens LLM em sala 3D, editor por nós | MIT / **modelos CC BY-NC 4.0** | push 16/04/2026; 745★ | Animação instanciada, NavMesh, custo/tokens na tela | Exige chave Gemini; WebGPU; parado há 8 meses |
| ⚠ novo [agent-hq-3d](https://github.com/CodeByPinar/agent-hq-3d) (3D) | Loft de 2 andares ou campus de 3; aprovação antes de push/deploy | **Sem LICENSE** (API: nula) / Poly Haven CC0, Mixamo e Ready Player Me | 30/11/2026 (criado e push); 10★ | **Ociosos vão à cozinha, descanso, jogos**; gato; andar extra quando enche | Sem licença não se pode copiar; ~92 MB de assets; 1,6 mi de triângulos e 1.600 draw calls com 3 agentes |
| [AgentCraft](https://getagentcraft.com/) (RTS) | Mapa estilo estratégia para comandar Claude Code, Codex etc.; contêineres, celular | licença e preço não informados; repositório não achado (404) | versão/data não informadas | Comandar, aprovar do celular, notificações | Código não verificável; 2D ou 3D não informado |
| [agents-observe](https://github.com/simple10/agents-observe) (painel) | Linha do tempo por projeto → sessão → árvore de subagentes | MIT | push 04/09/2026; 749★ | Mostra o que foi feito de fato (cada ferramenta, com conteúdo), histórico e replay | Exige Docker; sem mundo visual |
| [Vibe Kanban](https://github.com/BloopAI/vibe-kanban) (painel) | Quadro de tarefas para vários agentes | Apache-2.0 | 29.076★; push 05/12/2026; empresa [anunciou fim](https://vibekanban.com/shutdown) em 10/04/2026 [não confirmado: li só o resumo da busca] | Organiza por tarefa e revisão, não por personagem | Produto sem empresa; muita estrela não garantiu receita |

### Projetos 3D recentes da [busca do GitHub](https://api.github.com/search/repositories?q=claude+code+3d+office&sort=updated) (23/12/2026)

Todos ⚠ (menos de 1 mês e/ou 0★), menos o orchestrator (10/11, 7★). README e LICENSE abertos; datas e estrelas pela API.

| Projeto / licença | Criado → push, ★ | Andares | Ocioso com rotina | Dados | Compila? | Origem/licença dos modelos | Melhor que o nosso / falha |
|---|---|---|---|---|---|---|---|
| ⚠ [claude-pixel-office](https://github.com/BramHagen/claude-pixel-office), MIT ([NOTICE](https://raw.githubusercontent.com/BramHagen/claude-pixel-office/main/NOTICE): marca AdCalls fora) | 10/12 → 23/12, 0★ | não citados | **sim**: café, anda, ping-pong, gato; festa/pizza em eventos | reais (`~/.claude/sessions` e `projects`), tem demo | **não**, sem npm; three em `3d/vendor` | não informado (só three.js no NOTICE) | pixel + 3D, mão levantada ao esperar / sem andares; textos em holandês |
| ⚠ [punk-office](https://github.com/samuelrms/punk-office), MIT | 22/12 → 23/12, 0★ | não; salas | **sim**: descanso, fumódromo após 5 min, passeio | reais (`~/.claude/projects`), várias máquinas; demo falsa | não (deps three 0.188, mermaid 13, marked, dompurify; `npm ci`) | não informado | várias máquinas num hub / sem andares |
| ⚠ [mac-tower-skill](https://github.com/VuVietAnh2309/mac-tower-skill), MIT | 29/11 → 23/12, 0★ | **sim, torre**, mas andar = camada de pastas (topo, subpastas, repos), não um por projeto | não descrita | varre pastas reais (Python) ou gera falsas; ligação com sessões não informada | não (CDN + import map) | não informado; sem arquivos de modelo citados | torre de vidro, modo eco 20 qps / é mapa de pastas, não de agentes |
| ⚠ [garden-office](https://github.com/jbarnell1/garden-office), MIT | 15/12 → 23/12, 0★ | **sim, 4**, por função, não por projeto | não descrita (gatos) | reais por hooks opcionais; demo simulada | não no navegador (`node server.mjs`, sem deps); desktop usa Electron | **feitos em Three.js para o projeto** ([ART.md](https://raw.githubusercontent.com/jbarnell1/garden-office/main/docs/ART.md)); fontes OFL, ícones Lucide | sem dependências, visual próprio, handoffs / sem andar por projeto |
| ⚠ [MiniEmpireOS](https://github.com/erenayd58/miniempireos), MIT | 22/12 → 23/12, 0★ | não citados | não; "todo movimento vem de evento real" | reais por hooks; demo rotulada | **sim** (Vite, TS, React 19, R3F, three 0.187; Node 24) | não informado; há script `bake` e escritório pré-gerado | auditoria de privacidade e licenças / pesado; 1 dia |
| ⚠ [linjimzen/agent-office](https://github.com/linjimzen/agent-office), MIT | 23/12 → 23/12, 0★ | não citados | não descrita | terminal real do Claude Code | **sim** (Vite; three 0.187, node-pty, xterm) | não informado (voxel) | Windows, comanda agentes / criado hoje |
| [orchestrator](https://github.com/brstic/orchestrator), Apache-2.0 + [NOTICE](https://raw.githubusercontent.com/brstic/orchestrator/main/NOTICE) (exige crédito; emulador GPLv3/não vendável) | 10/11 → 23/12, 7★ | cita "andar de engenharia"; número não informado | **sim**: dorme após 30 min, visita colegas | reais (processos Claude Code em tmux) | **sim** (pnpm, esbuild, TS, Electron) | não informado (música CC BY 4.0) | rotinas e reuniões / enorme, obrigações de licença |

O `package.json` não aparece na raiz de claude-pixel-office e mac-tower-skill. "Não citados/não descrita" = não está no README lido; o código não foi inspecionado. A mesma busca lista outros que **não abri** (ex.: Scraptron e palverse, AGPL-3.0; Crew, agentreins, multicoder-claude, MIT).

Lições de organização dos painéis [hipótese]: hierarquia projeto → sessão → subagente; histórico consultável; uma fila "o que precisa de mim" (o [Tend](https://news.ycombinator.com/item?id=50980452), HN, ~21/12/2026, tem tecla para saltar ao próximo que pede atenção).

## b) Prédio em corte e personagens autônomos

| Jogo | Fatos | O que copiar [hipótese] |
|---|---|---|
| SimTower (1994) | Corte lateral ([Wikipedia](https://en.wikipedia.org/wiki/SimTower), 23/12/2026). Mapa "Eval": azul/amarelo/vermelho por satisfação (resenha de 1995) [não confirmado: resumo de busca] | Botão de visão geral que pinta cada andar por estado |
| Project Highrise (2016) | Gestão 2D de torre; críticos reclamaram de salas parecidas e torres monótonas ([Wikipedia](https://en.wikipedia.org/wiki/Project_Highrise), 23/12/2026). Filtros de feliz/infeliz e defeitos; zoom out curto [não confirmado]. [Artigo dos autores](https://gamedeveloper.com/design/capturing-the-essence-of-skyscraper-management-in-i-project-highrise-i-) (2016) não trata de câmera | Cada andar com cor e placa próprias; zoom out que mostre o prédio inteiro |
| Fallout Shelter (2015) | Visão "formigueiro"; ícone na sala quando há produção, alarme em crise, balão sobre a cabeça, contador com lista ordenável ([Wikipedia](https://en.wikipedia.org/wiki/Fallout_Shelter); [guia de interface](https://www.gamepressure.com/falloutshelter/interface-and-icons/z57a85), sem data). Reclamações: câmera que se move sozinha, personagens escondidos uns atrás dos outros no 3D, pop-ups cobrindo o alvo ([hyperlogos](https://hyperlogos.org/blog/drink/Whats-Wrong-Fallout-Shelter), sem data) [relato] | Ícone na **sala**, não só na pessoa; nunca mover a câmera sozinho; ninguém atrás de ninguém |
| Tiny Tower (2011) | Um tema por andar; moradores pedem elevador; tempo real ([Wikipedia](https://en.wikipedia.org/wiki/Tiny_Tower), 23/12/2026) | Andar = unidade de leitura, reconhecível pela decoração |
| The Sims | "Utility AI": necessidades; objetos "anunciam" o que oferecem; pontuação por distância e personalidade; sorteio entre as melhores opções (resumo de busca sobre [vídeo GMTK](https://gameindustrylibrary.com/documents/gmtk-the-genius-ai-behind-the-sims) e wikis; página deu 403) [não confirmado] | "Vontade própria" barata: cada móvel declara o que oferece; personagem livre sorteia entre os 3 melhores; decidir a cada poucos segundos, não a cada quadro |
| Two Point Hospital | Ícones flutuantes sobre salas e profissionais; há jogadores que não entendem alguns ([Steam](https://steamcommunity.com/app/535930/discussions/0/1737715419894727672)) [não confirmado] | Poucos ícones, com legenda |

Regra que proponho [hipótese]: três níveis de zoom — prédio (cor e contador por andar), andar (ícones e nomes), pessoa (balão com a tarefa). Trabalho real sempre vence a rotina: se chegar evento, o personagem volta à mesa na hora. A rotina ociosa deve parecer diferente de "trabalhando", para não enganar.

## c) O que as pessoas dizem

Elogios que se repetem [relato]
- Ver é mais fácil que ler log: [HN, Outworked](https://news.ycombinator.com/item?id=47545642) (~mar/2026, 48 pontos, 36 comentários).
- Divertido/encantador: [HN, Munder Difflin](https://news.ycombinator.com/item?id=49398152) (~ago/2026); ali joshstrange acha o mapa espacial muito bom para vários agentes.
- Autores fazem por querer ver o que acontece: [Agent Office](https://news.ycombinator.com/item?id=49874281) (~set/2026), [Claude Quest](https://news.ycombinator.com/item?id=46647099) (~jan/2026). Ambos quase sem comentários de terceiros.
- [Fast Company](https://www.fastcompany.com/91497413/this-charming-pixel-art-game-solves-one-of-ai-codings-most-annoying-ux-problems) sobre Pixel Agents (~fev/2026): positivo [não confirmado: deu 403].

Reclamações que se repetem [relato]
- Jogo ou ferramenta? Falta visão utilitária, papéis e aviso quando pedem resposta: Munder Difflin (bot403, joshstrange). Também ali: configurações que não persistem, atualização automática ligada por padrão, uso de marca de série.
- Interface de jogo passa menos informação que texto: [HN, jogo estilo Sims](https://news.ycombinator.com/item?id=44943986) (18/08/2025, `_pdp_`); há quem defenda como forma mais humana de entender os agentes.
- Só observa, sem controle; "teatro": [UC Strategies](https://ucstrategies.com/news/this-viral-ai-tool-does-nothing-but-developers-cant-stop-watching-it/) (25/02/2026).
- Divertido, mas não substitui painel: [Medium, Sikkha](https://sikkha.medium.com/pixel-agents-and-the-future-of-agentic-ai-monitoring-8810175f1d53); falta detalhe para gerir: [Geeky Gadgets](https://www.geeky-gadgets.com/pixel-agents-vscode/) [ambos não confirmados: resumo de busca].
- Aprovação automática e custo de API preocupam (HN Outworked).

Pedido parecido com o nosso: [Noa](https://agihunt.info/en/p/1a26c8cecb2f8b4e4ba370231a8) (13/12/2026), escritório 3D de um usuário do Reddit em que quem termina vai ao café ou ao lounge; sem código público e sem reação descrita.

Redes que não abriram
- Reddit: bloqueado para a ferramenta (busca e leitura).
- X: não abriu (HTTP 402).
- LinkedIn: só tela de login.
- YouTube: a página de resultados veio sem vídeos nem comentários.
- Open VSX (avaliações do Pixel Agents): página veio sem conteúdo.

## d) Tecnologia 3D local

| Motor | Versão | Licença | Tamanho (não compactado, [jsDelivr](https://data.jsdelivr.com/v1/packages/npm/three@0.188.0?structure=flat)) | Sem compilação |
|---|---|---|---|---|
| Three.js | [r188](https://github.com/mrdoob/three.js/releases), 21/12/2026 | [MIT](https://raw.githubusercontent.com/mrdoob/three.js/dev/LICENSE) | `three.module.js` 675 KB + `three.core.js` 1,50 MB; GLTFLoader 120 KB; OrbitControls 41 KB ; o jsDelivr também serve `three.module.min.js` (76 KB) e `three.core.min.js` (86 KB), comprimidos em brotli (200 em 23/12/2026). Esses `.min` são [gerados pelo próprio jsDelivr](https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.core.min.js) (cabeçalho "Minified by jsDelivr"); não constam na listagem do pacote | Sim, módulos ES + import map ([exemplo](https://discourse.threejs.org/t/npm-free-threejs/50097/2), 07/04/2023) |
| Babylon.js | [9.40.0](https://github.com/BabylonJS/Babylon.js/releases), 14/12/2026 | [Apache-2.0](https://raw.githubusercontent.com/BabylonJS/Babylon.js/master/license.md) | `babylon.js` 9,12 MB | Sim, `<script>` ([doc](https://doc.babylonjs.com/setup/frameworkPackages/CDN), 23/12/2026) |
| PlayCanvas | [2.25.0](https://github.com/playcanvas/engine/releases), 17/12/2026 | [MIT](https://raw.githubusercontent.com/playcanvas/engine/main/README.md) | `playcanvas.min.mjs` 2,98 MB | Sim, import map (README) |

Recomendo Three.js [hipótese]: é o que quase todos os projetos acima usam, é o menor no essencial e tem exemplos prontos. Servir os arquivos pelo nosso servidor Node (cópia local), sem CDN.

Desempenho
- `requestAnimationFrame` para em aba oculta na maioria dos navegadores ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame), 23/12/2026). Calcular movimento pelo tempo decorrido.
- [hipótese] Limitar a 30 qps (10 quando nada se mexe), `pixelRatio` 1, sem sombras dinâmicas nem pós-processamento, render só do andar em foco nos detalhes, andares distantes como fachada.
- Repetidos (mesas, cadeiras, janelas): `InstancedMesh`; após mover instâncias, recalcular limites ([manual](https://threejs.org/manual/en/how-to-update-things), lido no resumo da busca). `BatchedMesh` teve relato de CPU alta ([fórum](https://discourse.threejs.org/t/significant-performance-drop-and-high-cpu-usage-with-batchedmesh/67324)) [relato].
- Personagens animados **não** usam `InstancedMesh` de série; o comum é `SkeletonUtils.clone` + um mixer por personagem ([fórum](https://discourse.threejs.org/t/instancedmesh-animations-like-with-skinnedmesh/12388), posts antigos) [não confirmado no estado atual]. Com 10–30 personagens low-poly deve bastar [hipótese].
- Alerta medido pelo autor: [agent-hq-3d](https://github.com/CodeByPinar/agent-hq-3d) chega a 1,6 milhão de triângulos e 1.600 draw calls com 3 agentes. Definir orçamento (ex.: <150 mil triângulos, <150 draw calls) [hipótese] e medir a memória num protótipo antes de decidir.

Modelos gratuitos

| Fonte | Licença | Conteúdo | Animações (sentar/digitar/andar) |
|---|---|---|---|
| [KayKit Adventurers](https://kaylousberg.itch.io/kaykit-adventurers) | CC0 | 5 personagens grátis, rigados (tema fantasia) | básicas de movimento |
| [KayKit Character Animations](https://kaylousberg.itch.io/kaykit-character-animations) | CC0 | FBX/glTF, 14 MB grátis; a página itch diz **161** animações (o nível grátis diz "150+"; o [site do autor](https://kaylousberg.com/game-assets/character-animations) ainda diz 133) | andar **sim**; "sitting" **sim**; "generic working" **sim**; **digitar não** citado |
| [KayKit Furniture Bits](https://kaylousberg.itch.io/furniture-bits) | CC0 | 50+ móveis grátis, glTF; prévias mostram mesa e monitor (tier não confirmado) | — |
| [KayKit Restaurant Bits](https://kaylousberg.itch.io/restaurant-bits) | CC0 | 140+ itens de cozinha/comida, 1 textura atlas | — |
| [Quaternius Universal Animation Library](https://quaternius.itch.io/universal-animation-library) | CC0 | 45 grátis de 120+ (Pro US$ 9,99); GLB | andar e sentar no pacote completo; quais estão no grátis: não confirmado; digitar não citado |
| [Kenney Mini Characters](https://kenney.nl/assets/mini-characters), [Furniture Kit](https://kenney.nl/assets/furniture-kit), [Building Kit](https://opengameart.org/content/building-kit) | CC0 [não confirmado: kenney.nl deu 403] | 12 personagens com 32 animações; ~140 móveis; 80 peças de prédio | nomes das animações não confirmados |
| Mixamo (Adobe) | gratuito, mas redistribuir o arquivo solto é vetado segundo [fóruns](https://community.adobe.com/questions-617/creation-of-an-open-source-game-repository-with-mixamo-animations-568796) [não confirmado] | tem de tudo | evitar em repositório aberto |

Melhor fonte [hipótese]: **KayKit** (mesma família de estilo para personagem, animação, móvel e cozinha, tudo CC0). Digitar: fazer no código (braços em seno sobre a pose sentada) ou usar "working". Visual de escritório nos personagens fantasia precisa de retextura, ou usar bonecos feitos em código como o agent-office-3d. Prédio: caixas e lajes em código.

## e) Projetos 3D: dá para partir de algum?

| Projeto | Pilha | Serve de base? |
|---|---|---|
| [agent-office-3d (vitormenoli)](https://github.com/vitormenoli/agent-office-3d) | React 19, three 0.187, R3F, drei, zustand, Vite 8, ws ([package.json](https://raw.githubusercontent.com/vitormenoli/agent-office-3d/main/package.json)) | Melhor candidato **se aceitar compilação**: MIT, sem assets de terceiros, hooks reais, PT-BR. Falta andar e rotina. Há várias cópias com o mesmo nome; usar este (não é fork pela API) |
| ⚠ 0★ (criado 19/11) [George-AICode/agent-office](https://github.com/George-AICode/agent-office) | Um `index.html`, three r128, CDN | MIT, **sem compilação**, anda até a estação, café/reunião; dados são simulados, 5 commits, push 19/11/2026. Bom para ler, não para basear |
| ⚠ 2★ [AI-Office/MyOffice](https://github.com/halilbaris/AI-Office) | Python padrão + three.js sem build | **PolyForm Noncommercial** (deriva de [ajan-ofisi](https://github.com/selmakcby/ajan-ofisi)); Windows só por WSL2. Não usar |
| [The Delegation](https://github.com/arturitu/the-delegation) | Three.js WebGPU/TSL, React | Código MIT, modelos não comerciais; referência para animação instanciada e navegação |
| ⚠ 0★ [claude-office-visualizer](https://github.com/yuchida-tamu/claude-office-visualizer) | Bun, React 19, Three.js | MIT, mas 0★ e um só dia (25/02/2026) |
| ⚠ 0★ [hemu77/agent-office-3d](https://github.com/hemu77/agent-office-3d) | Three.js, Node 24, SQLite | Licença não informada na página. Não usar |
| ⚠ 1★ [ChandraSKN/agent-office](https://github.com/ChandraSKN/agent-office) | Claude Agent SDK, Python, three.js | MIT; modo realista pede 8 GB de RAM |
| [agent-hq-3d](https://github.com/CodeByPinar/agent-hq-3d) | three 0.160 CDN, A*, SSE, sem build | Sem LICENSE: só inspiração |

Novos da busca do GitHub (tabela completa em a):

| Projeto | Pilha | Serve de base? |
|---|---|---|
| ⚠ claude-pixel-office | Node sem npm, three local | **Sim, o melhor para nossa regra "sem compilação"**: MIT, dados reais, rotina ociosa. Falta andar; origem dos modelos não informada |
| ⚠ punk-office | Node, three 0.188 | Segunda opção, MIT, sem build |
| ⚠ garden-office | Node sem deps, three | MIT; referência para andares e modelos próprios |
| ⚠ mac-tower-skill | template three via CDN | MIT; referência para a torre |
| ⚠ MiniEmpireOS, linjimzen/agent-office | React/Vite; Vite | Exigem compilação |
| orchestrator | pnpm, Electron | Não: grande demais e com obrigações |

Caminho recomendado [hipótese]: nosso fork continua como servidor e fonte de dados; nova tela `three.js` sem compilação; partir da leitura do claude-pixel-office; layout de andares inspirado no claude-office e no garden-office; hooks/estados conferidos contra o agent-office-3d; rotina ociosa própria (lista de atividades por móvel).

## O que não consegui confirmar

- Qual repositório público é exatamente o "Pixel Office" de origem (há vários com esse nome) e a licença da arte dele. Conferir o LICENSE e a origem dos sprites do nosso fork.
- Nenhuma medição de memória de qualquer projeto; o limite de 1,5 GB só se resolve com protótipo.
- Reddit, X, LinkedIn e YouTube: sem reações lidas.
- Animação de **digitar** em qualquer pacote CC0; nomes exatos das animações de KayKit, Quaternius e Kenney; se Kenney traz GLB.
- Páginas do Kenney, Sims, Two Point, Fast Company e Medium bloqueadas; o que veio delas está marcado.
- Datas absolutas dos posts do HN (a página só mostra idade relativa; as datas "~" são estimadas).
- AgentCraft: licença, preço, versão e se é 2D ou 3D.
- Termos oficiais da Mixamo.
