'use strict';

const { PokerGame, GameError } = require('../engine/PokerGame');
const { riggedDeck, hand } = require('./helpers');

/**
 * Cria uma mesa com `count` jogadores (A, B, C...) nos assentos 0, 1, 2...
 * `top` fixa as primeiras cartas do baralho. Ordem de saida das cartas, com dealer = A (assento 0):
 *  - 3 jogadores: B, C, A, B, C, A (indices 0..5), depois flop (6-8), turn (9), river (10);
 *  - 2 jogadores (heads-up): B, A, B, A (indices 0..3), depois flop (4-6), turn (7), river (8).
 */
function makeGame(count, { top = [], settings = {}, chips = {}, now } = {}) {
  const game = new PokerGame({
    settings: { startingChips: 1000, smallBlind: 10, bigBlind: 20, ...settings },
    deckFactory: () => riggedDeck(top),
    now,
  });
  'ABCDEFGH'
    .slice(0, count)
    .split('')
    .forEach((id, i) => game.addPlayer({ id, name: `Jogador ${id}`, avatar: i }));
  for (const [id, amount] of Object.entries(chips)) game.getPlayer(id).chips = amount;
  return game;
}

const check = (game) => game.act(game.toActId, { type: 'check' });

/** Todos dao check ate a rodada de apostas mudar de fase (ou a mao acabar). */
function checkDown(game) {
  let guard = 0;
  while (game.toActId && guard < 30) {
    check(game);
    guard += 1;
  }
}

const total = (game) => game.players.reduce((sum, p) => sum + p.chips, 0);

describe('motor: blinds, dealer e ordem de jogo (FR1.3, FR1.4)', () => {
  test('mesa de 3: dealer A, small blind B, big blind C, e A age primeiro no pre-flop', () => {
    const game = makeGame(3);
    expect(game.startHand()).toBe(true);
    expect(game.dealerSeat).toBe(0);
    expect(game.sbId).toBe('B');
    expect(game.bbId).toBe('C');
    expect(game.getPlayer('B').bet).toBe(10);
    expect(game.getPlayer('C').bet).toBe(20);
    expect(game.toActId).toBe('A');
    expect(game.phase).toBe('preflop');
    expect(game.snapshot('A').pot).toBe(30);
  });

  test('heads-up: o dealer e o small blind e age primeiro no pre-flop; o outro abre o pos-flop', () => {
    const game = makeGame(2);
    game.startHand();
    expect(game.sbId).toBe('A');
    expect(game.bbId).toBe('B');
    expect(game.toActId).toBe('A');
    game.act('A', { type: 'call' });
    game.act('B', { type: 'check' });
    expect(game.phase).toBe('flop');
    expect(game.toActId).toBe('B');
  });

  test('o botao do dealer gira a cada mao', () => {
    const game = makeGame(3);
    game.startHand();
    expect(game.snapshot().dealerId).toBe('A');
    game.act('A', { type: 'fold' });
    game.act('B', { type: 'fold' });
    game.skipReveals();
    expect(game.phase).toBe('handOver');
    game.nextHand();
    expect(game.snapshot().dealerId).toBe('B');
    expect(game.sbId).toBe('C');
    expect(game.bbId).toBe('A');
  });

  test('os eventos saem na ordem handStarted, cardsDealt, turnStarted', () => {
    const game = makeGame(3);
    game.startHand();
    const types = game.drainEvents().map((e) => e.type);
    const start = types.indexOf('handStarted');
    expect(start).toBeGreaterThanOrEqual(0);
    expect(types.indexOf('cardsDealt')).toBeGreaterThan(start);
    expect(types.indexOf('turnStarted')).toBeGreaterThan(types.indexOf('cardsDealt'));
    expect(game.drainEvents()).toEqual([]);
  });
});

