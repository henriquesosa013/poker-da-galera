// Logica pura do cliente: valores do painel de raise, etiquetas de acao e posicao dos assentos.
// Sem React, sem DOM: facil de testar. O servidor continua sendo quem valida tudo.

export const SEAT_COUNT = 8;

/**
 * Centro do avatar de cada um dos 8 assentos, em % do palco. O indice 0 e o jogador local; depois
 * vem 3 a esquerda (medidos nas imagens de referencia) e 4 a direita, no sentido horario.
 */
const LANDSCAPE = [
  { x: 42, y: 77.5 },
  { x: 21.9, y: 72.1 },
  { x: 16.8, y: 51 },
  { x: 24.8, y: 31.2 },
  { x: 73.8, y: 29 },
  { x: 81.4, y: 45 },
  { x: 81.8, y: 61.5 },
  { x: 75.2, y: 78 },
];

const PORTRAIT = [
  { x: 16, y: 82 },
  { x: 12, y: 63 },
  { x: 12, y: 45 },
  { x: 12, y: 27 },
  { x: 88, y: 27 },
  { x: 88, y: 45 },
  { x: 88, y: 63 },
  { x: 88, y: 80 },
];

export function seatPositions(portrait = false) {
  return (portrait ? PORTRAIT : LANDSCAPE).map((p) => ({ ...p }));
}

/** Indice visual (0 = embaixo) de um assento, girando a mesa para o jogador local ficar embaixo. */
export function relativeSeat(seat, mySeat) {
  const base = mySeat === null || mySeat === undefined ? 0 : mySeat;
  return (((seat - base) % SEAT_COUNT) + SEAT_COUNT) % SEAT_COUNT;
}

export function clampRaise(value, { min, max }) {
  const n = Number.isFinite(value) ? Math.round(value) : min;
  return Math.max(min, Math.min(max, n));
}

/**
 * Marcas do slider: MIN, 1/4, 1/2, 3/4 e ALL IN. As fracoes sao do pote (ou do banco); o valor e o total da
 * aposta na rodada ("raise para"), sempre dentro do minimo e do maximo permitidos.
 */
export function sliderMarks({ minRaiseTo, maxRaiseTo, pot, currentBet, basis = 'pot', bank = 0 }) {
  const range = { min: minRaiseTo, max: maxRaiseTo };
  // basis 'pot': fracoes do pote; basis 'bank': fracoes das minhas fichas (o "banco").
  const base = basis === 'bank' ? bank : pot;
  const at = (fraction) => clampRaise(currentBet + base * fraction, range);
  return [
    { key: 'MIN', value: minRaiseTo },
    { key: '1/4', value: at(0.25) },
    { key: '1/2', value: at(0.5) },
    { key: '3/4', value: at(0.75) },
    { key: 'ALL IN', value: maxRaiseTo },
  ];
}

/** Passo do botao "-" ou "+": um big blind, sempre dentro dos limites. */
export function stepRaise(value, direction, { min, max, bigBlind }) {
  return clampRaise(value + direction * Math.max(1, bigBlind), { min, max });
}

/** Posicao (0 a 1) de um valor dentro do slider, para desenhar a barra. */
export function sliderFraction(value, { min, max }) {
  if (max <= min) return 1;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

export function formatMoney(n) {
  return `$${Math.round(n).toLocaleString('en-US')}`;
}

/** Etiqueta que aparece sob o nome do jogador: "CHECK", "CALL $154", "BET $10", "RAISE $374". */
export function actionLabel(lastAction) {
  if (!lastAction) return null;
  switch (lastAction.type) {
    case 'check':
      return 'CHECK';
    case 'call':
      return `CALL ${formatMoney(lastAction.amount)}`;
    case 'bet':
      return `BET ${formatMoney(lastAction.amount)}`;
    case 'raise':
      return `RAISE ${formatMoney(lastAction.amount)}`;
    case 'allin':
      return 'ALL IN';
    case 'fold':
      return 'FOLD';
    default:
      return null;
  }
}

/** Tempo restante da vez entre 0 e 1 (1 = cheio). */
export function timerFraction(deadline, timeLimitSeconds, now) {
  if (!deadline || !timeLimitSeconds) return 0;
  const total = timeLimitSeconds * 1000;
  return Math.max(0, Math.min(1, (deadline - now) / total));
}
