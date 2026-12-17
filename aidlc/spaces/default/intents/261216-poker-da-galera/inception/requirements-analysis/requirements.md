# Requisitos — Poker da Galera

## Análise da intenção

Construir **Poker da Galera**, um jogo de Texas Hold'em multiplayer jogado no navegador,
para o dono do projeto jogar ao vivo com amigos, no clima do "Poker Night" do Discord
(cartoon, fofo, colorido, cantos arredondados) mas com arte, personagens, sons e nome
próprios. É um projeto pessoal, então o perfil de entrega é leve. [desc]

Prioridades declaradas, nesta ordem: (1) motor do jogo correto e testado, (2) multiplayer
funcionando, (3) visual, animações e sons. Animações e sons têm prioridade alta dentro do
item 3: o jogo deve parecer vivo. [desc]

Decisões desta análise: as imagens de referência estão em `referencias-poker/referencias/`
(17 arquivos numerados de 01 a 15, incluindo 02a, 02b, 12a e 12b) [Q1]; XP, nível e a faixa
"LEVEL UP!" ficam fora desta versão [Q2]; os efeitos sonoros são gerados por Web Audio [Q3];
tudo é construído nesta rodada, seguindo a ordem de prioridade [Q4].

## Requisitos funcionais

### FR1 — Motor do jogo (classe pura)

- **FR1.1** O motor é uma classe sem nenhuma importação de Socket.IO ou Express; um teste Jest
  cria uma partida e joga uma mão inteira sem rede. [desc]
- **FR1.2** O baralho tem 52 cartas e é embaralhado com `crypto.randomInt` (Fisher-Yates);
  `Math.random` não é usado em nenhum ponto do embaralhamento. [desc]
- **FR1.3** O botão de dealer ("D") avança para o próximo jogador com fichas a cada mão; small
  e big blind são postados automaticamente. Em mesa de 2 jogadores (heads-up), o dealer posta o
  small blind, age primeiro no pré-flop e por último nas demais rodadas. [desc]
- **FR1.4** A mão passa por pré-flop, flop (3 cartas), turn (1), river (1) e showdown; as ações
  aceitas são FOLD, CHECK, CALL, BET/RAISE e ALL-IN, e cada uma só é aceita quando é válida
  naquele estado (por exemplo, CHECK só sem aposta a cobrir). [desc]
- **FR1.5** O raise mínimo é de pelo menos o tamanho do último aumento da rodada (e nunca menor
  que o big blind); uma tentativa abaixo disso é rejeitada, exceto ALL-IN com fichas
  insuficientes para o mínimo. [desc] [assumption] Um all-in curto não reabre a aposta para quem
  já agiu.
- **FR1.6** Side pots: com um ou mais all-ins de valores diferentes, o motor cria o pote
  principal e os side pots em camadas, e cada pote só pode ser ganho por quem contribuiu para
  ele. [desc]
- **FR1.7** A avaliação reconhece carta alta, par, dois pares, trinca, sequência, flush, full
  house, quadra, straight flush e royal flush, compara kickers corretamente e, em empate, divide
  o pote entre os vencedores. [assumption] A ficha que sobra de uma divisão ímpar vai para o
  empatado mais próximo à esquerda do dealer.
- **FR1.8** O motor gera, para qualquer jogador, o nome da melhor mão atual em português
  ("CARTA ALTA", "PAR DE ÁS", "DOIS PARES", "TRINCA", "SEQUÊNCIA", "FLUSH", "FULL HOUSE",
  "QUADRA", "STRAIGHT FLUSH", "ROYAL FLUSH") e quais das 7 cartas formam a melhor mão de 5. [desc]
- **FR1.9** Timer por jogada: quando o tempo configurado acaba, o motor faz CHECK se for possível
  e FOLD caso contrário. [desc]
- **FR1.10** Se todos menos um derem fold, esse jogador ganha o pote sem showdown. [desc]

### FR2 — Showdown e exibição de cartas

- **FR2.1** No showdown, o vencedor tem as cartas reveladas; cada perdedor ainda na mão escolhe
  entre SHOW CARDS (mostra) e FOLD (esconde, "muck"). [desc]