describe('motor: validacao das acoes (FR3.3) e raise minimo (FR1.5)', () => {
  test('acao fora da vez, check com aposta, valor acima das fichas: erro e estado intacto', () => {
    const game = makeGame(3);
    game.startHand();
    const before = JSON.stringify(game.snapshot('A'));
    const attempt = (id, action, code) => {
      let error;
      try {
        game.act(id, action);
      } catch (e) {
        error = e;
      }
      expect(error).toBeInstanceOf(GameError);
      expect(error.code).toBe(code);
    };
    attempt('B', { type: 'check' }, 'NOT_YOUR_TURN');
    attempt('A', { type: 'check' }, 'CANNOT_CHECK');
    attempt('A', { type: 'raise', amount: 5000 }, 'NOT_ENOUGH_CHIPS');
    attempt('A', { type: 'raise', amount: 20.5 }, 'BAD_AMOUNT');
    attempt('A', { type: 'dance' }, 'BAD_ACTION');
    expect(JSON.stringify(game.snapshot('A'))).toBe(before);
  });

  test('o raise abaixo do minimo e rejeitado e o minimo e aceito', () => {
    const game = makeGame(3);
    game.startHand();
    expect(game.getLegalActions('A').minRaiseTo).toBe(40);
    expect(() => game.act('A', { type: 'raise', amount: 30 })).toThrow(/minimo/);
    game.act('A', { type: 'raise', amount: 40 });
    expect(game.currentBet).toBe(40);
    expect(game.minRaise).toBe(20);
  });

  test('o re-raise precisa ser de pelo menos o ultimo aumento', () => {
    const game = makeGame(3);
    game.startHand();
    game.act('A', { type: 'raise', amount: 60 }); // aumento de 40 sobre o big blind
    expect(game.minRaise).toBe(40);
    expect(game.getLegalActions('B').minRaiseTo).toBe(100);
    expect(() => game.act('B', { type: 'raise', amount: 90 })).toThrow(GameError);
    game.act('B', { type: 'raise', amount: 100 });
    expect(game.currentBet).toBe(100);
  });

  test('all-in curto (abaixo do minimo) nao reabre a aposta para quem ja agiu', () => {
    // C tem so 90: depois do big blind sobram 70, e o all-in de 70 no flop e um aumento curto.
    const game = makeGame(3, { chips: { C: 90 } });
    game.startHand();
    game.act('A', { type: 'call' });
    game.act('B', { type: 'call' });
    game.act('C', { type: 'check' });
    expect(game.phase).toBe('flop');
    game.act('B', { type: 'bet', amount: 40 });
    game.act('C', { type: 'allin' }); // total 70: aumento de 30, menor que o minimo de 40
    expect(game.currentBet).toBe(70);
    expect(game.minRaise).toBe(40);
    game.act('A', { type: 'call' });
    expect(game.toActId).toBe('B');
    expect(() => game.act('B', { type: 'raise', amount: 200 })).toThrow(/reaberta|pagar/);
    game.act('B', { type: 'call' });
    expect(game.phase).toBe('turn');
  });

  test('o tempo da vez acaba: check quando possivel, fold quando ha aposta', () => {
    let clock = 1000;
    const game = makeGame(3, { now: () => clock });
    game.startHand();
    expect(game.isTurnExpired()).toBe(false);
    clock += 31000;
    expect(game.isTurnExpired()).toBe(true);
    expect(game.handleTimeout()).toEqual({ playerId: 'A', action: 'fold' }); // A devia 20
    game.act('B', { type: 'call' });
    expect(game.toActId).toBe('C');
    expect(game.handleTimeout()).toEqual({ playerId: 'C', action: 'check' });
    expect(game.phase).toBe('flop');
  });
});

