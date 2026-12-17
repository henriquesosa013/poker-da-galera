// Sons sintetizados por codigo (Web Audio nao precisa de arquivos): cada som e calculado em
// amostras, empacotado como WAV e entregue ao Howler. Nada copiado de terceiros.
const RATE = 22050;

function buffer(seconds) {
  return new Float32Array(Math.max(1, Math.floor(seconds * RATE)));
}

/** Soma uma nota (senoide, triangulo ou quadrada) com envelope e deslize de frequencia. */
function tone(buf, { start = 0, dur = 0.2, freq = 440, freqEnd = freq, type = 'sine', vol = 0.4, attack = 0.004, decay = 6 }) {
  const first = Math.floor(start * RATE);
  const length = Math.floor(dur * RATE);
  let phase = 0;
  for (let i = 0; i < length && first + i < buf.length; i += 1) {
    const t = i / RATE;
    const f = freq + (freqEnd - freq) * (i / length);
    phase += (2 * Math.PI * f) / RATE;
    let wave;
    if (type === 'triangle') wave = (2 / Math.PI) * Math.asin(Math.sin(phase));
    else if (type === 'square') wave = Math.sin(phase) > 0 ? 0.6 : -0.6;
    else wave = Math.sin(phase);
    const env = Math.min(1, t / attack) * Math.exp(-t * decay) * Math.min(1, (length - i) / (0.01 * RATE));
    buf[first + i] += wave * env * vol;
  }
}

/** Ruido filtrado (passa-baixa de um polo): `lp` perto de 1 = brilhante, perto de 0 = abafado. */
function noise(buf, { start = 0, dur = 0.1, vol = 0.3, lp = 0.4, lpEnd = lp, attack = 0.003, decay = 12 }) {
  const first = Math.floor(start * RATE);
  const length = Math.floor(dur * RATE);
  let y = 0;
  for (let i = 0; i < length && first + i < buf.length; i += 1) {
    const t = i / RATE;
    const a = lp + (lpEnd - lp) * (i / length);
    y += a * (Math.random() * 2 - 1 - y);
    const env = Math.min(1, t / attack) * Math.exp(-t * decay) * Math.min(1, (length - i) / (0.01 * RATE));
    buf[first + i] += y * env * vol;
  }
}

const NOTE = { C4: 261.6, E4: 329.6, G4: 392, A4: 440, C5: 523.3, E5: 659.3, G5: 784, A5: 880, C6: 1046.5, E6: 1318.5 };