- **FR2.2** Quando todos dão fold, o vencedor pode escolher mostrar ou não as próprias cartas.
  [desc]
- **FR2.3** Só as cartas efetivamente mostradas são enviadas aos demais clientes. [desc]

### FR3 — Segurança e validação no servidor

- **FR3.1** Baralho, embaralhamento, distribuição, apostas, turnos, avaliação das mãos e
  definição do vencedor rodam apenas no servidor; o cliente só exibe o que o servidor envia.
  [desc]
- **FR3.2** Cada jogador recebe apenas as próprias cartas; as cartas dos outros só aparecem no
  showdown, conforme FR2.3. Um teste inspeciona o conteúdo enviado a cada cliente e não encontra
  cartas ocultas de outros jogadores. [desc]
- **FR3.3** O servidor valida toda ação recebida (é a vez do jogador, o valor respeita o raise
  mínimo, o jogador tem as fichas) e rejeita a inválida com um erro, sem alterar o estado da mão.
  [desc]
- **FR3.4** Espectadores nunca recebem cartas ocultas de ninguém. [assumption]

### FR4 — Entrada, salas e presença

- **FR4.1** A tela inicial pede nome e avatar e oferece "Criar sala" e "Entrar com código". [desc]
- **FR4.2** Cada sala tem um código (por exemplo `ABC123`) e abre em `/sala/ABC123`; o botão
  INVITE copia o link da sala. Código inexistente mostra uma mensagem de erro. [desc]
- **FR4.3** Uma sala aceita de 2 a 8 jogadores sentados; quem cria a sala é o host.
  [assumption] Se o host sair, o papel passa ao jogador humano mais antigo na sala.
- **FR4.4** SPECTATE permite assistir sem jogar; o espectador vê o botão JOIN TABLE para sentar
  quando houver lugar livre. [desc]
- **FR4.5** Sit out: o jogador sai por uma mão (posta nada, não recebe cartas) e volta quando
  quiser. [desc]
- **FR4.6** Reconexão: quem perde a conexão e volta à mesma sala retoma o mesmo lugar, com as
  mesmas fichas e as mesmas cartas. [desc] [assumption] O lugar fica reservado até a partida
  acabar ou o host remover o jogador; durante a ausência, o timer de jogada continua valendo.

### FR5 — Configuração e ciclo da partida

- **FR5.1** Antes de começar, a mesa aparece vazia com o modo "CASUAL" no centro, o botão
  START GAME (só o host) e "Edit Table Settings" no canto. [desc]
- **FR5.2** O host configura fichas iniciais (padrão 1000), blinds (padrão 10/20), tempo por
  jogada (padrão 30 s), aumento de blinds a cada X minutos (opcional) e se o rebuy é permitido.
  [desc]
- **FR5.3** O host pode ADD BOT, remover bot ou jogador e iniciar a partida. [desc]
- **FR5.4** Rebuy [assumption]: com rebuy permitido, um jogador sem fichas pode comprar de novo
  as fichas iniciais entre duas mãos; sem rebuy, ele é eliminado e vira espectador.
- **FR5.5** Com o aumento de blinds ligado, os blinds sobem um nível a cada X minutos, começando
  na mão seguinte ao vencimento do intervalo. [assumption] Cada nível dobra os blinds.
- **FR5.6** A partida termina quando só um jogador tem fichas; aparece a tela de vencedor com
  troféu, confete e ranking, e depois todos voltam ao lobby da mesa. [desc]

### FR6 — Bots

- **FR6.1** Cada bot decide a ação pela força da mão, pela posição e por um fator de
  aleatoriedade, em três níveis de dificuldade: fácil, médio e difícil. [assumption] O host
  escolhe a dificuldade ao adicionar o bot.
- **FR6.2** Um bot espera entre 1 e 2 segundos antes de agir, e suas ações passam pela mesma
  validação do servidor que as dos humanos (FR3.3). [desc]
