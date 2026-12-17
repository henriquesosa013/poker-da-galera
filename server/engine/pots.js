'use strict';

/**
 * Calculo de potes principal e laterais (side pots).
 *
 * Entrada: contribuicoes de cada jogador na mao inteira, [{ id, amount, folded }].
 * Saida: potes em camadas, [{ amount, eligible: [ids] }], do principal ao ultimo lateral.
 * Quem deu fold contribui para os potes, mas nunca pode ganha-los.
 */

function buildPots(contributions) {
  const players = contributions.filter((c) => c.amount > 0);
  if (players.length === 0) return [];

  // Os niveis sao os valores de contribuicao de quem ainda esta na mao.
  const levels = [
    ...new Set(players.filter((c) => !c.folded).map((c) => c.amount)),
  ].sort((a, b) => a - b);

  // Se todos deram fold (nao deveria acontecer), tudo vai para um unico pote sem elegiveis.
  if (levels.length === 0) {
    return [{ amount: players.reduce((sum, c) => sum + c.amount, 0), eligible: [] }];
  }

  const pots = [];
  let previous = 0;
  for (const level of levels) {
    let amount = 0;
    for (const c of players) {
      amount += Math.max(0, Math.min(c.amount, level) - previous);
    }
    const eligible = players.filter((c) => !c.folded && c.amount >= level).map((c) => c.id);
    if (amount > 0) pots.push({ amount, eligible });
    previous = level;
  }

  // Fichas de quem deu fold acima do maior nivel (raro): somam no ultimo pote.
  const maxLevel = levels[levels.length - 1];
  const leftover = players.reduce((sum, c) => sum + Math.max(0, c.amount - maxLevel), 0);
  if (leftover > 0 && pots.length > 0) pots[pots.length - 1].amount += leftover;

  // Camadas vizinhas com os mesmos elegiveis formam um unico pote.
  const merged = [];
  for (const pot of pots) {
    const last = merged[merged.length - 1];
    if (last && sameSet(last.eligible, pot.eligible)) {
      last.amount += pot.amount;
    } else {
      merged.push({ amount: pot.amount, eligible: pot.eligible.slice() });
    }
  }
  return merged;
}

function sameSet(a, b) {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((x) => set.has(x));
}

module.exports = { buildPots };