const RECIPES = {
  shuffle: () => {
    const b = buffer(0.6);
    for (let i = 0; i < 9; i += 1) noise(b, { start: i * 0.055, dur: 0.07, vol: 0.28, lp: 0.55, decay: 30 });
    return b;
  },
  deal: () => {
    const b = buffer(0.16);
    noise(b, { dur: 0.14, vol: 0.35, lp: 0.2, lpEnd: 0.85, decay: 14 });
    tone(b, { dur: 0.1, freq: 900, freqEnd: 350, vol: 0.08, decay: 20 });
    return b;
  },
  flip: () => {
    const b = buffer(0.12);
    tone(b, { dur: 0.06, freq: 1300, freqEnd: 600, vol: 0.2, decay: 40 });
    noise(b, { dur: 0.05, vol: 0.2, lp: 0.7, decay: 50 });
    return b;
  },
  chipBet: () => {
    const b = buffer(0.3);
    [0, 0.05, 0.11].forEach((s, i) => tone(b, { start: s, dur: 0.07, freq: 2400 + i * 500, type: 'square', vol: 0.1, decay: 45 }));
    noise(b, { dur: 0.08, vol: 0.12, lp: 0.9, decay: 40 });
    return b;
  },
  chipPot: () => {
    const b = buffer(0.55);
    for (let i = 0; i < 6; i += 1) tone(b, { start: i * 0.06, dur: 0.07, freq: 2000 + (i % 3) * 600, type: 'square', vol: 0.08, decay: 40 });
    tone(b, { start: 0.3, dur: 0.2, freq: 140, freqEnd: 70, vol: 0.3, decay: 10 });
    return b;
  },
  chipWin: () => {
    const b = buffer(0.8);
    for (let i = 0; i < 9; i += 1) tone(b, { start: i * 0.07, dur: 0.09, freq: 1800 + i * 160, type: 'square', vol: 0.08, decay: 30 });
    tone(b, { start: 0.1, dur: 0.6, freq: NOTE.E6, vol: 0.06, decay: 5 });
    return b;
  },
  check: () => {
    const b = buffer(0.3);
    tone(b, { start: 0, dur: 0.1, freq: 190, freqEnd: 90, vol: 0.55, decay: 25 });
    tone(b, { start: 0.14, dur: 0.1, freq: 190, freqEnd: 90, vol: 0.5, decay: 25 });
    noise(b, { start: 0, dur: 0.03, vol: 0.2, lp: 0.3, decay: 80 });
    noise(b, { start: 0.14, dur: 0.03, vol: 0.2, lp: 0.3, decay: 80 });
    return b;
  },
  call: () => {
    const b = buffer(0.3);
    tone(b, { dur: 0.14, freq: 520, freqEnd: 700, vol: 0.28, type: 'triangle', decay: 12 });
    tone(b, { start: 0.04, dur: 0.06, freq: 2600, type: 'square', vol: 0.07, decay: 45 });
    return b;
  },
  raise: () => {
    const b = buffer(0.4);
    tone(b, { dur: 0.12, freq: 440, vol: 0.28, type: 'triangle', decay: 10 });
    tone(b, { start: 0.1, dur: 0.2, freq: 660, vol: 0.28, type: 'triangle', decay: 8 });
    [0.05, 0.12, 0.2].forEach((s) => tone(b, { start: s, dur: 0.06, freq: 2800, type: 'square', vol: 0.06, decay: 45 }));
    return b;
  },
  fold: () => {
    const b = buffer(0.35);
    noise(b, { dur: 0.3, vol: 0.4, lp: 0.12, lpEnd: 0.05, decay: 8 });
    tone(b, { dur: 0.25, freq: 240, freqEnd: 80, vol: 0.2, decay: 10 });
    return b;
  },
  allin: () => {
    const b = buffer(1.1);
    tone(b, { dur: 0.7, freq: 110, freqEnd: 260, vol: 0.4, type: 'triangle', decay: 2.2 });
    noise(b, { dur: 0.6, vol: 0.3, lp: 0.05, lpEnd: 0.9, decay: 1.5, attack: 0.3 });
    tone(b, { start: 0.6, dur: 0.5, freq: 82, vol: 0.5, decay: 5 });
    tone(b, { start: 0.62, dur: 0.45, freq: NOTE.G4, vol: 0.2, type: 'triangle', decay: 5 });
    return b;
  },
  yourTurn: () => {
    const b = buffer(0.9);
    tone(b, { dur: 0.8, freq: NOTE.A5, vol: 0.3, decay: 5 });
    tone(b, { start: 0.0, dur: 0.8, freq: NOTE.A5 * 2.76, vol: 0.1, decay: 7 });
    tone(b, { start: 0.12, dur: 0.7, freq: NOTE.E6, vol: 0.2, decay: 5 });
    return b;
  },
  tick: () => {
    const b = buffer(0.06);
    tone(b, { dur: 0.04, freq: 1100, type: 'square', vol: 0.18, decay: 60 });
    return b;
  },
  handWin: () => {
    const b = buffer(0.9);
    [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f, i) => tone(b, { start: i * 0.09, dur: 0.5, freq: f, type: 'triangle', vol: 0.28, decay: 5 }));
    return b;
  },
  gameWin: () => {
    const b = buffer(2);
    [NOTE.G4, NOTE.C5, NOTE.E5].forEach((f, i) => tone(b, { start: i * 0.14, dur: 0.3, freq: f, type: 'triangle', vol: 0.3, decay: 6 }));
    [NOTE.G5, NOTE.C6].forEach((f, i) => tone(b, { start: 0.5 + i * 0.16, dur: 1.2, freq: f, type: 'triangle', vol: 0.3, decay: 2.2 }));
    tone(b, { start: 0.5, dur: 1.4, freq: NOTE.E6, vol: 0.12, decay: 2 });
    return b;
  },
  emoji: () => {
    const b = buffer(0.2);
    tone(b, { dur: 0.12, freq: 400, freqEnd: 950, vol: 0.28, decay: 14 });
    return b;
  },
  join: () => {
    const b = buffer(0.35);
    tone(b, { dur: 0.12, freq: NOTE.E5, vol: 0.25, type: 'triangle', decay: 12 });
    tone(b, { start: 0.1, dur: 0.2, freq: NOTE.A5, vol: 0.25, type: 'triangle', decay: 10 });
    return b;
  },
  leave: () => {
    const b = buffer(0.35);
    tone(b, { dur: 0.12, freq: NOTE.A5, vol: 0.22, type: 'triangle', decay: 12 });
    tone(b, { start: 0.1, dur: 0.2, freq: NOTE.E5, vol: 0.22, type: 'triangle', decay: 10 });
    return b;
  },
  click: () => {
    const b = buffer(0.08);
    tone(b, { dur: 0.05, freq: 700, freqEnd: 500, vol: 0.2, decay: 50 });
    return b;
  },
  sweep: () => {
    const b = buffer(0.9);
    noise(b, { dur: 0.8, vol: 0.4, lp: 0.05, lpEnd: 0.8, decay: 2.5, attack: 0.25 });
    return b;
  },
};

export const SOUND_NAMES = Object.keys(RECIPES);

function toWav(samples) {
  const data = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const write = (offset, text) => [...text].forEach((c, i) => data.setUint8(offset + i, c.charCodeAt(0)));
  write(0, 'RIFF');
  data.setUint32(4, 36 + samples.length * 2, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, RATE, true);
  data.setUint32(28, RATE * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  write(36, 'data');
  data.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    data.setInt16(44 + i * 2, s * 32767, true);
  }
  return data.buffer;
}

/** Renderiza um som e devolve uma URL de Blob WAV para o Howler tocar. */
export function renderSoundUrl(name) {
  const recipe = RECIPES[name];
  if (!recipe) throw new Error(`som desconhecido: ${name}`);
  return URL.createObjectURL(new Blob([toWav(recipe())], { type: 'audio/wav' }));
}
