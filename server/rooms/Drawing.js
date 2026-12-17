'use strict';

/**
 * Desenho a lapis sobre o feltro, em memoria. Guarda os tracos da mao atual para quem entra ou
 * reconecta e confere tudo que o cliente manda: formato, limite de pontos e se o ponto esta no feltro.
 *
 * Pontos: [x0, y0, x1, y1, ...], inteiros de 0 a 1000 dentro da caixa da mesa.
 * Os numeros do feltro sao os mesmos de client/src/lib/felt.js.
 */
const FELT = { cx: 499, cy: 484, rx: 408, ry: 375 };
const MAX_POINTS_PER_MESSAGE = 80;
const MAX_POINTS_PER_PLAYER = 4000; // por mao
const ERASER_RADIUS = 18; // em unidades da mesa (0 a 1000)

function isOnFelt(x, y) {
  const dx = (x - FELT.cx) / FELT.rx;
  const dy = (y - FELT.cy) / FELT.ry;
  return dx * dx + dy * dy <= 1;
}

/** Distancia ao quadrado do ponto (px, py) ao segmento de (ax, ay) a (bx, by). */
function segmentDistance2(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const len2 = vx * vx + vy * vy;
  const k = len2 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / len2)) : 0;
  const dx = ax + k * vx - px;
  const dy = ay + k * vy - py;
  return dx * dx + dy * dy;
}

/** Chaves dos tracos atingidos pela borracha. O cliente usa a mesma conta (client/src/lib/felt.js). */
function eraseHits(strokes, points) {
  const r2 = ERASER_RADIUS * ERASER_RADIUS;
  const hits = [];
  for (const [key, { points: line }] of strokes) {
    let hit = false;
    // Cada trecho do traco (de um ponto ao seguinte), nao so os pontos: um risco rapido tem pontos espacados.
    const last = line.length - 2;
    for (let i = 0; i <= last && !hit; i += 2) {
      const ax = line[i];
      const ay = line[i + 1];
      const bx = i < last ? line[i + 2] : ax;
      const by = i < last ? line[i + 3] : ay;
      for (let j = 0; j < points.length; j += 2) {
        if (segmentDistance2(points[j], points[j + 1], ax, ay, bx, by) <= r2) {
          hit = true;
          break;
        }
      }
    }
    if (hit) hits.push(key);
  }
  return hits;
}

class Drawing {
  constructor() {
    this.round = 1;
    this.strokes = new Map(); // "autor:id" -> { by, stroke, points }
    this.used = new Map(); // autor -> pontos gastos nesta rodada
  }

  /** Acrescenta pontos a um traco. Devolve null se a mensagem for invalida, ou { full } no limite. */
  add(by, stroke, points) {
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
    else this.strokes.set(key, { by, stroke, points: points.slice() });
    return { round: this.round, by, stroke, points: points.slice() };
  }

  /**
   * Borracha: apaga inteiro todo traco (de qualquer jogador) que passe a menos de ERASER_RADIUS de algum
   * ponto. Devolve as chaves apagadas, ou null se a mensagem for invalida.
   */
  erase(points) {
    if (!Array.isArray(points) || points.length < 2 || points.length % 2 !== 0) return null;
    if (points.length / 2 > MAX_POINTS_PER_MESSAGE) return null;
    for (const n of points) if (!Number.isInteger(n) || n < 0 || n > 1000) return null;
    return eraseHits(this.strokes, points).filter((key) => this.strokes.delete(key));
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

module.exports = { Drawing, eraseHits, ERASER_RADIUS, isOnFelt, FELT, MAX_POINTS_PER_MESSAGE, MAX_POINTS_PER_PLAYER };
