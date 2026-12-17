'use strict';

const { buildPots } = require('../engine/pots');

describe('side pots (FR1.6)', () => {
  test('sem all-in existe um unico pote com todos elegiveis', () => {
    const pots = buildPots([
      { id: 'a', amount: 100 },
      { id: 'b', amount: 100 },
      { id: 'c', amount: 100 },
    ]);
    expect(pots).toEqual([{ amount: 300, eligible: ['a', 'b', 'c'] }]);
  });

  test('um all-in curto cria pote principal e um lateral', () => {
    const pots = buildPots([
      { id: 'a', amount: 50 }, // all-in
      { id: 'b', amount: 200 },
      { id: 'c', amount: 200 },
    ]);
    expect(pots).toEqual([
      { amount: 150, eligible: ['a', 'b', 'c'] },
      { amount: 300, eligible: ['b', 'c'] },
    ]);
  });

  test('tres all-ins de valores diferentes criam tres camadas', () => {
    const pots = buildPots([
      { id: 'a', amount: 100 },
      { id: 'b', amount: 300 },
      { id: 'c', amount: 600 },
      { id: 'd', amount: 600 },
    ]);
    expect(pots).toEqual([
      { amount: 400, eligible: ['a', 'b', 'c', 'd'] },
      { amount: 600, eligible: ['b', 'c', 'd'] },
      { amount: 600, eligible: ['c', 'd'] },
    ]);
    expect(pots.reduce((s, p) => s + p.amount, 0)).toBe(1600);
  });

  test('quem deu fold contribui para o pote mas nao e elegivel', () => {
    const pots = buildPots([
      { id: 'a', amount: 100, folded: true },
      { id: 'b', amount: 100 },
      { id: 'c', amount: 100 },
    ]);
    expect(pots).toEqual([{ amount: 300, eligible: ['b', 'c'] }]);
  });

  test('fold depois de apostar mais que o all-in curto: parte vai ao principal, parte ao lateral', () => {
    const pots = buildPots([
      { id: 'a', amount: 40 }, // all-in
      { id: 'b', amount: 100, folded: true },
      { id: 'c', amount: 150 },
      { id: 'd', amount: 150 },
    ]);
    expect(pots).toEqual([
      { amount: 160, eligible: ['a', 'c', 'd'] },
      { amount: 280, eligible: ['c', 'd'] },
    ]);
    expect(pots.reduce((s, p) => s + p.amount, 0)).toBe(440);
  });

  test('aposta maior que todos os outros fica num pote so dele (devolvida ao dono)', () => {
    const pots = buildPots([
      { id: 'a', amount: 500 },
      { id: 'b', amount: 200 },
    ]);
    expect(pots).toEqual([
      { amount: 400, eligible: ['a', 'b'] },
      { amount: 300, eligible: ['a'] },
    ]);
  });

  test('camadas vizinhas com os mesmos elegiveis viram um pote so', () => {
    const pots = buildPots([
      { id: 'a', amount: 100 },
      { id: 'b', amount: 100 },
      { id: 'c', amount: 60, folded: true },
    ]);
    expect(pots).toEqual([{ amount: 260, eligible: ['a', 'b'] }]);
  });
});
