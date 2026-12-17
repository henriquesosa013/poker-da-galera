# Rastreabilidade final — Poker da Galera

Resultado: **passou**. Saída de `aidlc engine sensor-traceability --stage build-and-test`: `pass: true`,
nenhum requisito sem cobertura, nenhum requisito entregue a outra unidade (`handed_off` vazio).

Este plano não divide o trabalho em Units: toda a construção está em um único passo (code-generation),
então a coluna "unidade" abaixo é sempre o plano inteiro. Os alvos são arquivos do projeto.

## Cobertura por requisito (75 de 75)

| Requisitos | Cobertos em (arquivo) |
|---|---|
| FR1.1, FR1.3, FR1.4, FR1.5, FR1.9, FR1.10, FR2.1, FR2.2, FR2.3, FR3.3, FR4.5, FR5.4 | `server/engine/PokerGame.js` |
| FR1.2 | `server/engine/cards.js` |
| FR1.6 | `server/engine/pots.js` |
| FR1.7, FR1.8 | `server/engine/handEvaluator.js` |
| FR3.1 | `server/net/socketServer.js` |
| FR3.2, FR3.4, NFR1 | `server/tests/room.test.js` |
| FR4.2, NFR6 | `server/rooms/RoomManager.js` |
| FR4.3, FR4.4, FR5.2, FR5.3, FR5.5, FR6.3 | `server/rooms/Room.js` |
| FR4.6, NFR4 | `server/tests/socket.integration.test.js` |
| FR6.1 | `server/engine/botAI.js` |
| FR6.2 | `server/tests/bots.test.js` |
| FR11.1, NFR5 | `server/tests/pokerGame.test.js` |
| NFR2 | `server/tests/cards.test.js` |
| FR11.3 | `server/index.js` |
| FR4.1 | `client/src/screens/HomeScreen.jsx` |
| FR5.1 | `client/src/components/LobbyOverlay.jsx` |
| FR5.6 | `client/src/components/WinnerScreen.jsx` |
| FR7.1 | `client/src/components/Background.jsx` |
| FR7.2, FR9.12 | `client/src/components/TableScene.jsx` |
| FR7.3, FR9.3 | `client/src/components/Seat.jsx` |
| FR7.4, FR9.7 | `client/src/components/PotDisplay.jsx` |
| FR7.5 | `client/src/components/MyHand.jsx` |
| FR7.6, FR9.11 | `client/src/components/ActionBar.jsx` |
| FR7.7 | `client/src/components/RaisePanel.jsx` |
| FR7.8 | `client/src/components/TopBars.jsx` |
| FR7.9, FR7.10, NFR7 | `client/src/styles.css` |
| FR7.11 | `client/src/App.jsx` |
| FR8.1, FR8.3 | `client/src/components/avatars.jsx` |
| FR8.2 | `client/src/components/Mascot.jsx` |
| FR9.1, FR9.9, FR10.5 | `client/src/anim/director.js` |
| FR9.2, FR9.4, FR9.5, FR9.6, FR9.10, NFR3 | `client/src/anim/fx.js` |
| FR9.8 | `client/src/components/PlayingCard.jsx` |
| FR10.1, FR10.2 | `client/src/audio/synth.js` |
| FR10.3 | `client/src/audio/sound.js` |
| FR10.4 | `client/src/components/Modals.jsx` |
| FR11.2, NFR8, NFR9 | `README.md` |

## Requisitos sem cobertura

Nenhum.

## Observação sobre a qualidade da cobertura

"Coberto" aqui significa que existe um arquivo que implementa ou testa o requisito. Os requisitos visuais
e sonoros (FR7 a FR10) foram verificados à mão em Chrome ou ainda não foram vistos; a situação de cada um
está em `build-and-test-summary.md` (limitações conhecidas) e em `test-results.md`.
