import { FELT, isOnFelt, toTablePoint, eraseHits } from './felt';

describe('lapis: so desenha no feltro', () => {
  test('o centro e as pontas internas estao no feltro', () => {
    expect(isOnFelt(FELT.cx, FELT.cy)).toBe(true);
    expect(isOnFelt(FELT.cx - FELT.rx + 1, FELT.cy)).toBe(true);
    expect(isOnFelt(FELT.cx, FELT.cy + FELT.ry - 1)).toBe(true);
  });

  test('o aro, os cantos e fora da mesa nao estao', () => {
    expect(isOnFelt(FELT.cx - FELT.rx - 5, FELT.cy)).toBe(false);
    expect(isOnFelt(0, 0)).toBe(false);
    expect(isOnFelt(1000, 1000)).toBe(false);
    expect(isOnFelt(-50, 484)).toBe(false);
  });

  test('o mesmo ponto da mesa tem as mesmas unidades em telas de tamanhos diferentes', () => {
    const desktop = toTablePoint(288 + 353, 120 + 275, { left: 288, top: 120, width: 706, height: 550 });
    const phone = toTablePoint(43 + 152, 118 + 278, { left: 43, top: 118, width: 304, height: 556 });
    expect(desktop).toEqual({ x: 500, y: 500 });
    expect(phone).toEqual(desktop);
  });
});

test('borracha do cliente acha os mesmos tracos que a do servidor', () => {
  const { eraseHits: serverHits } = require('../../../server/rooms/Drawing');
  const strokes = new Map([['a:1', { points: [100, 100, 140, 100] }], ['b:2', { points: [500, 500] }]]);
  for (const points of [[120, 110], [500, 518], [500, 519], [900, 900]]) {
    expect(eraseHits(strokes, points)).toEqual(serverHits(strokes, points));
  }
  expect(eraseHits(strokes, [120, 110])).toEqual(['a:1']);
  expect(eraseHits(strokes, [500, 519])).toEqual([]);
});
