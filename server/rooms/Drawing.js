'use strict';

/**
 * Desenho a lapis sobre o feltro, em memoria. Guarda os tracos da mao atual para quem entra ou
 * reconecta e confere tudo que o cliente manda: formato, limite de pontos e se o ponto esta no feltro.
 *
 * Pontos: [x0, y0, x1, y1, ...], inteiros de 0 a 1000 dentro da caixa da mesa.
 * Um traco com erase: true e a borracha: desenhado por cima, na ordem, apaga o que estiver embaixo (como no Paint).
 * Os numeros do feltro sao os mesmos de client/src/lib/felt.js.
 */
const FELT = { cx: 499, cy: 484, rx: 408, ry: 375 };
const MAX_POINTS_PER_MESSAGE = 80;
const MAX_POINTS_PER_PLAYER = 4000; // por mao

function isOnFelt(x, y) {
  const dx = (x - FELT.cx) / FELT.rx;
  const dy = (y - FELT.cy) / FELT.ry;
  return dx * dx + dy * dy <= 1;
}

class Drawing {
  constructor() {
    this.round = 1;
    this.strokes = new Map(); // "autor:id" -> { by, stroke, points }
    this.used = new Map(); // autor -> pontos gastos nesta rodada
  }

  /** Acrescenta pontos a um traco (ou a uma borracha). Devolve null se a mensagem for invalida, ou { full } no limite. */
  add(by, stroke, points, erase = false) {
    if (!Number.isInteger(stroke) || stroke < 0 || stroke > 1e9) return null;
    if (!Array.isArray(points) || points.length < 2 || points.length % 2 !== 0) return null;
    if (points.length / 2 > MAX_POINTS_PER_MESSAGE) return null;
    for (let i = 0; i < points.length; i += 2) {
      if (!Number.isInteger(points[i]) || !Number.isInteger(points[i + 1])) return null;
      if (!isOnFelt(points[i], points[i + 1])) return null;
    }
    const used = (this.used.get(by) || 0) + points.length / 2;
    if (used > MAX_POINTS_PER_PLAYER) return { full: true };
    this.used.set(by, used);

    const key = `${by}:${stroke}`;
    const existing = this.strokes.get(key);
    if (existing) existing.points.push(...points);
    else this.strokes.set(key, erase ? { by, stroke, erase: true, points: points.slice() } : { by, stroke, points: points.slice() });
    const kind = (existing || this.strokes.get(key)).erase;
    return kind ? { round: this.round, by, stroke, erase: true, points: points.slice() } : { round: this.round, by, stroke, points: points.slice() };
  }

  /** Limpa a mesa. Devolve o numero da rodada que acabou de ser apagada. */
  clear() {
    const ended = this.round;
    this.round += 1;
    this.strokes.clear();
    this.used.clear();
    return ended;
  }

  snapshot() {
    return { round: this.round, strokes: [...this.strokes.values()] };
  }
}

module.exports = { Drawing, isOnFelt, FELT, MAX_POINTS_PER_MESSAGE, MAX_POINTS_PER_PLAYER };
