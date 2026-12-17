'use strict';

/**
 * Avaliador de maos de Texas Hold'em.
 * Aceita de 2 a 7 cartas e devolve a melhor mao (ate 5 cartas), com desempate por kickers.
 */
const { rankValue, suitOf, isValidCard } = require('./cards');

const CATEGORY = {
  HIGH_CARD: 0,
  PAIR: 1,
  TWO_PAIR: 2,
  TRIPS: 3,
  STRAIGHT: 4,
  FLUSH: 5,
  FULL_HOUSE: 6,
  QUADS: 7,
  STRAIGHT_FLUSH: 8,
  ROYAL_FLUSH: 9,
};

/** Nome de cada mao, como aparece na mesa ("ONE PAIR", "WINNER: STRAIGHT"). */
const CATEGORY_LABEL = [
  'HIGH CARD',
  'ONE PAIR',
  'TWO PAIR',
  'THREE OF A KIND',
  'STRAIGHT',
  'FLUSH',
  'FULL HOUSE',
  'FOUR OF A KIND',
  'STRAIGHT FLUSH',
  'ROYAL FLUSH',
];

const BASE = 15;

/** Combinacoes de `k` elementos de `items` (sem repeticao). */
function combinations(items, k) {
  const result = [];
  const pick = [];
  function walk(start) {
    if (pick.length === k) {
      result.push(pick.slice());
      return;
    }
    for (let i = start; i < items.length; i += 1) {
      pick.push(items[i]);
      walk(i + 1);
      pick.pop();
    }
  }
  walk(0);
  return result;
}

/** Valor numerico unico da mao: categoria primeiro, depois os desempates em ordem. */
function encodeScore(category, tiebreak) {
  let score = category;
  for (let i = 0; i < 5; i += 1) {
    score = score * BASE + (tiebreak[i] || 0);
  }
  return score;
}

/** Avalia ate 5 cartas e devolve { category, tiebreak }. */
function evaluateUpTo5(cards) {
  const values = cards.map(rankValue).sort((a, b) => b - a);
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);

  // Grupos ordenados por quantidade e depois por valor, ambos decrescentes.
  const groups = [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || b.value - a.value);

  const isFiveCards = cards.length === 5;
  const isFlush = isFiveCards && cards.every((c) => suitOf(c) === suitOf(cards[0]));

  let straightHigh = 0;
  if (isFiveCards && counts.size === 5) {
    if (values[0] - values[4] === 4) {
      straightHigh = values[0];
    } else if (values[0] === 14 && values[1] === 5 && values[4] === 2) {
      straightHigh = 5; // roda: A-2-3-4-5
    }
  }

  if (straightHigh && isFlush) {
    const category = straightHigh === 14 ? CATEGORY.ROYAL_FLUSH : CATEGORY.STRAIGHT_FLUSH;
    return { category, tiebreak: [straightHigh] };
  }

  const tiebreak = groups.map((g) => g.value);
  const top = groups[0].count;
  const second = groups[1] ? groups[1].count : 0;

  if (top === 4) return { category: CATEGORY.QUADS, tiebreak };
  if (top === 3 && second === 2) return { category: CATEGORY.FULL_HOUSE, tiebreak };
  if (isFlush) return { category: CATEGORY.FLUSH, tiebreak };
  if (straightHigh) return { category: CATEGORY.STRAIGHT, tiebreak: [straightHigh] };
  if (top === 3) return { category: CATEGORY.TRIPS, tiebreak };
  if (top === 2 && second === 2) return { category: CATEGORY.TWO_PAIR, tiebreak };
  if (top === 2) return { category: CATEGORY.PAIR, tiebreak };
  return { category: CATEGORY.HIGH_CARD, tiebreak };
}

/** Cartas que de fato formam a mao (sem os kickers); vazio para carta alta. */
function madeCards(category, best) {
  if (category === CATEGORY.HIGH_CARD) return [];
  if (category >= CATEGORY.STRAIGHT && category !== CATEGORY.FULL_HOUSE && category !== CATEGORY.QUADS) return best.slice();
  const counts = new Map();
  for (const c of best) counts.set(rankValue(c), (counts.get(rankValue(c)) || 0) + 1);
  return best.filter((c) => counts.get(rankValue(c)) >= 2);
}

/**
 * Melhor mao entre 2 e 7 cartas.
 * Devolve { category, categoryLabel, label, tiebreak, score, best }:
 *  - best: as 5 cartas da melhor mao (ate 5, com kickers);
 *  - made: as cartas que formam a categoria, sem kickers (vazio para carta alta);
 *  - score: numero comparavel (maior vence);
 *  - label e categoryLabel: nome da mao ("ONE PAIR");
 */
function evaluate(cards) {
  if (!Array.isArray(cards) || cards.length < 2 || cards.length > 7) {
    throw new RangeError('evaluate exige de 2 a 7 cartas');
  }
  if (!cards.every(isValidCard) || new Set(cards).size !== cards.length) {
    throw new RangeError('evaluate recebeu cartas invalidas ou repetidas');
  }

  const size = Math.min(5, cards.length);
  let bestResult = null;
  let bestCards = null;
  for (const combo of combinations(cards, size)) {
    const result = evaluateUpTo5(combo);
    const score = encodeScore(result.category, result.tiebreak);
    if (!bestResult || score > bestResult.score) {
      bestResult = { ...result, score };
      bestCards = combo;
    }
  }

  return {
    category: bestResult.category,
    categoryLabel: CATEGORY_LABEL[bestResult.category],
    label: CATEGORY_LABEL[bestResult.category],
    tiebreak: bestResult.tiebreak,
    score: bestResult.score,
    best: bestCards,
    made: madeCards(bestResult.category, bestCards),
  };
}

/** Compara duas avaliacoes: positivo se `a` vence, negativo se `b` vence, 0 se empatam. */
function compareHands(a, b) {
  return a.score - b.score;
}

module.exports = {
  CATEGORY,
  CATEGORY_LABEL,
  evaluate,
  compareHands,
  combinations,
};
