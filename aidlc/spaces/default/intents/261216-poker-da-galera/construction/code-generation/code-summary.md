# Resumo do código — Poker da Galera

## Arquivos criados

**Raiz:** `package.json`, `vite.config.mjs`, `jest.config.js`, `babel.config.cjs`, `render.yaml`, `README.md`.

**Servidor (`server/`)**
- `engine/cards.js`: baralho de 52 cartas e embaralhamento Fisher-Yates com `crypto.randomInt`.
- `engine/handEvaluator.js`: melhor mão de 2 a 7 cartas, kickers, roda, nomes em português, cartas que formam a mão.
- `engine/pots.js`: potes principal e laterais em camadas.
- `engine/PokerGame.js`: motor puro (blinds, dealer, heads-up, apostas, raise mínimo, all-in curto, timeout, showdown, mostrar/esconder, fim da partida, sit out, rebuy, subida de blinds, eventos, visão privada por jogador).
- `engine/botAI.js`: decisão dos bots em 3 dificuldades e atraso de 1 a 2 s.
- `rooms/Room.js`, `rooms/RoomManager.js`: salas, host, espectadores, bots, temporizadores, pré-ações, emojis, reconexão.
- `net/socketServer.js`, `index.js`: Socket.IO validado e Express servindo o front compilado, `/health`.
- `tests/`: 7 arquivos de teste e `helpers.js`.

**Cliente (`client/`)**
- `src/lib/betting.js` (+ teste): valores do raise, posições dos assentos, etiquetas.
- `src/state`, `src/net`: estado global, sessão para reconectar, pedidos ao servidor.
- `src/anim/fx.js`, `director.js`: efeitos em GSAP e fila de eventos do servidor.
- `src/audio/synth.js`, `sound.js`: sons sintetizados e Howler.js.
- `src/components/`: fundo SVG, mesa, mascote, 12 avatares, cartas com flip 3D, assentos, pote, leque, barra de ações, painel de raise, topo, lobby, tela do vencedor, janelas, avisos.
- `src/screens/`, `App.jsx`, `styles.css`: telas inicial e da sala, roteamento, visual.

## Decisões importantes

- Um pacote só na raiz; servidor em CommonJS, cliente em ESM.
- O cliente só pede ações; toda validação acontece no servidor. Eventos públicos e o estado de cada jogador nunca carregam cartas fechadas de outros (há teste para isso no estado e nos eventos).
- As animações e os sons vêm de uma fila de eventos do servidor (`game:event`); o estado real continua vindo de `room:state`.
- Aposta é enviada como "total da rodada" (raise para), e as etiquetas mostram esse valor.
- Quem mostra as cartas: o vencedor automaticamente; os demais escolhem; em all-in todos mostram.
- Estado só em memória (sem banco).

## Resultado das verificações

- `npx jest --runInBand`: 8 arquivos, 85 testes passando.
- `npm run build`: compila (aviso de bundle acima de 500 kB, sem impacto prático).
- Servidor em modo produção: `/health` responde e `/sala/ABC123` entrega o app.
- Testado no navegador (Chrome): criar sala, reconectar ao recarregar a página, adicionar 3 bots, iniciar, distribuição, flop/turn/river, fold dos bots, pré-ações, painel de raise (RAISE $60 confirmado), vitória com fichas e fim de mão com cartas explodindo para o mascote.

## Testes escritos mas não executados nesta etapa / pontos sem verificação

- Layout vertical de celular: o CSS existe (mesa em pé, botões grandes), mas a janela de teste não mudou de tamanho, então ele **não foi visto na prática**.
- Sons: gerados e ligados aos eventos, mas **não foram ouvidos** (a verificação foi visual).
- Fluxo com vários humanos em abas diferentes foi coberto pelo teste de integração por socket, mas não à mão no navegador.
- Showdown com escolha de SHOW CARDS/FOLD, side pot na tela, tela de vencedor da partida e rebuy: cobertos por testes do motor e das salas, não vistos no navegador.
- Não há testes automatizados de componentes React (só da lógica pura em `betting.js`).

## Desvios do plano