- **FR6.3** Bots têm nomes e avatares próprios e exibem o selo "BOT" no assento. [desc]

### FR7 — Interface da mesa

- **FR7.1** O fundo é uma cidade à noite com neon em tons de roxo e azul, desenhada em CSS/SVG,
  sem imagens externas. [desc]
- **FR7.2** A mesa é um oval verde com borda grossa azul-escura e o mascote no topo. [desc]
- **FR7.3** A mesa tem até 8 assentos; cada um mostra avatar redondo grande, caixa com nome e
  fichas, badge "D" do dealer, 2 cartas viradas atrás do avatar, selo "BOT" quando for bot e
  etiqueta da última ação sob o nome. O badge de nível não é exibido [Q2]. [desc]
- **FR7.4** O centro mostra a caixa "POT" com uma pilha de fichas e o valor, a caixa "SIDE POT"
  ao lado quando existir, e as 5 cartas comunitárias. [desc]
- **FR7.5** As 2 cartas do jogador aparecem grandes, em leque, abaixo do avatar dele, com a
  etiqueta da mão atual em português (FR1.8); as cartas que fazem parte da melhor mão ficam com
  contorno verde. [desc]
- **FR7.6** Fora da vez, o jogador pode ativar pré-ações: CHECK, CHECK/FOLD e CALL ANY (cada uma
  é um toggle); na vez dele, aparecem CALL/CHECK, FOLD e RAISE/BET. [desc]
- **FR7.7** O painel de raise sobe da parte inferior da tela com slider (marcas MIN, 1/4, 1/2,
  3/4 e ALL IN), caixa do valor com botões "-" e "+", botão CONFIRM e botão X para fechar.
  [assumption] As marcas são frações do pote; o seletor BANK/POT visto na imagem 07 fica fora.
- **FR7.8** O topo esquerdo tem SPECTATE, INVITE e ADD BOT; o topo direito tem emojis, ajuda
  (ranking das mãos) e configurações (som e velocidade das animações). [desc]
- **FR7.9** O visual usa fonte arredondada (Fredoka ou Baloo 2), botões com borda grossa e
  sombra, cartas brancas arredondadas com naipes grandes (vermelhos e pretos) e verso das cartas
  rosa/vermelho. [desc]
- **FR7.10** A tela principal é desktop 16:9; no celular a mesa fica na vertical e os botões
  ficam grandes o bastante para toque. [desc]
- **FR7.11** A troca entre telas (inicial, sala, mesa, vencedor) tem transição suave. [desc]

### FR8 — Avatares e mascote

- **FR8.1** Existem 12 avatares originais em SVG (frutas e bichinhos fofos, rosto simples),
  escolhidos na tela inicial. [desc]
- **FR8.2** O mascote original fica no topo da mesa, com rosto simples (olhos e boca) e três
  expressões: neutro, feliz/sorrindo quando alguém ganha e piscando enquanto está parado. [desc]
- **FR8.3** O jogo não usa nenhum asset, personagem, nome ou marca do Discord; o nome exibido é
  "Poker da Galera". [desc]

### FR9 — Animações (disparadas por eventos do servidor)

- **FR9.1** Toda animação é disparada por um evento do servidor (por exemplo `handEnded`,
  `playerFolded`), de modo que todos os clientes de uma sala vejam a mesma sequência ao mesmo
  tempo. [desc]
- **FR9.2** Distribuição: as cartas saem do mascote e giram em arco pela borda da mesa até cada
  jogador, uma por vez, parando viradas para baixo atrás do avatar; as 2 cartas do próprio jogador
  viram para cima ao chegar (refs 02a, 02b). [desc]
- **FR9.3** Vez do jogador: um timer em forma de pizza verde esvazia no sentido horário sobre o
  avatar, fica vermelho e pisca no final, e o contorno do avatar brilha durante a vez
  (ref 04). [desc]
- **FR9.4** Check, call, bet e raise: raios amarelos explodem em volta do avatar e um anel dourado
  expande e some, e a etiqueta da ação entra com "pop" sob o nome ("CHECK", "CALL $154",
  "BET $10", "RAISE $374") (ref 06). [desc]
