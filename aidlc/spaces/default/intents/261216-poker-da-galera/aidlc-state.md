# AI-DLC State Tracking

## Project Information
- **Project**: # Poker da Galera — especificação do projeto Quero criar um jogo de poker Texas Hold'em multiplayer pelo navegador, pra jogar ao vivo com meus amigos, no estilo do "Poker Night" do Discord. ## Referências visuais Veja todas as imagens em @referencias/ — o nome de cada arquivo descreve o momento do jogo e a animação que ele mostra. Use como referência de LAYOUT, RITMO e CLIMA (cartoon, fofo, colorido, cantos arredondados), mas com arte, personagens e nome PRÓPRIOS. Nada de assets, nomes ou marca do Discord. Nome do jogo: "Poker da Galera". ## Stack - Backend: Node.js + Express + Socket.IO - Frontend: Vite + React, Framer Motion (UI) + GSAP (sequências maiores) - Sons: Howler.js - Testes: Jest - Deploy: Render (um único serviço servindo o front buildado + o socket) ## Segurança (obrigatório) - TODA lógica no servidor: baralho, embaralhar (crypto.randomInt), distribuir, apostas, turnos, avaliação de mãos e vencedor - Cada jogador recebe SÓ as próprias cartas; as dos outros só no showdown - Servidor valida toda ação (vez do jogador, valor mínimo do raise, fichas) - Motor do jogo como classe pura, sem depender do Socket.IO (fácil de testar) ## Lobby e salas - Tela inicial: nome + escolher avatar → "Criar sala" ou "Entrar com código" - Sala com código (/sala/ABC123); botão INVITE copia o link - 2 a 8 jogadores; o criador é o host - Antes de começar: mesa vazia com o modo de jogo no centro ("CASUAL"), botão START GAME (host) e "Edit Table Settings" no canto - Host configura: fichas iniciais (1000), blinds (10/20), tempo por jogada (30s), aumento de blinds a cada X minutos (opcional), permitir rebuy - Host: ADD BOT, remover bot/jogador, iniciar partida - SPECTATE: assistir sem jogar; espectador vê o botão "JOIN TABLE" pra sentar - Sit out (sair por uma mão) e voltar - Reconexão: se cair, volta pro mesmo lugar com as mesmas cartas ## Regras do Hold'em - Botão "D" gira a cada mão; small e big blind automáticos (regra especial heads-up) - Rodadas: pré-flop, flop, turn, river, showdown - Ações: FOLD, CHECK, CALL, BET/RAISE, ALL-IN - Raise mínimo correto (pelo menos o último aumento) - Side pots corretos com vários all-ins - Avaliação completa (carta alta → royal flush), kickers, empate divide o pote - Showdown: vencedor mostra as cartas; perdedor pode mostrar ou esconder (muck) - Se todos derem fold, o vencedor pode escolher mostrar ou não - Timer por jogada; se acabar: check se possível, senão fold - Fim da partida quando sobrar 1 jogador com fichas → tela de vencedor → volta pro lobby da mesa ## Interface - Fundo ilustrado em CSS/SVG (cidade à noite com neon, tons roxo/azul) - Mesa oval verde com borda grossa azul-escura e mascote ORIGINAL no topo da mesa - Até 8 assentos em volta. Cada um com: avatar redondo grande, caixa com nome + fichas, badge de nível, badge "D" do dealer, 2 cartas viradas atrás do avatar, selo "BOT" se for bot, etiqueta da última ação embaixo do nome - Centro: caixa "POT" com pilha de fichas ao lado e valor; 5 cartas comunitárias - Minhas 2 cartas grandes, em leque, embaixo do meu avatar, com etiqueta da mão atual em português ("CARTA ALTA", "PAR DE ÁS", "FLUSH"...) - Cartas que fazem parte da minha melhor mão ficam com contorno verde - Pré-ações quando NÃO é minha vez (toggle): CHECK, CHECK/FOLD, CALL ANY - Ações na minha vez: CALL / CHECK, FOLD, RAISE / BET - Painel de raise: barra que desliza de baixo pra cima com slider (marcas MIN, 1/4, 1/2, 3/4, ALL IN), caixa do valor com botões - e +, botão CONFIRM e X pra fechar - Topo esquerdo: SPECTATE, INVITE, ADD BOT - Topo direito: emojis, ajuda (ranking das mãos), configurações (som, velocidade) - Fonte arredondada (Fredoka ou Baloo 2), botões com borda grossa e sombra - Cartas brancas arredondadas, naipes vermelhos/pretos grandes, verso rosa/vermelho - Responsivo: desktop 16:9 como principal; no celular mesa vertical e botões grandes ## Avatares e mascote - 12 personagens originais em SVG (frutas e bichinhos fofos, rosto simples) - Mascote original no topo da mesa: rosto simples (olhos + boca) que muda de expressão — neutro, feliz/sorrindo quando alguém ganha, piscando no idle. É dele que as cartas saem e pra ele que voltam. ## Animações (PRIORIDADE ALTA: o jogo deve parecer vivo) Estilo cartoon com "bounce"/elástico, 60fps, sem travar a jogabilidade. ### Começo e fim de cada mão - Fim da mão: as cartas da mesa "explodem" pra cima e se espalham girando pela tela (algumas crescem como se viessem na direção da câmera) e depois são SUGADAS de volta pro mascote (ver 12a e 12b) - A mesa fica limpa por ~1s e o pote volta a $0 - Distribuição: as cartas saem do mascote e GIRAM EM ARCO pela borda da mesa até cada jogador, uma por vez, parando viradas pra baixo atrás do avatar (ver 02a e 02b) - Minhas 2 cartas viram pra cima ao chegar ### Vez do jogador - Timer em forma de "pizza" verde por cima do avatar, esvaziando no sentido horário; fica vermelho e pisca no final (ver 04) - Contorno do avatar brilha enquanto é a vez dele ### Ações - Check / Call / Bet / Raise: raios amarelos explodem em volta do avatar + anel dourado que expande e some (ver 06) - Etiqueta da ação entra com pop embaixo do nome: "CHECK", "CALL $154", "BET $10", "RAISE $374" - Fold: nuvem/puff de fumaça laranja cartoon em cima do avatar; o card do jogador fica cinza/transparente com a etiqueta "FOLD" (ver 05) - All-in: efeito maior (anel + raios + etiqueta "ALL IN" destacada) ### Fichas e pote - Ao apostar, fichas coloridas pulam do avatar até o centro - A pilha de fichas ao lado do "POT" cresce conforme o pote - O valor do pote sobe contando (contador animado) - Side pot: aparece uma segunda caixa "SIDE POT" ao lado do "POT" (ver 14) ### Cartas comunitárias - Flop: 3 cartas voam até a mesa e viram (flip 3D) uma após a outra (ver 13) - Turn e river: uma carta por vez com flip ### Showdown e vitória - Botões "SHOW CARDS" / "FOLD" pra quem ainda está na mão; cartas mostradas aparecem viradas pra cima acima do avatar (ver 08) - Cartas que NÃO fazem parte da mão vencedora ficam cinzas; as vencedoras continuam brilhantes (ver 10) - Vencedor: anéis dourados explodem em volta do avatar, raios amarelos, e as fichas voam do pote até ele em arco, várias fichas coloridas em sequência (ver 09) - Roseta/medalha dourada aparece no avatar do vencedor por alguns segundos - Etiqueta "VENCEDOR: SEQUÊNCIA" (nome da mão) embaixo do nome - Split pot: o efeito acontece nos vencedores e as fichas se dividem ### Progressão - Ganhar XP ao jogar; ao subir de nível aparece a faixa "LEVEL UP! >> 5" deslizando no canto inferior esquerdo, com o número num círculo (ver 11) ### Interface - Botões com hover que cresce e clique que "afunda" - Botões deslizam quando muda de pré-ação pra "minha vez" - Emojis sobem em cima do avatar, balançam e somem - Transição suave entre telas; tela final com troféu, confete e ranking ## Efeitos sonoros (PRIORIDADE ALTA) Sons curtos, "fofos" e satisfatórios, com variação leve de tom pra não ficar repetitivo. Use sons CC0 (ex: Kenney.nl Casino Audio / Interface Sounds) ou gere com Web Audio. Nada copiado do Discord. - Embaralhar, distribuir (um "swish" por carta), virar carta - Fichas: apostar, ir pro pote (maior quanto maior o pote), ganhar - Check (toc-toc na mesa), call, raise, fold (puff), all-in (dramático) - "Sua vez" (sininho), timer acabando (tique-taque) - Vitória da mão, level up e vitória da partida (fanfarra curta) - Emojis, entrar/sair da sala, cliques de botão - Música de fundo lo-fi/jazz leve (opcional) - Configurações: volume geral, efeitos, música e mute Todas as animações e sons são disparados pelos eventos do servidor (ex: "handEnded" → cartas explodem e voltam pro mascote; "playerFolded" → puff laranja), pra todo mundo ver a mesma coisa ao mesmo tempo. ## Bots - Decidem pela força da mão + posição + aleatoriedade (fácil/médio/difícil) - Delay de 1-2s; nomes e avatares próprios; selo "BOT" ## Qualidade - Testes Jest: avaliador de mãos, side pots, raise mínimo, fluxo de uma mão completa - README com como rodar local, testar com várias abas e fazer deploy no Render ## Prioridades 1) Motor do jogo correto e testado 2) Multiplayer funcionando 3) Visual, animações e sons Use um perfil leve (Express ou similar): é um projeto pessoal.
- **Project Description Source**: project-description.json
- **Project Type**: Greenfield
- **Project Type Source**: workspace scan
- **Scope**: express
- **Start Date**: 2026-12-16T22:34:06Z
- **Question Id**: 24cd01f1
- **State Version**: 8
- **Active Agent**: aidlc-pipeline-deploy-agent
- **Worktree Path**:
- **Bolt Refs**:
- **Practices Affirmed Timestamp**:

