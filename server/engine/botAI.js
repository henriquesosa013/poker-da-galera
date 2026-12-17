'use strict';

/**
 * Decisao dos bots. Pura: recebe o motor, o id do bot e um gerador de numeros em [0, 1).
 * A decisao combina a forca da mao, a posicao na mesa e um fator de aleatoriedade.
 * Facil joga mal (paga demais, aposta pouco); dificil leva em conta as probabilidades do pote.
 */
const { rankValue, suitOf } = require('./cards');
const { evaluate, CATEGORY } = require('./handEvaluator');

const DIFFICULTIES = ['easy', 'medium', 'hard'];

const BOT_NAMES = [
  'Bolota', 'Pipoca', 'Nuvem', 'Mochi', 'Fofão', 'Biscoito', 'Chiclete', 'Tapioca',
  'Pudim', 'Jujuba', 'Brigadeiro', 'Cuscuz',
];

/** Atraso de 1 a 2 segundos antes de o bot agir. */
function botDelay(rng = Math.random) {
  return 1000 + Math.floor(rng() * 1000);
}

/** Forca da mao pre-flop entre 0 e 1 (formula simplificada de Chen). */
function preflopStrength(hole) {
  const [a, b] = hole.map(rankValue).sort((x, y) => y - x);
  const suited = suitOf(hole[0]) === suitOf(hole[1]);
  const base = (v) => (v === 14 ? 10 : v === 13 ? 8 : v === 12 ? 7 : v === 11 ? 6 : v / 2);
  let score = base(a);
  if (a === b) {
    score = Math.max(5, score * 2);
  } else {
    if (suited) score += 2;
    const gap = a - b - 1;
    score -= gap === 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5;
    if (gap <= 1 && a < 12) score += 1;
  }
  return Math.max(0, Math.min(1, (score + 1) / 21));
}

/** Forca da mao depois do flop entre 0 e 1. */
function postflopStrength(hole, community) {
  const ev = evaluate([...hole, ...community]);
  const high = rankValue(hole[0]) > rankValue(hole[1]) ? rankValue(hole[0]) : rankValue(hole[1]);
  switch (ev.category) {
    case CATEGORY.HIGH_CARD:
      return 0.1 + (high / 14) * 0.15;
    case CATEGORY.PAIR: {
      const pairValue = ev.tiebreak[0];
      const boardHigh = Math.max(...community.map(rankValue));
      const usesHole = hole.some((c) => rankValue(c) === pairValue);
      if (!usesHole) return 0.3; // o par e da mesa
      return pairValue >= boardHigh ? 0.6 : 0.45;
    }
    case CATEGORY.TWO_PAIR:
      return 0.75;
    case CATEGORY.TRIPS:
      return 0.82;
    case CATEGORY.STRAIGHT:
      return 0.88;
    case CATEGORY.FLUSH:
      return 0.9;
    default:
      return 0.97;
  }
}

/** Posicao entre 0 (primeiro a agir) e 1 (dealer, ultimo a agir). */
function positionFactor(game, player) {
  const inHand = game.players.filter((p) => p.inHand && !p.folded).sort((a, b) => a.seat - b.seat);
  const dealerIndex = inHand.findIndex((p) => p.seat >= game.dealerSeat);
  const ordered = inHand.slice(dealerIndex + 1).concat(inHand.slice(0, dealerIndex + 1)); // dealer por ultimo
  const index = ordered.findIndex((p) => p.id === player.id);
  return ordered.length > 1 ? index / (ordered.length - 1) : 0.5;
}

const PROFILES = {
  easy: { noise: 0.28, aggression: 0.5, callBias: 0.12, bluff: 0.03 },
  medium: { noise: 0.14, aggression: 0.8, callBias: 0.04, bluff: 0.06 },
  hard: { noise: 0.06, aggression: 1.0, callBias: 0, bluff: 0.1 },
};

/**
 * Escolhe a acao do bot. Devolve { type, amount? } sempre valida para o motor naquele momento.
 */
function decide(game, botId, { difficulty = 'medium', rng = Math.random } = {}) {
  const player = game.getPlayer(botId);
  const legal = game.getLegalActions(botId);
  if (!player || !legal) return { type: 'fold' };

  const profile = PROFILES[difficulty] || PROFILES.medium;
  const preflop = game.phase === 'preflop';
  const base = preflop ? preflopStrength(player.hole) : postflopStrength(player.hole, game.community);
  const position = positionFactor(game, player);
  const noise = (rng() - 0.5) * 2 * profile.noise;
  const strength = Math.max(0, Math.min(1, base + position * 0.06 + noise));

  const toCall = legal.callAmount;
  const pot = Math.max(legal.pot, 1);
  const potOdds = toCall / (pot + toCall);

  const raiseTo = (fraction) => {
    const wanted = Math.round(legal.currentBet + Math.max(game.minRaise, pot * fraction));
    return Math.max(legal.minRaiseTo, Math.min(legal.maxRaiseTo, wanted));
  };
  const aggressive = (fraction) => {
    if (!legal.canRaise) return legal.canCheck ? { type: 'check' } : { type: 'call' };
    const target = raiseTo(fraction);
    if (target >= legal.maxRaiseTo) return { type: 'allin' };
    return { type: legal.isBet ? 'bet' : 'raise', amount: target };
  };

  const bluff = rng() < profile.bluff;

  if (legal.canCheck) {
    if (strength > 0.72 && rng() < 0.55 + profile.aggression * 0.3) return aggressive(0.6 + rng() * 0.4);
    if ((strength > 0.5 && rng() < 0.35 * profile.aggression) || (bluff && position > 0.5)) return aggressive(0.4);
    return { type: 'check' };
  }

  // Ha uma aposta para pagar.
  if (strength > 0.85 && rng() < 0.7 * profile.aggression) return aggressive(0.8 + rng() * 0.6);
  const needed = potOdds + 0.12 - profile.callBias;
  if (strength >= needed || (bluff && toCall <= pot * 0.5)) {
    if (strength > 0.7 && rng() < 0.3 * profile.aggression) return aggressive(0.6);
    return toCall >= player.chips ? { type: 'allin' } : { type: 'call' };
  }
  return { type: 'fold' };
}

module.exports = { decide, botDelay, preflopStrength, postflopStrength, BOT_NAMES, DIFFICULTIES };