- **FR9.5** Fold: uma nuvem de fumaça laranja cartoon aparece sobre o avatar e o assento fica
  cinza/transparente com a etiqueta "FOLD" (ref 05). [desc]
- **FR9.6** All-in: efeito maior que o das demais ações (anel, raios e etiqueta "ALL IN"
  destacada). [desc]
- **FR9.7** Fichas e pote: ao apostar, fichas coloridas pulam do avatar até o centro; a pilha ao
  lado de "POT" cresce com o pote; o valor do pote sobe contando; um side pot faz aparecer a
  caixa "SIDE POT" (ref 14). [desc]
- **FR9.8** Cartas comunitárias: no flop, 3 cartas voam até a mesa e viram (flip 3D) uma após a
  outra; turn e river entram uma carta por vez, também com flip (ref 13). [desc]
- **FR9.9** Showdown e vitória: as cartas que não fazem parte da mão vencedora ficam cinzas e as
  vencedoras continuam brilhantes (ref 10); anéis dourados e raios amarelos explodem em volta do
  vencedor, fichas voam do pote até ele em arco, várias em sequência (ref 09); uma roseta dourada
  fica no avatar por alguns segundos; a etiqueta "VENCEDOR: <nome da mão>" aparece sob o nome; em
  split pot o efeito acontece em cada vencedor e as fichas se dividem. [desc]
- **FR9.10** Fim da mão: as cartas da mesa explodem para cima e se espalham girando pela tela
  (algumas crescem como se viessem em direção à câmera) e depois são sugadas de volta ao mascote
  (refs 12a, 12b); a mesa fica limpa por cerca de 1 segundo e o pote volta a $0. [desc]
- **FR9.11** Interface: botões crescem no hover e "afundam" no clique; os botões deslizam na
  troca de pré-ação para "minha vez"; emojis sobem sobre o avatar, balançam e somem; a tela final
  tem troféu, confete e ranking. [desc]
- **FR9.12** A configuração de velocidade das animações altera a duração delas sem mudar a
  ordem em que acontecem. [desc]

### FR10 — Efeitos sonoros

- **FR10.1** Os sons são gerados por Web Audio, sem arquivos de áudio de terceiros [Q3]. [assumption]
  A reprodução, o volume e o mudo passam pelo Howler.js, conforme a stack pedida.
- **FR10.2** Existem sons para: embaralhar, distribuir (um "swish" por carta), virar carta, apostar
  fichas, fichas indo ao pote (maior quanto maior o pote), ganhar fichas, check (toc-toc), call,
  raise, fold (puff), all-in (dramático), "sua vez" (sininho), timer acabando (tique-taque), vitória
  da mão, vitória da partida (fanfarra curta), emojis, entrar e sair da sala e cliques de botão.
  [desc]
- **FR10.3** Cada som varia levemente de tom a cada execução para não ficar repetitivo. [desc]
- **FR10.4** As configurações têm volume geral, volume dos efeitos e mudo. [desc] A música de fundo
  e seu controle ficam fora desta versão. [assumption]
- **FR10.5** Cada som é disparado pelo mesmo evento do servidor que dispara a animação
  correspondente (FR9.1). [desc]

### FR11 — Qualidade, documentação e implantação

- **FR11.1** Existem testes Jest cobrindo o avaliador de mãos, side pots, raise mínimo e o fluxo
  de uma mão completa (do pré-flop ao pagamento do pote); `npm test` roda todos e passa. [desc]
- **FR11.2** O README explica como rodar localmente, como testar com várias abas do navegador e
  como fazer o deploy no Render. [desc]
- **FR11.3** O deploy é um único serviço no Render que serve o front-end já compilado e o
  Socket.IO. [desc]

## Requisitos não funcionais

- **NFR1** Segurança de informação: nenhuma mensagem enviada a um cliente contém cartas ocultas de
  outro jogador antes do showdown; um teste automatizado verifica isso para jogadores e
  espectadores.
