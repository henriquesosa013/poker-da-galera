# Instruções de teste — Poker da Galera

## Framework e configuração

- **Jest** com `babel-jest` (`@babel/preset-env`), configurado em `jest.config.js` e `babel.config.cjs` na raiz.
- O servidor é CommonJS e o cliente é ESM; os dois são transformados pelo Babel nos testes.
- Ambiente de teste: `node` (sem navegador). Os testes do cliente cobrem apenas lógica pura (`client/src/lib/`).
- Pré-requisito: `npm install` na raiz, Node.js 22.18 ou superior. Os testes não precisam de MongoDB: usam a versão em memória do acesso ao banco.

## Comando desta unidade (a partir da raiz do projeto)

```bash
npx jest --runInBand --runTestsByPath server/tests/cards.test.js server/tests/handEvaluator.test.js server/tests/pots.test.js server/tests/pokerGame.test.js server/tests/bots.test.js server/tests/room.test.js server/tests/socket.integration.test.js server/tests/accounts.test.js server/tests/ledger.test.js server/tests/ranked.test.js server/tests/accounts.integration.test.js server/tests/log.test.js client/src/lib/reserve.test.js client/src/lib/betting.test.js client/src/lib/felt.test.js
```

O comando é executável assim que o Step 2 termina (antes do primeiro teste) e lista só os
arquivos de teste desta entrega, não a suíte inteira do projeto.

## Arquivos de teste e o que cobrem

| Arquivo | Cobre | Requisitos |
|---|---|---|
| `server/tests/cards.test.js` | 52 cartas únicas, embaralhamento com `rng` injetado, ausência de `Math.random` | FR1.2, NFR2 |
| `server/tests/handEvaluator.test.js` | todas as categorias, kickers, roda, empate, cartas da mão, nomes em português | FR1.7, FR1.8 |
| `server/tests/pots.test.js` | side pots com vários all-ins, fold com contribuição, elegibilidade | FR1.6 |
| `server/tests/pokerGame.test.js` | raise mínimo, heads-up, dealer, ações inválidas, timeout, fluxo de uma mão completa, showdown, fim da partida, sit out, rebuy | FR1.1, FR1.3–FR1.5, FR1.9, FR1.10, FR2.x, FR3.3, FR4.5, FR5.4–FR5.6 |
| `server/tests/bots.test.js` | ação sempre válida, dificuldade, delay de 1 a 2 s | FR6.1, FR6.2 |
| `server/tests/room.test.js` | estado sem cartas alheias, códigos, limites, host, reconexão, configurações | FR3.2, FR3.4, FR4.x, FR5.x, NFR1 |
| `server/tests/socket.integration.test.js` | dois clientes reais, privacidade das cartas, erro em ação inválida | FR3.2, FR3.3, FR4.x, NFR1, NFR4 |
| `server/tests/accounts.test.js` | criar conta, entrar, limite de tentativas, sessão, troca de senha, foto | FR12.x, FR16.x, NFR10 |
| `server/tests/ledger.test.js` | entrada, recomeço, saída, dívida, uma contagem por evento, ordem do ranking | FR14.x, FR15.x |
| `server/tests/ranked.test.js` | modo Ranqueada, sem bots nem convidados, sair no meio da mão, host, soma sempre 0 | FR13.x, FR14.x, FR18.4, NFR11 |
| `server/tests/accounts.integration.test.js` | duas contas pela rede, sala que sobrevive ao reinício, banco fora do ar | FR12.x, FR14.7, FR18.x, NFR12 |
| `client/src/lib/reserve.test.js` | reserva negativa, prazo da sala, recorte da foto | FR15.1, FR16.1, FR18.3 |
| `server/tests/mongoStore.test.js` | Mongoose contra um MongoDB de verdade; fica de fora do comando acima e só roda com `npm run test:banco` | FR12.x, FR16.x, FR18.x |
| `client/src/lib/betting.test.js` | marcas do slider, limites, passo do − e +, posições dos assentos | FR7.3, FR7.7 |
| `client/src/lib/felt.test.js` | lápis: limite do feltro e mesma posição em telas diferentes | pedido do usuário (Step 31) |

Volume: cerca de 45 casos. Isso passa da faixa de 5 a 15 do plano leve porque a prioridade 1 do
projeto é o motor correto e a segurança das cartas ocultas; o guia de volume é flexível nesses casos.

## Metas de cobertura

- O plano express não define piso de cobertura de linhas. Nenhum limite é configurado no Jest.
- A meta prática é cobrir cada requisito do motor (FR1 a FR3) com ao menos um teste.
- A verificação final da suíte inteira acontece na etapa Build and Test.

## Mocks e stubs

- Aleatoriedade: o motor recebe `rng(maxExclusivo)` por parâmetro; os testes passam um gerador
  determinístico (sequência fixa) para fixar a ordem do baralho.
- Tempo: o motor recebe `now()` e os timers de sala usam `jest.useFakeTimers()`; nenhum teste espera
  tempo real de 30 s.
- Rede: os testes de motor e sala não abrem socket; só `socket.integration.test.js` sobe o servidor,
  numa porta efêmera (`listen(0)`), e fecha tudo no `afterAll`.
- Não há banco nem serviço externo para simular.

## Dados de teste

- Mãos conhecidas são escritas como texto curto (`"As Ks Qs Js Ts"`) e convertidas por um helper em
  `server/tests/helpers.js`.
- Baralhos fixos para o fluxo da mão completa ficam como listas explícitas dentro do próprio teste.
