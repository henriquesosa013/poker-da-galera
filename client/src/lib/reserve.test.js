import { cropSquare, formatReserve, timeLeft } from './reserve';

test('reserva negativa mostra o sinal antes do cifrao (FR15.1)', () => {
  expect([formatReserve(2000), formatReserve(0), formatReserve(-1000)]).toEqual(['$2,000', '$0', '-$1,000']);
});

test('prazo da sala em dias inteiros (FR18.3)', () => {
  const day = 24 * 3600 * 1000;
  expect([timeLeft(15 * day, 0), timeLeft(1.5 * day, 0), timeLeft(0.4 * day, 0)]).toEqual(['some em 15 dias', 'some em 1 dia', 'some hoje']);
});

test('o recorte da foto e quadrado e nunca sai da imagem (FR16.1)', () => {
  const photo = { width: 400, height: 200 };
  expect(cropSquare(photo, 1, { x: 200, y: 100 })).toMatchObject({ x: 100, y: 0, size: 200 });
  expect(cropSquare(photo, 2, { x: -50, y: 999 })).toMatchObject({ x: 0, y: 100, size: 100 });
  expect(cropSquare(photo, 0.2, { x: 400, y: 100 })).toMatchObject({ x: 200, y: 0, size: 200 });
});
