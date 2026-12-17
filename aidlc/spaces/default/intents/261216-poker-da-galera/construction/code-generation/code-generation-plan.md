# Plano de Código — Poker da Galera

## Summary

- Builds: servidor Node/Express/Socket.IO com motor de Texas Hold'em puro e testado, mais cliente Vite/React com mesa animada, sons por Web Audio e deploy único no Render
- Touches: `server/` (engine, salas, socket), `client/` (telas, componentes, animações, áudio), `package.json`, configs de Vite/Jest/Babel, `render.yaml`, `README.md`
- Tests: cerca de 45 casos Jest em 8 arquivos (motor, bots, salas, integração por socket e a matemática do painel de raise), acima da média do plano leve porque o motor é a prioridade 1

## Decisões técnicas

- **Um único pacote** na raiz (`package.json`): dependências do servidor e do cliente juntas, para o Render rodar `npm install && npm run build` e `npm start`.
- **Servidor em CommonJS** (`server/**/*.js`), cliente em ESM (Vite, `client/src/**/*.jsx`). Jest roda os dois via `babel-jest`.
- **Motor puro**: `server/engine/PokerGame.js` não importa Socket.IO, Express nem relógio global; tempo e aleatoriedade entram por parâmetros (`rng`, `now`), o que torna os testes determinísticos. O embaralhamento real usa `crypto.randomInt`.
- **Protocolo por eventos**: o servidor envia `table:state` (estado personalizado por jogador, sem cartas alheias) e `game:event` (`handStarted`, `cardsDealt`, `communityDealt`, `playerActed`, `playerFolded`, `potUpdated`, `showdown`, `potAwarded`, `handEnded`, `turnStarted`, `emoji`, `playerJoined`, `playerLeft`, `gameEnded`). O cliente dispara animação e som a partir de `game:event`, nunca por conta própria.
- **Estado em memória** (sem banco). Reiniciar o servidor encerra as salas (NFR9).
- **Reconexão**: cada jogador recebe um `sessionToken` no servidor (guardado no `localStorage` do navegador) para retomar o assento depois de cair (FR4.6).
- **Sons**: sintetizados por Web Audio, renderizados para buffers WAV e reproduzidos/controlados pelo Howler.js (FR10.1).
- **Arte**: 12 avatares e o mascote são componentes React com SVG próprio; o fundo é SVG/CSS. Nenhum arquivo de `referencias-poker/` entra no pacote (NFR8).

## Passos