## Scope Configuration
- **Stages to Execute**: 0.1 (workspace-scaffold), 0.2 (workspace-detection), 0.3 (state-init), 2.3 (requirements-analysis), 3.5 (code-generation), 3.6 (build-and-test), 4.1 (deployment-pipeline), 4.3 (deployment-execution), 4.4 (observability-setup)
- **Stages to Skip**: 1.1 (intent-capture), 1.2 (market-research), 1.3 (feasibility), 1.4 (scope-definition), 1.5 (team-formation), 1.6 (rough-mockups), 1.7 (approval-handoff), 2.2 (practices-discovery), 2.4 (user-stories), 2.5 (refined-mockups), 2.6 (domain-design), 2.7 (units-generation), 2.8 (contract-design), 2.9 (delivery-planning), 3.1 (functional-design), 3.2 (nfr-requirements), 3.3 (nfr-design), 3.4 (infrastructure-design), 3.7 (ci-pipeline), 4.2 (environment-provisioning), 4.5 (incident-response), 4.6 (performance-validation), 4.7 (feedback-optimization), 2.1 (reverse-engineering — greenfield)
- **Depth**: Minimal
- **Test Strategy**: Minimal
- **Review Override**: 
- **Guard Policy**: off (from scope express)
- **Sensors**: off (from scope express)
- **Learnings**: off (from scope express)
- **Summary Confirmation**: off (from scope express)
- **Plan Approval**: off (from scope express)
- **Collaborators**: off (from scope express)

