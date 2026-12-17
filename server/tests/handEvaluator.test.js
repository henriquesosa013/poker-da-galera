'use strict';

const { evaluate, compareHands, CATEGORY } = require('../engine/handEvaluator');
const { hand } = require('./helpers');

const ev = (text) => evaluate(hand(text));

describe('avaliador de maos (FR1.7, FR1.8)', () => {
  test.each([
    ['carta alta', 'As Kd 9c 7h 3s', CATEGORY.HIGH_CARD, 'HIGH CARD'],
    ['par de Ases', 'As Ad 9c 7h 3s', CATEGORY.PAIR, 'ONE PAIR'],
    ['par de 7', '7s 7d 9c Kh 3s', CATEGORY.PAIR, 'ONE PAIR'],
    ['dois pares', 'As Ad 9c 9h 3s', CATEGORY.TWO_PAIR, 'TWO PAIR'],
    ['trinca', 'As Ad Ac 9h 3s', CATEGORY.TRIPS, 'THREE OF A KIND'],
    ['sequencia', '5s 6d 7c 8h 9s', CATEGORY.STRAIGHT, 'STRAIGHT'],
    ['flush', 'As 9s 7s 4s 2s', CATEGORY.FLUSH, 'FLUSH'],
    ['full house', 'As Ad Ac 9h 9s', CATEGORY.FULL_HOUSE, 'FULL HOUSE'],
    ['quadra', 'As Ad Ac Ah 9s', CATEGORY.QUADS, 'FOUR OF A KIND'],
    ['straight flush', '5h 6h 7h 8h 9h', CATEGORY.STRAIGHT_FLUSH, 'STRAIGHT FLUSH'],
    ['royal flush', 'Th Jh Qh Kh Ah', CATEGORY.ROYAL_FLUSH, 'ROYAL FLUSH'],
  ])('reconhece %s', (_name, cards, category, label) => {
    const result = ev(cards);
    expect(result.category).toBe(category);
    expect(result.label).toBe(label);
  });

  test('a roda A-2-3-4-5 e a menor sequencia e perde para 2-3-4-5-6', () => {
    const wheel = ev('As 2d 3c 4h 5s');
    const sixHigh = ev('2s 3d 4c 5h 6s');
    expect(wheel.category).toBe(CATEGORY.STRAIGHT);
    expect(compareHands(sixHigh, wheel)).toBeGreaterThan(0);
  });

  test('um Ás nao fecha sequencia "em volta" (Q-K-A-2-3 nao e sequencia)', () => {
    expect(ev('Qs Kd Ac 2h 3s').category).toBe(CATEGORY.HIGH_CARD);
  });

  test('o kicker desempata pares iguais', () => {
    const better = ev('As Ad Kc 7h 3s');
    const worse = ev('Ah Ac Qc 7d 3d');
    expect(compareHands(better, worse)).toBeGreaterThan(0);
  });

  test('empate exato quando as 5 melhores cartas sao equivalentes', () => {
    const a = evaluate(hand('As Ad Kc Qh 9s 4d 2c'));
    const b = evaluate(hand('Ah Ac Ks Qd 9d 3s 2h'));
    expect(compareHands(a, b)).toBe(0);
  });

  test('escolhe a melhor mao de 5 entre 7 cartas e devolve quais cartas a formam', () => {
    const result = ev('As Kd 2h 7c 7d 7s 9c');
    expect(result.category).toBe(CATEGORY.TRIPS);
    expect(result.best).toEqual(expect.arrayContaining(['7c', '7d', '7s']));
    expect(result.best).toHaveLength(5);
  });

  test('full house de 7 cartas vence flush mais baixo e usa a trinca maior', () => {
    const full = ev('Ks Kd Kc 2h 2d 9s 4c');
    expect(full.category).toBe(CATEGORY.FULL_HOUSE);
    expect(full.tiebreak.slice(0, 2)).toEqual([13, 2]);
  });

  test('duas trincas em 7 cartas viram full house', () => {
    const result = ev('Ks Kd Kc 2h 2d 2s 4c');
    expect(result.category).toBe(CATEGORY.FULL_HOUSE);
    expect(result.tiebreak.slice(0, 2)).toEqual([13, 2]);
  });

  test('flush de 7 cartas usa as 5 maiores do naipe', () => {
    const result = ev('As Ks 9s 5s 3s 2s 7d');
    expect(result.category).toBe(CATEGORY.FLUSH);
    expect(result.best.sort()).toEqual(['3s', '5s', '9s', 'Ks', 'As'].sort());
  });

  test('avalia a mao parcial de 2 cartas (pre-flop)', () => {
    expect(ev('As Ad').label).toBe('ONE PAIR');
    expect(ev('As Kd').label).toBe('HIGH CARD');
  });

  test('categorias ordenadas: quadra vence full house, que vence flush', () => {
    const quads = ev('As Ad Ac Ah 9s');
    const full = ev('Ks Kd Kc 9h 9s');
    const flush = ev('As 9s 7s 4s 2s');
    expect(compareHands(quads, full)).toBeGreaterThan(0);
    expect(compareHands(full, flush)).toBeGreaterThan(0);
  });

  test('rejeita cartas repetidas, invalidas ou em quantidade errada', () => {
    expect(() => evaluate(hand('As As Kd 7c 3s'))).toThrow(RangeError);
    expect(() => evaluate(hand('Xs Kd 7c 3s 2h'))).toThrow(RangeError);
    expect(() => evaluate(hand('As'))).toThrow(RangeError);
  });
});
