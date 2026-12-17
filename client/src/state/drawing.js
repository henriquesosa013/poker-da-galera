// Tracos do lapis. Fica fora do estado do React: chegam muitos pontos por segundo e quem redesenha
// e o canvas (DrawLayer). Cada traco sabe em que rodada foi feito, para a limpeza do fim da mao
// apagar so o que e dela.

const strokes = new Map(); // "autor:id" -> { round, points, erase } (erase: borracha, apaga o que esta embaixo)
const listeners = new Set();
let round = 1;

const changed = () => listeners.forEach((listener) => listener());

export const drawing = {
  strokes,
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  /** Pontos novos, meus (desenhados na hora) ou de outro jogador. */
  add({ by, stroke, points, erase = false, round: strokeRound = round }) {
    const key = `${by}:${stroke}`;
    const existing = strokes.get(key);
    if (existing) existing.points.push(...points);
    else strokes.set(key, { round: strokeRound, points: points.slice(), erase: Boolean(erase) });
    changed();
  },

  /** Troca tudo pelo que o servidor guardou (ao entrar ou reconectar). */
  load(snapshot) {
    strokes.clear();
    round = snapshot.round;
    for (const s of snapshot.strokes) strokes.set(`${s.by}:${s.stroke}`, { round, points: s.points.slice(), erase: Boolean(s.erase) });
    changed();
  },

  /** A mao acabou: apaga os tracos ate a rodada `ended`. */
  clearRound(ended) {
    for (const [key, s] of strokes) if (s.round <= ended) strokes.delete(key);
    round = Math.max(round, ended + 1);
    changed();
  },

  reset() {
    strokes.clear();
    round = 1;
    changed();
  },
};
