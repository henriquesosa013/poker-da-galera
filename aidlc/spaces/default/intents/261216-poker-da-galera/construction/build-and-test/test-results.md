# Resultados de build e testes — Poker da Galera

Segunda execução desta etapa, depois das mudanças de visual, dos nomes das mãos em inglês e do lápis.

## Build

- Comando: `npm run build`
- Resultado: sucesso em menos de 1 s. CSS 28 kB, JS 590 kB (193 kB com gzip).
- Aviso: bundle acima de 500 kB. Não é falha.

## Testes unitários e de integração

Comando do `unit-test-instructions.md`, rodado da raiz do projeto:

```bash
npx jest --runInBand --runTestsByPath server/tests/cards.test.js server/tests/handEvaluator.test.js server/tests/pots.test.js server/tests/pokerGame.test.js server/tests/bots.test.js server/tests/room.test.js server/tests/socket.integration.test.js client/src/lib/betting.test.js client/src/lib/felt.test.js
```

- Código de saída: 0
- Suítes: 9 de 9 passaram
- Testes: total 94, passaram 94, falharam 0, ignorados 0
- Tempo: cerca de 4 s

| Arquivo | Testes |
|---|---|
| cards.test.js | 6 |
| handEvaluator.test.js | 22 |
| pots.test.js | 7 |
| pokerGame.test.js | 19 |
| bots.test.js | 5 |
| room.test.js | 19 |
| socket.integration.test.js | 4 |
| betting.test.js | 9 |
| felt.test.js | 3 |

Cobertura de linhas: não medida. O plano express não define piso e nenhum limite foi configurado no Jest.

## Verificações adicionais

### Capacidade (NFR6): Node, servidor real, 40 clientes Socket.IO

Script de linha de comando (sem arquivo no repositório): 5 salas com 8 jogadores cada, todos agindo na vez
e um jogador por sala desenhando com o lápis sem parar, por 6 segundos.

- Ações: 160. Mensagens de desenho: 385. Erros: 0.
- Ação até a confirmação: p50 3 ms, p95 7 ms, máximo 11 ms.
- Traço até aparecer para outro jogador: p50 1 ms, p95 2 ms, máximo 8 ms.

### Fluidez das animações (NFR3): Chrome real, sem conclusão para a versão atual

O Chrome limitou a aba a 1 quadro por segundo durante quase toda a medição, porque a janela estava
encoberta. Isso foi confirmado com a mesma página vazia (15 quadros em 15 s).

- Primeira medição, 24 s de jogo com o lápis: 4572 quadros, p95 de 8,4 ms, 14 quadros acima de 33 ms (um deles
  de 1000 ms, típico da limitação).
- Segunda medição, 24 s: 4029 quadros, p95 de 12,4 ms, pelo menos 20 quadros acima de 33 ms, o pior de 1004 ms.
- Em outros 56 s de jogo, já com a aba limitada, nenhuma tarefa do jogo passou de 50 ms.
- A versão anterior do visual tinha 0 quadros acima de 33 ms em 30 s. Não é possível afirmar o mesmo desta.

### Dependências

A verificação de pacotes do npm encontrou 0 vulnerabilidades no que vai para produção. Nas ferramentas de
desenvolvimento há um aviso de gravidade moderada no pacote `glob`, usado só pelo Jest. Não foi alterado,
porque a correção sugerida troca a versão do Jest.

### Sem material do Discord (NFR8)

Busca por "discord", "lucky" e `referencias-poker` em `client/src`, `client/index.html`, `server` e `dist`: 0 arquivos.
O layout segue de perto as imagens de referência, a pedido do usuário; personagens e rosto do mascote são próprios.

### Servidor em modo produção

`/health` respondeu `{"ok":true,"rooms":0}` e `/sala/ABC123` respondeu 200.

## Onde cada coisa foi testada

| Verificação | Onde rodou |
|---|---|
| Motor, salas, bots, integração por socket, painel de raise, limite do feltro | Node (Jest), sem navegador |
| Lobby, mão completa, fold, painel de raise, vitória, side pot, tela do vencedor, configurações da mesa, ajuda, 8 jogadores | Chrome real, quadro de 1300 x 720, à mão |
| Lápis com dois jogadores: aparece para o outro, para na borda, some no fim da mão | Chrome real, à mão |
| Layout de celular com 8 jogadores | Chrome real, quadro de 390 x 844; não em aparelho de verdade |
| Começar um traço sobre as cartas de um jogador; rebuy; lápis com o dedo | não verificado em tela |
| Edge, Firefox e Safari | não verificado |
| Sons | não verificado (nenhum áudio foi ouvido) |

Nenhum teste automatizado roda em navegador real: não há Playwright nem teste de componentes React.
Os testes do cliente cobrem só a lógica pura de `betting.js` e `felt.js`.

## Loop-Back Log

Nenhum loop-back foi necessário.