- **NFR2** Aleatoriedade: 100% das embaralhadas usam `crypto.randomInt`; um teste ou verificação
  de código confirma que `Math.random` não aparece no módulo do baralho.
- **NFR3** Desempenho visual: as animações rodam a 60 fps em um notebook comum atual, sem travar
  os botões de ação.
- **NFR4** Latência: depois de uma ação válida, o estado da mesa chega a todos os clientes da sala
  em menos de 500 ms em condições normais de rede.
- **NFR5** Testabilidade: o motor roda e é testado sem servidor, rede ou navegador, e a suíte de
  testes do motor termina em menos de 30 segundos.
- **NFR6** Capacidade: um único serviço suporta ao menos 5 salas simultâneas de 8 jogadores.
  [assumption]
- **NFR7** Compatibilidade: funciona nas versões atuais do Chrome, Edge, Firefox e Safari, em
  telas de desktop 16:9 e em celulares com largura a partir de 360 px.
- **NFR8** Originalidade: nenhum arquivo do repositório contém assets, nomes ou marca do Discord, e
  as imagens de `referencias-poker/referencias/` não são empacotadas no jogo.
- **NFR9** Estado: as salas e partidas ficam em memória; reiniciar o servidor as encerra, e isso é
  documentado no README. [assumption]

## Restrições

- Backend em Node.js com Express e Socket.IO; front-end em Vite e React, com Framer Motion
  (interface) e GSAP (sequências maiores); sons com Howler.js; testes com Jest. [desc]
- Perfil leve de projeto pessoal (plano express), sem contas de usuário. [desc] [scope]
- Os textos de botões e rótulos seguem os nomes da especificação, que mistura inglês (SPECTATE,
  INVITE, START GAME, CONFIRM...) e português (CARTA ALTA, VENCEDOR...). [desc]

## Pressupostos

Os itens marcados [assumption] acima vêm deste texto, não da especificação, e continuam
pressupostos até serem confirmados: regras de all-in curto (FR1.5), divisão de ficha ímpar
(FR1.7), transferência de host (FR4.3), reserva do lugar na reconexão (FR4.6), rebuy (FR5.4),
dobra dos blinds (FR5.5), dificuldade escolhida pelo host (FR6.1), marcas do slider como frações
do pote (FR7.7), Howler.js reproduzindo sons gerados por Web Audio (FR10.1), música de fundo fora
(FR10.4), 5 salas simultâneas (NFR6) e salas em memória (NFR9).

## Fora do escopo

- XP, nível, badge de nível e a faixa "LEVEL UP! >>" [Q2], com o ganho de XP ao jogar.
- Música de fundo lo-fi/jazz e o controle de volume dela.
- Contas de usuário, login e qualquer persistência entre reinicializações do servidor.
- Elementos vistos nas imagens de referência que não estão na especificação: loja ("SHOP"),
  corações, anúncio "Lucky City", seletor BANK/POT do painel de raise e troca de modo de jogo
  (só existe o modo "CASUAL").
- Assets, personagens, nome ou marca do Discord.

## Perguntas em aberto

- Nenhuma bloqueia o início da construção. Os pressupostos acima podem ser ajustados no
  momento da aprovação.

## Sources

- [desc] Initial description: especificação "Poker da Galera — especificação do projeto" colada
  pelo usuário.
- [scope] Workflow-selected scope: express.
- [Q1] `requirements-analysis-questions.md`, Q1 (pasta das imagens de referência).
- [Q2] `requirements-analysis-questions.md`, Q2 (XP e nível ficam de fora).
- [Q3] `requirements-analysis-questions.md`, Q3 (sons gerados por Web Audio).
- [Q4] `requirements-analysis-questions.md`, Q4 (tudo nesta rodada).
- Imagens `01-mesa-geral.jpg`, `07-painel-de-raise.jpg`, `14-side-pot.jpg` e
  `15-lobby-start-game.jpg`, em `referencias-poker/referencias/`, vistas para confirmar layout.

## Assumptions & Open Questions

- Os pressupostos da seção "Pressupostos" valem até o usuário confirmar ou mudar.
- Open questions: None.