describe('motor: fluxo completo de uma mao (FR1.4, FR1.10, FR2)', () => {
  // B: Kh Qh, C: 7c 2d, A: As Ad. Mesa: 9s 4h Jd 3c 8h. A faz par de Ases e vence.
  const top = ['Kh', '7c', 'As', 'Qh', '2d', 'Ad', '9s', '4h', 'Jd', '3c', '8h'];

  test('do pre-flop ao pagamento do pote, passando por flop, turn e river', () => {
    const game = makeGame(3, { top });
    game.startHand();
    const startTotal = 3000; // fichas em jogo: as dos jogadores mais as blinds ja no pote
    expect(game.getPlayer('A').hole).toEqual(['As', 'Ad']);

    game.act('A', { type: 'call' });
    game.act('B', { type: 'call' });
    game.act('C', { type: 'check' });
    expect(game.phase).toBe('flop');
    expect(game.community).toEqual(['9s', '4h', 'Jd']);
    checkDown(game);
    expect(game.community).toEqual(['9s', '4h', 'Jd', '3c', '8h']);
    expect(game.phase).toBe('showdown');
    // Ninguem recebe nada antes de os perdedores escolherem: as fichas entregariam quem ganhou.
    expect(game.result).toBeNull();
    expect(game.getPlayer('A').chips).toBe(980);
    game.skipReveals();
    expect(game.phase).toBe('handOver');

    expect(game.result.winners).toEqual(['A']);
    expect(game.result.payouts).toEqual({ A: 60 });
    expect(game.getPlayer('A').chips).toBe(1040);
    expect(game.getPlayer('B').chips).toBe(980);
    expect(game.getPlayer('C').chips).toBe(980);
    expect(total(game)).toBe(startTotal);
    expect(game.result.hands.A.label).toBe('ONE PAIR');
    expect(game.result.pots[0].handLabel).toBe('ONE PAIR');
  });

  test('showdown: cada perdedor escolhe na sua vez, a partir da esquerda do dealer, e o vencedor mostra por ultimo', () => {
    const game = makeGame(3, { top });
    game.startHand();
    game.act('A', { type: 'call' });
    game.act('B', { type: 'call' });
    game.act('C', { type: 'check' });
    checkDown(game);
    // A e o dealer: B escolhe primeiro, depois C. As cartas do vencedor ainda estao fechadas.
    expect(game.pendingReveal).toEqual(['B']);
    expect(game.snapshot('B').players.find((p) => p.id === 'A').cards).toEqual([null, null]);
    expect(game.snapshot('B').pendingRevealIds).toEqual(['B']);
    expect(() => game.showOrMuck('C', true)).toThrow(GameError); // ainda nao e a vez de C

    game.showOrMuck('B', true);
    expect(game.pendingReveal).toEqual(['C']);
    expect(game.snapshot('C').players.find((p) => p.id === 'B').cards).toEqual(['Kh', 'Qh']);
    expect(game.snapshot('C').players.find((p) => p.id === 'A').cards).toEqual([null, null]);
    expect(game.result).toBeNull();

    game.showOrMuck('C', false);
    expect(game.phase).toBe('handOver');
    const seenByB = game.snapshot('B').players;
    expect(seenByB.find((p) => p.id === 'A').cards).toEqual(['As', 'Ad']);
    expect(seenByB.find((p) => p.id === 'C').cards).toEqual([null, null]);
    expect(game.getPlayer('A').chips).toBe(1040);
    expect(game.result.hands.A.label).toBe('ONE PAIR');
    expect(game.result.hands.B.label).toBeTruthy();
    const all = game.drainEvents();
    const events = all.slice(all.findIndex((e) => e.type === 'showdown') + 1);
    expect(events.map((e) => e.type)).toEqual(['revealTurn', 'cardsShown', 'revealTurn', 'cardsMucked', 'cardsShown', 'potAwarded', 'handEnded']);
    expect(events[0].playerId).toBe('B');
    expect(events[4]).toMatchObject({ playerId: 'A', winner: true, cards: ['As', 'Ad'] });
    expect(() => game.showOrMuck('B', true)).toThrow(GameError);
  });

  test('showdown: quem sai da mesa esperando a vez esconde as cartas e sai da fila', () => {
    const game = makeGame(3, { top });
    game.startHand();
    game.act('A', { type: 'call' });
    game.act('B', { type: 'call' });
    game.act('C', { type: 'check' });
    checkDown(game);
    game.removePlayer('C');
    expect(game.revealQueue).toEqual([]);
    game.showOrMuck('B', false);
    expect(game.phase).toBe('handOver');
    expect(game.result.winners).toEqual(['A']);
  });

  test('todos dao fold: o ultimo jogador ganha o pote e pode escolher mostrar ou nao', () => {
    const game = makeGame(3, { top });
    game.startHand();
    game.act('A', { type: 'raise', amount: 60 });
    game.act('B', { type: 'fold' });
    game.act('C', { type: 'fold' });
    expect(game.phase).toBe('showdown');
    expect(game.result.foldWin).toBe(true);
    expect(game.getPlayer('A').chips).toBe(1000 - 60 + 90); // 60 dele + 10 do small + 20 do big
    expect(game.pendingReveal).toEqual(['A']);
    game.showOrMuck('A', false);
    expect(game.phase).toBe('handOver');
    expect(game.snapshot('B').players.find((p) => p.id === 'A').cards).toEqual([null, null]);
  });

  test('empate divide o pote e a ficha impar vai para o primeiro a esquerda do dealer', () => {
    // Blinds 5/10. A e C empatam (A K alto); B desiste. Pote de 45: 22 para A e 23 para C.
    const tieTop = ['3s', 'Ah', 'As', '3d', 'Kc', 'Kd', '2c', '7d', '9h', 'Js', '4d'];
    const game = makeGame(3, { top: tieTop, settings: { smallBlind: 5, bigBlind: 10 } });
    game.startHand();
    game.act('A', { type: 'raise', amount: 20 });
    game.act('B', { type: 'fold' });
    game.act('C', { type: 'call' });
    checkDown(game);
    expect(game.result.winners.sort()).toEqual(['A', 'C']);
    expect(game.result.payouts).toEqual({ C: 23, A: 22 });
    expect(game.getPlayer('B').chips).toBe(995);
    expect(total(game)).toBe(3000);
  });

  test('side pots: tres all-ins de valores diferentes pagam cada pote ao vencedor certo', () => {
    // Pilhas A=1000, B=300, C=100. C tem AA, B tem KK, A tem QQ; mesa sem ajuda.
    const potTop = ['Ks', 'As', 'Qs', 'Kd', 'Ad', 'Qd', '2c', '5h', '9d', '7s', '3h'];
    const game = makeGame(3, { top: potTop, chips: { A: 1000, B: 300, C: 100 } });
    game.startHand();
    game.act('A', { type: 'allin' });
    game.act('B', { type: 'call' });
    game.act('C', { type: 'call' });
    expect(game.phase).toBe('handOver'); // todos all-in: tudo aberto, sem escolha
    expect(game.result.pots.map((p) => p.amount)).toEqual([300, 400, 700]);
    expect(game.result.pots[0].winners).toEqual(['C']);
    expect(game.result.pots[1].winners).toEqual(['B']);
    expect(game.result.pots[2].winners).toEqual(['A']); // aposta nao coberta volta ao dono
    expect(game.getPlayer('C').chips).toBe(300);
    expect(game.getPlayer('B').chips).toBe(400);
    expect(game.getPlayer('A').chips).toBe(700);
    expect(total(game)).toBe(1400);
    // No all-in showdown todos mostram as cartas.
    expect(game.snapshot('A').players.find((p) => p.id === 'C').cards).toEqual(['As', 'Ad']);
  });
});

