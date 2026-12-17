// Geometria do desenho na mesa. Os pontos vao de 0 a 1000 dentro da caixa da mesa (.table-oval),
// entao o mesmo traco cai no mesmo lugar do feltro em qualquer tamanho de tela.
// O servidor confere o feltro de novo com os mesmos numeros (server/rooms/Drawing.js).

export const DRAW_UNITS = 1000;
export const FELT = { cx: 499, cy: 484, rx: 408, ry: 375 };

export function isOnFelt(x, y) {
  const dx = (x - FELT.cx) / FELT.rx;
  const dy = (y - FELT.cy) / FELT.ry;
  return dx * dx + dy * dy <= 1;
}

/** Converte uma posicao da tela para unidades da mesa. `rect` e a caixa da mesa na tela. */
export function toTablePoint(clientX, clientY, rect) {
  return {
    x: Math.round(((clientX - rect.left) / rect.width) * DRAW_UNITS),
    y: Math.round(((clientY - rect.top) / rect.height) * DRAW_UNITS),
  };
}

/** Raio da borracha, em unidades da mesa. O servidor usa o mesmo valor (server/rooms/Drawing.js). */
export const ERASER_RADIUS = 18;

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

/** Chaves dos tracos que a borracha toca. `strokes` e um Map de chave para { points }. */
export function eraseHits(strokes, points) {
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