- Passos 4, 6, 8 etc. cobertos como planejado. O volume de testes (85) ficou acima do estimado (cerca de 45) porque o motor e a privacidade das cartas são a prioridade 1.
- Acrescentei ao avaliador o campo `made` (cartas que formam a mão sem kickers) para o contorno verde.
- A etiqueta da mão atual ficou no assento do jogador (como na referência), não junto ao leque de cartas.
- Para a especificação "ranking das mãos", o texto de ajuda lista exemplos de cada categoria.

## Mudança posterior: visual fiel às referências (Step 26)

Pedido do usuário no gate do Deployment Pipeline: o visual devia ficar igual ao das imagens de `referencias-poker/referencias/`, porque havia formas redondas e quadradas demais.

Alterado:
- `client/src/styles.css` (reescrito): plates de nome chapados, pílulas escuras com contorno verde-limão, cartas em proporção 4:5, painel de raise em faixa escura, sem gradientes e sombras pesadas.
- `client/src/components/TableScene.jsx`: mesa em SVG com aro de duas cores, espessura e encaixe do mascote; posições dos assentos como na referência.
- `client/src/components/Seat.jsx`: plate com etiquetas de ação, mão e vencedor na mesma coluna; badge "D" no fim do plate.
- `client/src/components/Background.jsx`: cenário com torres de vidro, torre rosa, árvores arredondadas, postes e lago.
- `client/src/components/Mascot.jsx`: cúpula de vidro azul-marinho (desenho próprio).
- `client/src/components/RaisePanel.jsx`, `client/src/lib/betting.js` (+ teste): seletor BANK/POT; frações calculadas sobre o pote ou sobre as minhas fichas.
- `client/src/anim/fx.js`, `PotDisplay.jsx`: tamanhos de carta 4:5 e cores das fichas.

Não copiado de propósito: a marca, a loja, os corações, o letreiro "Lucky City", o nível dos jogadores (XP segue fora) e os personagens e a arte das imagens. Avatares, mascote, cenário e textos continuam próprios, como a especificação pediu.

Verificado: 86 testes passando, build ok e conferência visual em Chrome (mesa, assentos, flop, painel de raise). Não visto: layout de celular, showdown/vitória com o novo estilo.

## Mudança posterior: fundo igual à nova referência (Step 27)

Pedido do usuário no gate: o fundo devia ser igual ao da nova imagem de referência (teatro escuro vinho, dois feixes de luz vermelha caindo dos cantos de cima, bordas pretas). `client/src/components/Background.jsx` foi reescrito com esse fundo, substituindo o cenário de cidade. Só o fundo mudou. Verificado em Chrome com a mesa aberta; 86 testes passando e build ok.

## Mudança posterior: ajustes do FAQ do Poker Night e acabamento visual (Step 28)

Pedido do usuário: usar o FAQ do Poker Night como referência, mas nesta versão só as partes visuais e pequenas adições. Ficaram de fora, por decisão dele: nível/XP e LEVEL UP, modo Showdown com reserva de fichas, loja e pacotes de conteúdo. A mesa continua com 8 jogadores (o FAQ diz 7; ele manteve 8).

Adicionado:
- Limites das configurações como no FAQ: tempo 15 a 90 s, banco inicial $100 a $10.000, big blind $5 a $500; o small blind passou a ser sempre metade do big blind (calculado no servidor). Botão "Change Settings". Em `server/rooms/Room.js`, `client/src/components/Modals.jsx`; testes de sala atualizados.
- Até 17 espectadores (`MAX_SPECTATORS`).
- X ao passar o mouse no avatar para o host remover bot ou jogador (`Seat.jsx`, `TableScene.jsx`).
- Guia "How To" nas configurações (`Modals.jsx`).
- Selo BOT sobre o avatar, lugares vazios desenhados na mesa e mesa com aro creme/dourado combinando com o fundo vinho (`Seat.jsx`, `TableScene.jsx`, `styles.css`).

Verificado: 86 testes passando, build ok, conferência em Chrome (mesa, selo BOT, lugares vazios, How To, efeito de vitória). Não visto: layout de celular, X de remoção clicado, janela Edit Table Settings aberta.

## Mudança posterior: visual medido nas referências (Step 29)

O usuário pediu visual idêntico às imagens, usando todas elas e mantendo o fundo vermelho. Cores e medidas foram lidas dos pixels das imagens (1300 x 720) e o palco foi reescrito nessa mesma grade.