## Workspace State
- **Project Root**: .
- **Languages**: Unknown
- **Frameworks**: Unknown
- **Build System**: Unknown

## Execution Plan Summary
- **Total Stages**: 9
- **Completed**: 7
- **In Progress**: deployment-execution

## Runtime State
- **Revision Count**: 5

## Phase Progress
<!-- Status values: Pending, Active, Verified, Skipped -->

- **Initialization**: Verified
- **Ideation**: Skipped
- **Inception**: Verified
- **Construction**: Verified
- **Operation**: Active

## Stage Progress
<!-- Checkbox states: [ ] not started, [-] in progress, [?] awaiting approval (gate open), [R] revising (user rejected gate), [x] completed, [S] skipped via --stage/--phase jump -->

### INITIALIZATION PHASE
- [x] workspace-scaffold — EXECUTE
- [x] workspace-detection — EXECUTE
- [x] state-init — EXECUTE

### IDEATION PHASE
- [ ] intent-capture — SKIP
- [ ] market-research — SKIP
- [ ] feasibility — SKIP
- [ ] scope-definition — SKIP
- [ ] team-formation — SKIP
- [ ] rough-mockups — SKIP
- [ ] approval-handoff — SKIP

### INCEPTION PHASE
- [ ] reverse-engineering — SKIP
- [ ] practices-discovery — SKIP
- [x] requirements-analysis — EXECUTE
- [ ] user-stories — SKIP
- [ ] refined-mockups — SKIP
- [ ] domain-design — SKIP
- [ ] units-generation — SKIP
- [ ] contract-design — SKIP
- [ ] delivery-planning — SKIP

### CONSTRUCTION PHASE
- [ ] functional-design — SKIP
- [ ] nfr-requirements — SKIP
- [ ] nfr-design — SKIP
- [ ] infrastructure-design — SKIP
- [x] code-generation — EXECUTE
- [x] build-and-test — EXECUTE
- [ ] ci-pipeline — SKIP

### OPERATION PHASE
- [x] deployment-pipeline — EXECUTE
- [ ] environment-provisioning — SKIP
- [-] deployment-execution — EXECUTE
- [ ] observability-setup — EXECUTE
- [ ] incident-response — SKIP
- [ ] performance-validation — SKIP
- [ ] feedback-optimization — SKIP

## Current Status
- **Lifecycle Phase**: OPERATION
- **Current Stage**: deployment-execution
- **Next Stage**: observability-setup
- **Status**: Running
- **Last Updated**: 2026-12-17T04:28:37Z

## Session Resume Point
- **Last Completed Stage**: deployment-pipeline
- **Next Action**: Execute Deployment Execution
- **Pending Artifacts**: none
