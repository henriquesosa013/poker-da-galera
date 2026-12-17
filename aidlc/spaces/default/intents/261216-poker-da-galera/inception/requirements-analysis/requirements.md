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

**Segunda rodada (2026-12-17).** Com o jogo já publicado, entram contas de jogador com usuário e senha, um modo
de partida Ranqueada que mexe numa reserva de dinheiro própria de cada sala, um ranking por sala e uma foto de
perfil, com os dados em MongoDB via Mongoose [R2]. A sala Ranqueada fica guardada por 15 dias sem visitas [Q9]. O modo Casual continua como está, com bots e convidados.
Os requisitos novos são FR12 a FR16, FR18 e NFR10 a NFR13 (FR17 só registra o lápis, já pronto); FR1.8, FR4.1, FR5.1, FR7.1, FR7.3, FR7.5, FR9.9 e NFR9
foram atualizados.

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
- **FR1.8** O motor gera, para qualquer jogador, o nome da melhor mão atual em inglês e sem o valor
  das cartas ("HIGH CARD", "ONE PAIR"... até "ROYAL FLUSH") e quais das 7 cartas formam a melhor mão
  de 5. [desc] [C1]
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

- **FR4.1** A tela inicial oferece "Entrar", "Criar conta" e jogar como convidado. O convidado informa
  nome e avatar; quem entrou na conta já aparece com o perfil salvo. Os dois podem usar "Criar sala" e
  "Entrar com código". [desc] [Q5] [Q6]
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

- **FR5.1** Antes de começar, a mesa aparece vazia com o modo da partida no centro ("CASUAL" por
  padrão, trocável conforme FR13), o botão START GAME (só o host) e "Edit Table Settings" no canto.
  [desc] [Q8]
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

- **FR7.1** O fundo é um teatro vermelho-escuro, desenhado em CSS/SVG, sem imagens externas. [C1]
- **FR7.2** A mesa é um oval verde com borda grossa azul-escura e o mascote no topo. [desc]
- **FR7.3** A mesa tem até 8 assentos; cada um mostra avatar redondo grande (ou a foto de perfil, FR16), caixa com nome e
  fichas, badge "D" do dealer, 2 cartas viradas atrás do avatar, selo "BOT" quando for bot e
  etiqueta da última ação sob o nome. O badge de nível não é exibido [Q2]. [desc]
- **FR7.4** O centro mostra a caixa "POT" com uma pilha de fichas e o valor, a caixa "SIDE POT"
  ao lado quando existir, e as 5 cartas comunitárias. [desc]
- **FR7.5** As 2 cartas do jogador aparecem grandes, em leque, abaixo do avatar dele, com a
  etiqueta da mão atual (FR1.8); as cartas que fazem parte da melhor mão ficam com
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
  fica no avatar por alguns segundos; a etiqueta "WINNER: <nome da mão>" aparece sob o nome; em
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

### FR12 — Contas

- **FR12.1** Criar conta pede nome de usuário e senha, sem e-mail. O nome tem de 3 a 16 caracteres (letras,
  números e "_") e não se repete, sem diferenciar maiúsculas; a senha tem no mínimo 8 caracteres. Nome
  repetido ou dado inválido mostra o motivo e não cria a conta. [Q5] [assumption: limites]
- **FR12.2** Entrar com usuário e senha corretos abre a conta; qualquer erro mostra a mesma mensagem
  ("usuário ou senha incorretos"), sem dizer qual dos dois está errado. [Q5]
- **FR12.3** A pessoa continua na conta ao recarregar a página e pode sair dela quando quiser. A sessão dura
  30 dias. [assumption]
- **FR12.4** O perfil mostra nome e avatar ou foto, e permite trocar avatar, foto e senha (a troca de senha pede a
  atual). [R2] [assumption: troca de senha]
- **FR12.5** O convidado joga no modo Casual sem conta, e não tem reserva, posição no ranking nem foto. [Q6]

### FR13 — Modo Casual e modo Ranqueada

- **FR13.1** No lobby da sala, o host clica no modo, no centro da mesa, e escolhe entre "Casual" e "Ranqueada".
  Os demais veem o modo escolhido, sem poder mudar. O modo não muda depois de START GAME, e a sala que já
  teve uma Ranqueada continua Ranqueada, para não misturar com a reserva guardada. [Q8] [assumption: sala
  Ranqueada não volta a Casual]
- **FR13.2** Só a partida Ranqueada mexe na reserva. A Casual funciona como hoje. [Q8]
- **FR13.3** A Ranqueada não aceita bots: ADD BOT some, o servidor recusa o pedido e os bots que já estavam na
  sala saem quando o modo muda. [Q8] [assumption: remoção automática]
- **FR13.4** Só quem tem conta se senta numa Ranqueada. O convidado vira espectador e vê o convite para criar
  conta; um host convidado não consegue escolher Ranqueada. [assumption: segue de Q6, porque o convidado não
  tem reserva]
