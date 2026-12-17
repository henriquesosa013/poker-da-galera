'use strict';

/** Converte "As Kd 7c" em ["As", "Kd", "7c"]. */
function hand(text) {
  return text.trim().split(/\s+/);
}

/**
 * Gerador deterministico: devolve sempre o proximo valor da sequencia, limitado ao intervalo.
 * Util para fixar a ordem do baralho nos testes.
 */
function sequenceRng(values) {
  let i = 0;
  return (max) => {
    const value = values[i % values.length] % max;
    i += 1;
    return value;
  };
}

/** Gerador de baralho que NAO embaralha: sempre escolhe o ultimo indice, mantendo a ordem. */
const identityRng = (max) => max - 1;

/**
 * Cria uma funcao de embaralhamento que devolve o baralho com as cartas pedidas no topo,
 * na ordem dada. O resto do baralho completa em ordem natural.
 */
function riggedDeck(topCards) {
  const { createDeck } = require('../engine/cards');
  const rest = createDeck().filter((c) => !topCards.includes(c));
  return [...topCards, ...rest];
}

module.exports = { hand, sequenceRng, identityRng, riggedDeck };
