'use strict';

const fs = require('fs');
const path = require('path');
const { createDeck, shuffle, newShuffledDeck, isValidCard } = require('../engine/cards');
const { sequenceRng } = require('./helpers');

describe('baralho (FR1.2, NFR2)', () => {
  test('tem 52 cartas validas e sem repeticao', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck).size).toBe(52);
    expect(deck.every(isValidCard)).toBe(true);
  });

  test('o embaralhamento usa o gerador injetado e mantem as 52 cartas', () => {
    const calls = [];
    const rng = (max) => {
      calls.push(max);
      return 0;
    };
    const shuffled = shuffle(createDeck(), rng);
    expect(calls).toHaveLength(51); // Fisher-Yates: um sorteio por posicao de 51 ate 1
    expect(calls[0]).toBe(52);
    expect(calls[calls.length - 1]).toBe(2);
    expect([...shuffled].sort()).toEqual([...createDeck()].sort());
  });

  test('o mesmo gerador deterministico produz a mesma ordem', () => {
    const a = shuffle(createDeck(), sequenceRng([3, 7, 1, 9]));
    const b = shuffle(createDeck(), sequenceRng([3, 7, 1, 9]));
    expect(a).toEqual(b);
    expect(a).not.toEqual(createDeck());
  });

  test('rejeita indice invalido devolvido pelo gerador', () => {
    expect(() => shuffle(createDeck(), () => 999)).toThrow(RangeError);
  });

  test('o gerador padrao (crypto.randomInt) embaralha sem perder cartas', () => {
    const deck = newShuffledDeck();
    expect(new Set(deck).size).toBe(52);
  });

  test('o modulo do baralho nao usa Math.random', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'engine', 'cards.js'), 'utf8');
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code).not.toMatch(/Math\.random/);
    expect(code).toMatch(/crypto\.randomInt/);
  });
});