describe('motor: fim da partida, sit out e rebuy (FR4.5, FR5.4, FR5.6)', () => {
  // Heads-up: A (dealer) tem AA; B tem 7-2.
  const duelTop = ['7c', 'As', '2d', 'Ah', '9s', '4h', 'Jd', '3c', '8h'];

  function duel(settings = {}) {
    const game = makeGame(2, { top: duelTop, settings });
    game.startHand();
    game.act('A', { type: 'allin' });
    game.act('B', { type: 'call' });
    return game;
  }

  test('a partida termina quando sobra um jogador com fichas e devolve o ranking', () => {
    const game = duel();
    expect(game.getPlayer('A').chips).toBe(2000);
    expect(game.getPlayer('B').chips).toBe(0);
    expect(game.nextHand()).toEqual({ status: 'gameOver' });
    expect(game.phase).toBe('gameOver');
    expect(game.gameResult.winnerId).toBe('A');
    expect(game.gameResult.ranking.map((r) => r.id)).toEqual(['A', 'B']);
    expect(game.drainEvents().map((e) => e.type)).toContain('gameEnded');
  });

  test('com rebuy permitido, quem estourou pode comprar de novo e a partida continua', () => {
    const game = duel({ allowRebuy: true });
    expect(game.nextHand()).toEqual({ status: 'waitingRebuy' });
    game.rebuy('B');
    expect(game.getPlayer('B').chips).toBe(1000);
    expect(game.nextHand()).toEqual({ status: 'started' });
  });

  test('sem rebuy permitido, a recompra e recusada', () => {
    const game = duel();
    expect(() => game.rebuy('B')).toThrow(/Rebuy/);
  });

  test('o jogador em sit out nao recebe cartas nem posta blinds e volta quando quiser', () => {
    const game = makeGame(3);
    game.setSitOut('C', true);
    game.startHand();
    expect(game.getPlayer('C').inHand).toBe(false);
    expect(game.getPlayer('C').hole).toEqual([]);
    expect(game.sbId).toBe('A'); // so A e B: heads-up, dealer A e o small blind
    game.act('A', { type: 'fold' });
    game.skipReveals();
    game.setSitOut('C', false);
    expect(game.nextHand()).toEqual({ status: 'started' });
    expect(game.getPlayer('C').inHand).toBe(true);
    expect(game.getPlayer('C').hole).toHaveLength(2);
  });

  test('os blinds sobem a partir da mao seguinte ao pedido', () => {
    const game = makeGame(3);
    game.startHand();
    game.queueBlindIncrease();
    game.act('A', { type: 'fold' });
    game.act('B', { type: 'fold' });
    game.skipReveals();
    game.nextHand();
    expect(game.snapshot().blinds).toEqual({ sb: 20, bb: 40, level: 1 });
    expect(game.getPlayer(game.bbId).bet).toBe(40);
  });
});