- Novo `client/src/stage.css` (palco inteiro, desktop e celular) e `client/src/components/icons.jsx` (naipes e ícones em SVG).
- Refeitos: mesa e encaixe do mascote (`TableScene.jsx`), assentos e medalha (`Seat.jsx`), pote e pilhas de fichas (`PotDisplay.jsx`), cartas, minhas cartas, mascote, painel de raise, topo, lobby e efeitos (`fx.js`).
- Saíram o aro creme/dourado e os círculos de lugar vazio do Step 28, que não existem nas imagens da pasta.
- Fonte: Nunito no lugar de Fredoka (a especificação pedia Fredoka ou Baloo 2), por ser mais próxima das letras das imagens.
- Painel de raise abre em BANK, como na referência.
- `Background.jsx` não foi alterado.

Verificado: 86 testes, build, e em Chrome num quadro de 1300 x 720 (lobby, flop, fold, painel de raise, vitória, 8 jogadores, tela inicial) e de 390 x 844 (8 jogadores). Não visto: side pot, janelas e tela do vencedor com o novo estilo; sons.

## Mudança posterior: nomes das mãos em inglês e lápis (Steps 30 e 31)

- Nomes das mãos em inglês e sem o valor ("ONE PAIR" no lugar de "PAR DE 9") em `server/engine/handEvaluator.js`; vencedor "WINNER: ..." em `director.js`; ajuda em `Modals.jsx`. Isto substitui o texto em português pedido antes em FR1.8 e FR9.9 de `requirements.md`.
- Lápis: botão no topo para quem está sentado; traço branco só no feltro, embaixo das cartas. Novos `server/rooms/Drawing.js`, `client/src/state/drawing.js`, `client/src/lib/felt.js` (+ teste), `client/src/components/DrawLayer.jsx`. O servidor valida feltro, formato e limite de 4000 pontos por jogador por mão, guarda os traços para quem entra ou reconecta e limpa quando a mão termina (e quando a partida começa).
- Espectadores veem o desenho, mas não desenham.

Verificado: 94 testes, build, e em Chrome com dois jogadores (1300 x 720 e 390 x 844): o traço aparece para o outro, para na borda e some no fim da mão. Como a mesa do celular é vertical, o desenho aparece esticado lá. Não visto: desenho com o dedo em aparelho real; o ajuste que deixa começar o traço sobre as cartas de um jogador foi feito depois do teste no navegador.

## Segunda rodada: contas, reserva por sala e foto (Steps 32 a 42)

Esta parte substitui, acima, a frase "Estado só em memória (sem banco)".

**Servidor, novos:** `server/db/` (modelos Mongoose, acesso ao MongoDB e versão em memória), `server/accounts/` (contas, senhas, limite de tentativas, rotas), `server/rooms/Ledger.js` (reserva). **Alterados:** `rooms/Room.js` (modo, host, entrada, saída, recomeço), `rooms/RoomManager.js` (sala guardada), `net/socketServer.js`, `index.js`.

**Cliente, novos:** `net/api.js`, `lib/reserve.js`, `components/AuthPanel.jsx`, `ProfileModal.jsx`, `RankedModals.jsx`. **Alterados:** telas inicial e da sala, lobby, topo, barra de ações, assentos, tela do vencedor, janelas e estilos.

**Configuração:** dependência `mongoose`, `MONGODB_URI` em `render.yaml` (sem valor), `.env.example`, `npm run test:banco`.

### Decisões

- A sala inteira (reservas e fichas) é gravada de uma vez, sempre entre duas mãos. Se o servidor cair no meio de uma mão, vale o fim da anterior.
- Cada servidor que abre a sala recebe um número maior; o antigo não consegue gravar por cima do novo durante uma publicação.
- A Ranqueada só começa se o banco confirmar a gravação naquele momento.
- O nome na mesa vem da conta, não do que o navegador envia.

### Defeitos antigos corrigidos junto

- O botão de recomeçar aparecia durante a mão (quando o servidor recusa) e sumia entre as mãos (quando vale). Agora o pedido pode ser feito a qualquer momento e vale na mão seguinte.
- Quem saía na própria vez deixava a mesa parada até outra ação.
- Sala abandonada com partida em andamento nunca era limpa da memória.
- O encerramento do servidor podia ficar preso em conexões ociosas.

### Verificado

