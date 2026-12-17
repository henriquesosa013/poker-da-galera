'use strict';

const { PokerGame } = require('../engine/PokerGame');
const { decide, botDelay, preflopStrength } = require('../engine/botAI');
const { riggedDeck } = require('./helpers');

/** Gerador pseudo-aleatorio simples e reproduzivel, valores em [0, 1). */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** Mesa de 3 bots; o dealer A abre com raise grande e a decisao e do small blind B. */
function facingBigRaise(bHole) {
  const top = [bHole[0], '3d', 'Qh', bHole[1], '5s', 'Jc'];
  const game = new PokerGame({
    settings: { startingChips: 1000, smallBlind: 10, bigBlind: 20 },
    deckFactory: () => riggedDeck(top),
  });
  ['A', 'B', 'C'].forEach((id, i) => game.addPlayer({ id, name: id, avatar: i, isBot: true }));
  game.startHand();
  game.act('A', { type: 'raise', amount: 400 });
  return game;
}

describe('bots (FR6.1, FR6.2)', () => {
  test('a acao devolvida e sempre valida para o motor, em qualquer dificuldade', () => {
    for (const difficulty of ['easy', 'medium', 'hard']) {
      for (let seed = 1; seed <= 40; seed += 1) {
        const rng = seeded(seed);
        const game = new PokerGame({ settings: { startingChips: 1000, smallBlind: 10, bigBlind: 20 } });
        ['A', 'B', 'C', 'D'].forEach((id, i) => game.addPlayer({ id, name: id, avatar: i, isBot: true }));
        game.startHand();
        let guard = 0;
        while (game.toActId && guard < 80) {
          const id = game.toActId;
          const action = decide(game, id, { difficulty, rng });
          expect(() => game.act(id, action)).not.toThrow();
          guard += 1;
        }
        expect(guard).toBeLessThan(80);
        expect(['showdown', 'handOver']).toContain(game.phase);
      }
    }
  });

  test('mao fraca diante de aposta alta quase sempre desiste; par de Ases quase nunca', () => {
    let trashFolds = 0;
    let acesFolds = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      const trash = decide(facingBigRaise(['7c', '2d']), 'B', { difficulty: 'hard', rng: seeded(seed * 7) });
      const aces = decide(facingBigRaise(['As', 'Ad']), 'B', { difficulty: 'hard', rng: seeded(seed * 7) });
      if (trash.type === 'fold') trashFolds += 1;
      if (aces.type === 'fold') acesFolds += 1;
    }
    expect(trashFolds).toBeGreaterThanOrEqual(48); // pelo menos 80% das vezes
    expect(acesFolds).toBe(0);
  });

  test('a forca pre-flop ordena AA acima de 72 sem naipe', () => {
    expect(preflopStrength(['As', 'Ad'])).toBeGreaterThan(preflopStrength(['7c', '2d']));
    expect(preflopStrength(['As', 'Ks'])).toBeGreaterThan(preflopStrength(['9c', '3d']));
  });

  test('o atraso do bot fica entre 1 e 2 segundos', () => {
    for (let i = 0; i < 100; i += 1) {
      const delay = botDelay(seeded(i + 1));
      expect(delay).toBeGreaterThanOrEqual(1000);
      expect(delay).toBeLessThanOrEqual(2000);
    }
    expect(botDelay(() => 0)).toBe(1000);
    expect(botDelay(() => 0.999)).toBe(1999);
  });

  test('um bot sem a vez nao decide nada (devolve fold seguro)', () => {
    const game = facingBigRaise(['7c', '2d']);
    expect(decide(game, 'C', { rng: seeded(3) })).toEqual({ type: 'fold' });
  });
});