- **FR13.5** Na Ranqueada todos começam com 1000 fichas, sem alteração pelo host, e recomeçar depois de perder
  tudo é sempre permitido (FR14.3). Blinds e tempo por jogada continuam configuráveis. [R2]
- **FR13.6** Uma conta só ocupa um lugar por sala Ranqueada. [assumption]

### FR14 — Reserva de dinheiro

- **FR14.1** A reserva é própria de cada sala: a mesma conta tem uma reserva separada em cada sala Ranqueada, e em
  cada uma começa em 0. O que acontece em uma sala não muda a reserva de outra. [Q7] [Q9]
- **FR14.2** Ao começar uma Ranqueada, ou ao se sentar numa já em andamento, saem 1000 da reserva e a pessoa
  recebe 1000 fichas. [R2]
- **FR14.3** Quem perde todas as fichas pode recomeçar com mais 1000, que também saem da reserva. [R2]
- **FR14.4** A reserva pode ficar negativa, sem limite. [Q7] [assumption: sem limite]
- **FR14.5** Ao sair da mesa, virar espectador, ser removido ou quando a partida termina ou a mesa é encerrada, todas
  as fichas da pessoa voltam para a reserva dela naquela sala. Exemplo: reserva 0, entrou (-1000), ganhou 2000 do amigo e saiu
  com 3000 fichas: a reserva fica em 2000. [R2]
- **FR14.6** Quem sai no meio de uma mão desiste dela: o que já apostou fica no pote e só o resto volta. [assumption]
- **FR14.7** Se o servidor reiniciar no meio de uma Ranqueada, cada pessoa recebe de volta as fichas que tinha no
  fim da última mão completa. [assumption]
- **FR14.8** A reserva só é alterada pelo servidor, e cada entrada, recomeço e saída é contado uma única vez,
  mesmo com clique repetido ou queda de conexão. [assumption]
- **FR14.9** Antes de entrar ou recomeçar, a pessoa vê que 1000 sairão da reserva e qual será o novo saldo.
  [assumption]

### FR15 — Ranking

- **FR15.1** Cada sala Ranqueada tem o seu ranking, que lista as contas da maior para a menor reserva naquela sala,
  com posição, avatar ou foto, nome e valor, inclusive valores negativos. Não há ranking geral. [R2] [Q7] [Q9]
- **FR15.2** O ranking abre dentro da sala, no lobby e durante a partida, para todos que estão nela, e destaca a
  linha de quem está vendo. [assumption]
- **FR15.3** Só aparece quem já jogou ao menos uma Ranqueada na sala, mesmo que não esteja nela agora. Fichas que estão na mesa só contam depois de
  voltarem para a reserva. [assumption]

### FR16 — Foto de perfil

- **FR16.1** Quem tem conta envia uma foto JPG, PNG ou WebP de até 5 MB, ajusta o recorte e ela passa a aparecer
  no lugar do avatar. [R2] [assumption: formatos e tamanho]
- **FR16.2** A foto aparece redonda no perfil, no assento da mesa, na tela de vencedor e no ranking, para todos.
  [R2]
- **FR16.3** A pessoa pode remover a foto e voltar a usar um dos 12 avatares. [assumption]
- **FR16.4** Arquivo que não é imagem, ou grande demais, é recusado pelo servidor com uma mensagem, e a foto
  anterior continua. [assumption]

### FR18 — Sala que não some

- **FR18.1** A sala Ranqueada fica guardada no MongoDB com código, configurações, reservas e ranking. Ela continua
  existindo, com o mesmo código e link, quando todos saem, quando o site dorme e depois de uma publicação. [Q9]
- **FR18.2** A sala é apagada depois de 15 dias sem ninguém entrar, junto com as reservas e o ranking dela. Cada
  entrada recomeça a contagem, e a sala nunca é apagada com alguém dentro. [Q9]
- **FR18.3** A tela inicial mostra a quem tem conta as suas salas Ranqueadas, com código, a própria reserva e quantos
  dias faltam para sumirem, e permite entrar com um clique. [assumption]
- **FR18.4** Quem criou a Ranqueada volta a ser o host ao entrar; enquanto não está, o host é a primeira pessoa com
  conta que entrou. [assumption]
- **FR18.5** A partida em andamento não é guardada: quem volta encontra a sala no lobby, com a reserva certa (FR14.7).
  Sala Casual continua temporária, como hoje. [assumption]

### FR17 — Lápis

- **FR17.1** Quem está sentado desenha com um lápis branco só sobre a mesa; todos na sala veem, e o desenho some
  no fim da mão. Já está pronto e publicado; registrado aqui para o documento ficar completo. [C1]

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
  documentado no README. [assumption] Contas, fotos e salas Ranqueadas com suas reservas ficam no MongoDB e
  sobrevivem a reinícios e publicações. [R2] [Q9]