- [x] **Step 1** — Estrutura do projeto e configuração de produção: `package.json` (scripts `dev`, `build`, `start`, `test`), `vite.config.mjs` com proxy para `/socket.io`, `.babelrc`/`babel.config.cjs`, `render.yaml`, pastas `server/` e `client/`. (FR11.3, NFR5)
- [x] **Step 2** — Instalar dependências e preparar o Jest (`jest.config.js`, `babel-jest`); registrar o comando exato em `unit-test-instructions.md`. (FR11.1)
- [x] **Step 3** — Baralho e cartas: `server/engine/cards.js` (52 cartas, Fisher-Yates com `crypto.randomInt`, `rng` injetável). Entidades: Card (rank, suit), Deck. (FR1.2, NFR2)
- [x] **Step 4** — Testes de baralho: 52 cartas únicas, embaralhamento usa o `rng` injetado, `Math.random` ausente do módulo. (FR1.2, NFR2)
- [x] **Step 5** — Avaliador de mãos: `server/engine/handEvaluator.js` (melhor mão de 5 entre até 7 cartas, categorias de carta alta a royal flush, kickers, roda A-2-3-4-5, comparação, nomes em português, cartas que formam a mão). Entidade: HandRank (categoria, desempate, cartas, nome). (FR1.7, FR1.8)
- [x] **Step 6** — Testes do avaliador: uma mão por categoria, kickers, roda, empate exato, qual das 7 cartas forma a mão, nomes em português. (FR1.7, FR1.8)
- [x] **Step 7** — Side pots: `server/engine/pots.js` (camadas por contribuição, elegibilidade, jogador em fold contribui mas não ganha). Entidade: Pot (valor, elegíveis). (FR1.6)
- [x] **Step 8** — Testes de side pots: 2 e 3 all-ins de valores diferentes, fold com contribuição, pote sem elegível vira reembolso. (FR1.6)
- [x] **Step 9** — Motor da partida: `server/engine/PokerGame.js` (assentos, dealer, blinds, heads-up, rodadas, ações FOLD/CHECK/CALL/BET/RAISE/ALL-IN, raise mínimo, all-in curto, timeout, showdown, divisão de pote, fim por fold, mostrar/esconder, eliminações, fim da partida, subida de blinds, rebuy, sit out, eventos). Entidades: Seat/Player (id, nome, avatar, fichas, cartas, aposta, estado), HandState (fase, comunitárias, apostas, potes). (FR1.1, FR1.3–FR1.5, FR1.9, FR1.10, FR2.1–FR2.3, FR3.3, FR5.4–FR5.6, FR4.5)
- [x] **Step 10** — Testes do motor: raise mínimo (rejeita abaixo, aceita igual), ordem heads-up, blinds e dealer girando, check inválido, vez errada, ações inválidas sem mudar estado, timeout (check/fold), fluxo completo de uma mão (pré-flop ao pagamento), todos em fold, showdown com mostrar/esconder, fim da partida, sit out, rebuy. (FR1.x, FR2.x, FR3.3, FR5.x)
- [x] **Step 11** — Bots: `server/engine/botAI.js` (força da mão pré e pós-flop, posição, aleatoriedade, 3 dificuldades) e nomes dos bots. (FR6.1, FR6.3)
- [x] **Step 12** — Testes de bots: sempre devolvem ação válida para o motor, difícil folda mão fraca diante de aposta alta mais que o fácil (com `rng` fixo), delay entre 1000 e 2000 ms. (FR6.1, FR6.2)
- [x] **Step 13** — Camada de salas: `server/rooms/Room.js` e `RoomManager.js` (códigos de 6 caracteres, host e transferência, jogadores/espectadores/JOIN TABLE, configurações, bots com delay, timer de jogada, subida de blinds por tempo, reconexão por `sessionToken`, emojis, estado personalizado por jogador). Entidades: Room (código, host, configurações, jogadores, espectadores), Settings (fichas, blinds, tempo, aumento de blinds, rebuy), sessionToken do jogador. (FR3.2, FR3.4, FR4.2–FR4.6, FR5.1–FR5.3, FR6.2)
- [x] **Step 14** — Testes de salas: estado enviado a cada cliente sem cartas alheias (jogador e espectador), código inexistente, limites 2–8, transferência de host, reconexão com as mesmas cartas, configurações aplicadas. (FR3.2, FR3.4, FR4.x, NFR1)
- [x] **Step 15** — Servidor: `server/index.js` e `server/net/socketServer.js` (Express servindo `dist/`, fallback `/sala/:codigo` para `index.html`, `/health`, eventos Socket.IO validados, erros devolvidos ao cliente). (FR3.1, FR4.2, FR9.1, FR11.3)
- [x] **Step 16** — Teste de integração por socket com `socket.io-client`: dois clientes criam e entram numa sala, jogam uma ação, cada um só vê as próprias cartas, ação inválida recebe erro. (FR3.2, FR3.3, FR4.x, NFR1, NFR4)
- [x] **Step 17** — Fundação do cliente: `client/index.html`, `main.jsx`, roteamento por `history` (`/` e `/sala/:codigo`), cliente Socket.IO, store de estado, tela inicial (nome, 12 avatares, Criar sala, Entrar com código), `sessionToken` no `localStorage`. (FR4.1, FR4.2, FR8.1, FR7.11)
- [x] **Step 18** — Mesa e arte: fundo SVG da cidade neon, mesa oval, mascote com 3 expressões, 12 avatares SVG, assentos (até 8), cartas, pote com SIDE POT e pilha de fichas, leque das minhas cartas com etiqueta da mão e contorno verde, lobby pré-partida (CASUAL, START GAME, Edit Table Settings), topo esquerdo/direito, modais de ajuda e configurações, espectador e JOIN TABLE, tela de vencedor. (FR5.1, FR7.1–FR7.5, FR7.8, FR7.9, FR8.2, FR8.3, FR4.4, FR5.6)
- [x] **Step 19** — Ações do jogador: barra CALL/CHECK, FOLD, RAISE/BET, pré-ações (CHECK, CHECK/FOLD, CALL ANY), painel de raise com slider, marcas MIN/1/4/1/2/3/4/ALL IN, valor com − e +, CONFIRM e X; lógica de valores em `client/src/lib/betting.js`. (FR7.6, FR7.7)
- [x] **Step 20** — Testes do cliente: `client/src/lib/betting.test.js` (marcas do slider como frações do pote, limites MIN e ALL IN, passo do − e +, posições dos 8 assentos). (FR7.7, FR7.3)
- [x] **Step 21** — Animações por evento (GSAP e Framer Motion): distribuição em arco, minhas cartas viram, timer pizza, brilho na vez, raios e anel dourado, etiquetas com pop, puff laranja do fold, all-in maior, fichas pulando, contador do pote, flop/turn/river com flip 3D, showdown com cartas cinzas, vitória com anéis/raios/fichas em arco e roseta, split pot, fim de mão (explosão e sucção ao mascote), emojis, botões hover/clique, transições de tela, troféu e confete, velocidade configurável. (FR9.1–FR9.12, FR7.11)
- [x] **Step 22** — Sons: `client/src/audio/synth.js` (sons sintetizados por Web Audio para todos os eventos da lista), `sound.js` (Howler, variação de tom, volume geral, efeitos, mudo, disparo por `game:event`). (FR10.1–FR10.5)
- [x] **Step 23** — Responsivo e acabamento: desktop 16:9, mesa vertical no celular, botões grandes, `data-testid` nos elementos interativos. (FR7.10, NFR7)
- [x] **Step 24** — Documentação e rastreabilidade: `README.md` (rodar local, testar com várias abas, deploy no Render, limite de salas em memória), `code-summary.md`, `traceability.json`. (FR11.2, NFR9)
- [x] **Step 25** — Verificação final: rodar o comando de testes, `npm run build` e subir `npm start` com teste rápido de `/health`; corrigir o que falhar.

