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