- **NFR10** Senhas e sessões: nenhuma senha é guardada ou registrada em texto legível, só um hash com sal próprio;
  a sessão fica num cookie que o JavaScript da página não lê; depois de 10 senhas erradas para o mesmo usuário
  em 15 minutos, novas tentativas são recusadas até o prazo passar. Um teste verifica cada ponto. [assumption]
- **NFR11** Contas certas: em qualquer sequência de entradas, recomeços, mãos e saídas, em cada sala
  Ranqueada a soma das reservas com as fichas na mesa é sempre 0. Um teste automatizado verifica isso. [assumption: segue de FR14]
- **NFR12** Banco fora do ar: sem MongoDB, o modo Casual continua funcionando, e login e Ranqueada mostram uma
  mensagem em vez de travar. [assumption]
- **NFR13** Segredos: o endereço do banco e as chaves ficam só em variáveis de ambiente, nunca no repositório.

## Restrições

- Backend em Node.js com Express e Socket.IO; front-end em Vite e React, com Framer Motion
  (interface) e GSAP (sequências maiores); sons com Howler.js; testes com Jest. [desc]
- Perfil leve de projeto pessoal (plano express). [desc] [scope]
- Contas, reservas e fotos em MongoDB, acessado com Mongoose. [R2]
- O Render não oferece MongoDB no plano gratuito usado aqui, então o banco precisa ficar em outro serviço, como o
  MongoDB Atlas. A conta nesse serviço e a senha do banco são criadas pela própria pessoa. [assumption]
- Os textos de botões e rótulos seguem os nomes da especificação, que mistura inglês (SPECTATE,
  INVITE, START GAME, CONFIRM...) e português; os nomes das mãos ficam em inglês. [desc] [C1]

## Pressupostos

Os itens marcados [assumption] acima vêm deste texto, não da especificação, e continuam
pressupostos até serem confirmados: regras de all-in curto (FR1.5), divisão de ficha ímpar
(FR1.7), transferência de host (FR4.3), reserva do lugar na reconexão (FR4.6), rebuy (FR5.4),
dobra dos blinds (FR5.5), dificuldade escolhida pelo host (FR6.1), marcas do slider como frações
do pote (FR7.7), Howler.js reproduzindo sons gerados por Web Audio (FR10.1), música de fundo fora
(FR10.4), 5 salas simultâneas (NFR6) e salas em memória (NFR9).

Da segunda rodada, os que mais mudam o jogo: convidado não se senta em Ranqueada (FR13.4), dívida sem limite
(FR14.4), quem sai no meio da mão perde o que apostou (FR14.6), fichas devolvidas após reinício (FR14.7), sala
Ranqueada que não volta a Casual (FR13.1) e sala Casual que continua temporária (FR18.5).

## Fora do escopo

- XP, nível, badge de nível e a faixa "LEVEL UP! >>" [Q2], com o ganho de XP ao jogar.
- Música de fundo lo-fi/jazz e o controle de volume dela.
- Recuperar senha esquecida pelo próprio jogo (não há e-mail), apagar a conta pela tela e entrar com Google ou
  Discord.
- Ranking geral entre salas, e recuperar uma sala já apagada pelos 15 dias.
- Retomar uma partida interrompida por reinício do servidor (só as fichas voltam, FR14.7).
- Impedir que amigos combinem resultado ou usem várias contas para subir no ranking.
- Dinheiro de verdade: a reserva é só pontuação do jogo, sem compra, venda nem saque.
- Elementos vistos nas imagens de referência que não estão na especificação: loja ("SHOP"),
  corações, anúncio "Lucky City" e seletor BANK/POT do painel de raise.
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
- [R2] `requirements-analysis-questions.md`, pedido da segunda rodada (contas, reserva, ranking e foto).
- [Q5] `requirements-analysis-questions.md`, Q5 (usuário e senha, sem e-mail).
- [Q6] `requirements-analysis-questions.md`, Q6 (convidado pode jogar).
- [Q7] `requirements-analysis-questions.md`, Q7 (reserva pode ficar negativa).
- [Q8] `requirements-analysis-questions.md`, Q8 (reserva só em Ranqueada, sem bots).
- [Q9] `requirements-analysis-questions.md`, Q9 (reserva por sala e sala guardada por 15 dias).
- [C1] Pedidos feitos pela pessoa durante a construção: fundo vermelho, nomes das mãos em inglês sem o valor das
  cartas e lápis.
- Imagens `01-mesa-geral.jpg`, `07-painel-de-raise.jpg`, `14-side-pot.jpg` e
  `15-lobby-start-game.jpg`, em `referencias-poker/referencias/`, vistas para confirmar layout.

## Assumptions & Open Questions

- Os pressupostos da seção "Pressupostos" valem até o usuário confirmar ou mudar.
- Open questions: None.
