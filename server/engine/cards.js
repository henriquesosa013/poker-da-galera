'use strict';

/**
 * Cartas e baralho.
 * Uma carta e uma string de 2 caracteres: valor + naipe, por exemplo "As" (Ás de espadas),
 * "Td" (10 de ouros), "2c" (2 de paus). Naipes: s = espadas, h = copas, d = ouros, c = paus.
 */
const crypto = require('crypto');

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const SUITS = ['s', 'h', 'd', 'c'];

/** Valor numerico da carta: 2..14 (Ás = 14). */
function rankValue(card) {
  return RANKS.indexOf(card[0]) + 2;
}

function suitOf(card) {
  return card[1];
}

/** Cria um baralho novo e ordenado de 52 cartas. */
function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push(rank + suit);
    }
  }
  return deck;
}

/** Gerador padrao: inteiro aleatorio em [0, max) usando o gerador criptografico do Node. */
function secureRng(max) {
  return crypto.randomInt(max);
}

/**
 * Embaralha com Fisher-Yates. `rng(max)` devolve um inteiro em [0, max).
 * O padrao e crypto.randomInt; os testes injetam um gerador deterministico.
 * Devolve um baralho novo e nao altera o recebido.
 */
function shuffle(deck, rng = secureRng) {
  const cards = deck.slice();
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = rng(i + 1);
    if (!Number.isInteger(j) || j < 0 || j > i) {
      throw new RangeError(`rng devolveu um indice invalido: ${j}`);
    }
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

/** Baralho novo ja embaralhado. */
function newShuffledDeck(rng = secureRng) {
  return shuffle(createDeck(), rng);
}

function isValidCard(card) {
  return (
    typeof card === 'string' &&
    card.length === 2 &&
    RANKS.includes(card[0]) &&
    SUITS.includes(card[1])
  );
}

module.exports = {
  RANKS,
  SUITS,
  rankValue,
  suitOf,
  createDeck,
  shuffle,
  newShuffledDeck,
  secureRng,
  isValidCard,
};
