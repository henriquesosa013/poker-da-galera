'use strict';

const { Ledger } = require('../rooms/Ledger');

const ana = { id: 'a', username: 'Ana', avatar: 0, photo: null };
const bia = { id: 'b', username: 'Bia', avatar: 1, photo: null };

describe('reserva da sala (FR14)', () => {
  test('exemplo do pedido: entra devendo 1000, ganha 2000 do amigo e sai com 2000 na reserva', () => {
    const ledger = new Ledger();
    expect(ledger.reserveOf('a')).toBe(0);
    ledger.open('lugar1', ana);
    expect(ledger.reserveOf('a')).toBe(-1000);
    ledger.close('lugar1', 3000);
    expect(ledger.reserveOf('a')).toBe(2000);
    ledger.open('lugar2', ana); // joga de novo: comeca com 1000, que saem da reserva
    expect(ledger.reserveOf('a')).toBe(1000);
  });

  test('cada recomeco tira mais 1000, sem limite de divida', () => {
    const ledger = new Ledger();
    ledger.open('s', ana);
    for (let i = 0; i < 5; i += 1) ledger.rebuy('s');
    ledger.close('s', 0);
    expect(ledger.reserveOf('a')).toBe(-6000);
  });

  test('cada entrada e cada saida contam uma vez so, mesmo repetidas', () => {
    const ledger = new Ledger();
    expect([ledger.open('s', ana), ledger.open('s', ana)]).toEqual([true, false]);
    expect([ledger.close('s', 1500), ledger.close('s', 1500), ledger.rebuy('s')]).toEqual([true, false, false]);
    expect(ledger.reserveOf('a')).toBe(500);
  });

  test('o retrato gravado devolve as fichas da mesa para a reserva quando a sala reabre', () => {
    const ledger = new Ledger();
    ledger.open('s1', ana);
    ledger.open('s2', bia);
    const saved = ledger.snapshot((seat) => ({ s1: 1700, s2: 300 })[seat]);
    expect(saved).toEqual([
      { userId: 'a', reserve: -1000, onTable: 1700 },
      { userId: 'b', reserve: -1000, onTable: 300 },
    ]);
    const reopened = new Ledger([{ user: ana, ...saved[0] }, { user: bia, ...saved[1] }]);
    expect([reopened.reserveOf('a'), reopened.reserveOf('b')]).toEqual([700, -700]);
  });
});

describe('ranking da sala (FR15)', () => {
  test('ordena da maior para a menor reserva, com negativos e empate na mesma posicao', () => {
    const user = (id, username) => ({ id, username, avatar: 0, photo: null });
    const row = (u, reserve) => ({ user: u, reserve, onTable: 0 });
    const ledger = new Ledger([row(user('1', 'Duda'), -500), row(user('2', 'Caio'), 250), row(user('3', 'Bia'), 250), row(user('4', 'Ana'), 900)]);
    ledger.open('s', user('4', 'Ana'));
    expect(ledger.ranking().map((r) => [r.position, r.name, r.reserve, r.playing])).toEqual([
      [1, 'Bia', 250, false],
      [1, 'Caio', 250, false],
      [3, 'Ana', -100, true],
      [4, 'Duda', -500, false],
    ]);
  });
});