## Rastreabilidade (requisito para passo)

| Requisitos | Passos |
|---|---|
| FR1.1–FR1.10, FR2.1–FR2.3 | 3, 5, 7, 9 (testes 4, 6, 8, 10) |
| FR3.1–FR3.4, NFR1, NFR2 | 3, 13, 15 (testes 4, 14, 16) |
| FR4.1–FR4.6, FR5.1–FR5.6 | 9, 13, 15, 17, 18 |
| FR6.1–FR6.3 | 11, 13 (teste 12) |
| FR7.1–FR7.11, FR8.1–FR8.3 | 17, 18, 19, 23 |
| FR9.1–FR9.12, FR10.1–FR10.5 | 15, 21, 22 |
| FR11.1–FR11.3, NFR3–NFR9 | 1, 2, 15, 24, 25 |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "org",
  "ordering": "implement each applicable testable layer, then write and run that layer's tests.",
  "scope": "express",
  "test_strategy": "minimal",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:ce2f02ea46044b6608f869d46a335f95f0cb02f9f57ff69f9bb9eec3eaffe578",
  "contract_sha256": "sha256:84a5a3e61887c7d1c1b47e52b3e4f07013bf47372f8d52d0a6cb13a845efc046"
}
```

Camadas do contrato que não se aplicam: "Repository / data access" e "Data model / database behavior"
não existem como camadas separadas, porque o projeto não tem banco (estado em memória). As
entidades em memória são cobertas pelos testes do motor e das salas (Steps 4 a 14).

## Mudança pedida depois (a pedido do usuário)

- [x] **Step 26** — Visual fiel às imagens de referência (`referencias-poker/referencias/`): mesa com aro em 3D e encaixe do mascote, plates de nome chapados, botões em pílula escura com contorno verde-limão, cartas em proporção 4:5, mascote como cúpula escura, cenário com torres de vidro e árvores, posições dos assentos iguais às da referência, seletor BANK/POT no painel de raise. Arte, personagens, mascote e textos continuam próprios (sem a marca, a loja, os corações nem o "Lucky City" das imagens). XP e nível seguem fora. (FR7.1–FR7.10, FR8.2, FR9.3, FR9.4)
- [x] **Step 27** — Fundo igual à nova referência enviada pelo usuário (teatro escuro vinho com dois feixes de luz vermelha caindo dos cantos de cima e vinheta preta), substituindo o cenário de cidade em `client/src/components/Background.jsx`. Só o fundo muda; o resto do visual fica como está. (FR7.1)
- [x] **Step 28** — Ajustes pequenos do FAQ do Poker Night e acabamento visual, a pedido do usuário (sem nível/XP, sem modo Showdown, sem loja; mesa continua com 8 jogadores): limites das configurações (tempo 15 a 90 s, banco inicial $100 a $10.000, big blind $5 a $500, small blind = metade do big blind), até 17 espectadores, X ao passar o mouse no avatar para remover bot ou jogador (host), guia "How To" nas configurações, botão "Change Settings", selo BOT sobre o avatar, lugares vazios desenhados na mesa e mesa com aro creme/dourado combinando com o fundo novo. (FR4.3, FR5.2, FR5.3, FR7.2, FR7.3)
- [x] **Step 29** — Refazer o visual da mesa seguindo as 17 imagens de `referencias-poker/referencias/` com cores e medidas tiradas dos pixels das imagens (o usuário pediu visual idêntico e confirmou: usar todas as imagens, mantendo o fundo vermelho atual sem mudança). Inclui: aro azul-lilás e encaixe estreito do mascote (sai o creme/dourado do Step 28), placas e etiquetas, pílulas e topo com ícones desenhados em SVG no lugar de emojis e texto, naipes e fonte das cartas, verso rosa, caixa do pote e fichas, timer, anel dourado e medalha, painel de raise. Conferência por comparação lado a lado com as imagens. Personagens e mascote continuam desenhos próprios. (FR7.2–FR7.9, FR8.2, FR8.3, FR9.3, FR9.4, FR9.9)
- [x] **Step 30** — Nomes das mãos em inglês e sem o valor das cartas, a pedido do usuário (substitui o texto em português de FR1.8 e FR9.9): HIGH CARD, ONE PAIR, TWO PAIR, THREE OF A KIND, STRAIGHT, FLUSH, FULL HOUSE, FOUR OF A KIND, STRAIGHT FLUSH, ROYAL FLUSH; etiqueta do vencedor "WINNER: ..."; ajuda com os mesmos nomes; testes atualizados.
- [x] **Step 31** — Lápis branco para desenhar na mesa, pedido novo do usuário: botão de lápis para quem está sentado, traço branco só sobre o feltro (validado também no servidor), visível para todos na sala em tempo real e para quem entra ou reconecta, limpo quando a mão termina. Elementos em memória na sala: traços (autor, id, pontos) e número da rodada de desenho, com limite de pontos por mão. Testes de sala, de socket e da geometria do feltro.