- 133 testes passando e build ok. `npm audit --omit=dev` sem vulnerabilidades.
- 2 testes contra o MongoDB Atlas, e uma partida Ranqueada completa nele com duas contas, reinício do servidor e reservas de volta com soma 0.
- No Chrome, com o banco em memória: criar conta, recorte e envio de foto, troca de modo, entrada, recomeço, ranking, placa da reserva, lista de salas e quadro de 390 x 844.

### Não verificado

- Versão nova no Render, que ainda não foi publicada.
- A placa de pedido de recomeço na fila e a troca de senha na tela (cobertas por testes do servidor).
- Foto tirada de um celular de verdade, e outros navegadores além do Chrome.
- A remoção automática depois de 15 dias pelo MongoDB: o índice existe e a regra foi testada com relógio simulado, mas ninguém esperou 15 dias.

### Atenção

- Com o `.env` preenchido, rodar o jogo no computador usa o mesmo banco que a versão publicada vai usar.
- O usuário do banco criado pelo Atlas tem permissão de administrador do cluster. Para o jogo, bastaria leitura e escrita.

## Ajustes depois da publicação (Step 43)

- **Troféu do ranking:** ficava mais baixo que os outros botões redondos, porque a classe `ranking` também é a da lista
  da tela de vencedor e trazia uma margem. Agora usa `ranking-btn`.
- **Borracha:** com o lápis ligado, segurar o botão direito do mouse apaga para todos os traços que tocar, de qualquer
  jogador. O menu do botão direito não abre sobre a mesa. Servidor: `Drawing.erase`, `Room.erase` e o evento
  `table:erase`; a conta de quais traços foram tocados considera as linhas entre os pontos. Só no mouse: no celular não
  há botão direito.
- **Avisos do lobby da Ranqueada:** sobem e ficam menores, sem cobrir o assento de baixo.
- **Mascote:** guaxinim desenhado aqui (cabeça, máscara, focinho e gravata-borboleta verde), sem mãos, na mesma esfera de
  vidro; continua piscando e sorrindo quando alguém ganha.
- Testes: 140 passando (borracha na sala, pela rede e mesma conta no cliente e no servidor). Visto no Chrome: troféu
  alinhado, avisos, guaxinim e borracha apagando só o traço tocado, inclusive depois de recarregar a página.

## Borracha como a do Paint (Step 44)

A pessoa pediu outra borracha: em vez de sumir com o traço inteiro, segurar o botão direito "desenha apagando", só por
onde o mouse passa. Agora a borracha é um traço com `erase: true`, 5 vezes mais grosso que o lápis, desenhado na ordem
com os outros e com `destination-out` no canvas. O servidor guarda e repassa esse traço como qualquer outro, então
quem entra depois vê a mesa igual. Saíram `Drawing.erase`, `Room.erase` e o evento `table:erase` do Step 43.

Verificado: 137 testes passando (mais 2 só com o banco) e, no Chrome, um risco cortado no meio pela borracha com as
pontas intactas. O arrasto com o botão direito foi simulado por script.

## Showdown um de cada vez (Step 45)

- **Motor** (`PokerGame.js`): o resultado é calculado mas guardado (`_pendingShowdown`); `revealQueue` tem os perdedores
  a partir da esquerda do dealer; `pendingReveal` é só quem escolhe agora. Depois do último perdedor, o vencedor mostra
  (`cardsShown` com `winner: true`), recebe as fichas e sai `potAwarded`. Durante a fila, `result` fica vazio e as fichas
  não mudam, para nada entregar o vencedor antes da hora. Quem sai da mesa esperando a vez esconde as cartas.
- **Sala** (`Room.js`): bot ou quem já saiu esconde em 0,9 s; humano tem 6 s (`muckCurrent`).
- **Tela**: evento `revealTurn` (sininho para quem tem a vez), fumacinha no `cardsMucked`, minhas cartas sobem ao mostrar,
  brilho no avatar de quem escolhe, pausa curta depois de cada mostra.
- Testes: 141 passando (mais 2 só com o banco). Visto no Chrome com dois jogadores automáticos: a vez chegou para mim, as
  cartas subiram ao mostrar; um espectador registrou a ordem perdedor e depois vencedor.
- Inalterado: vitória por fold (o vencedor escolhe mostrar) e all-in (todos mostram de uma vez).
