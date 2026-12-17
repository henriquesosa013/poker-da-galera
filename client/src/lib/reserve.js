// Contas pequenas da reserva e do recorte da foto, separadas das telas para poderem ser testadas.

const DAY = 24 * 60 * 60 * 1000;

/** Dinheiro com sinal na frente: -$1,000. */
export function formatReserve(amount) {
  return `${amount < 0 ? '-' : ''}$${Math.abs(amount).toLocaleString('en-US')}`;
}

/** Quanto falta para a sala sumir, em palavras. */
export function timeLeft(expiresAt, now) {
  const days = Math.floor((expiresAt - now) / DAY);
  if (days >= 2) return `some em ${days} dias`;
  if (days === 1) return 'some em 1 dia';
  return 'some hoje';
}

/**
 * Parte quadrada da foto que aparece no circulo. zoom 1 = o maior quadrado que cabe; center e o ponto da
 * foto (em pixels) no meio do circulo. O quadrado nunca sai da foto.
 */
export function cropSquare({ width, height }, zoom, center) {
  const size = Math.min(width, height) / Math.max(1, zoom);
  const clamp = (value, limit) => Math.min(Math.max(value, size / 2), limit - size / 2);
  const cx = clamp(center.x, width);
  const cy = clamp(center.y, height);
  return { x: cx - size / 2, y: cy - size / 2, size, center: { x: cx, y: cy } };
}
