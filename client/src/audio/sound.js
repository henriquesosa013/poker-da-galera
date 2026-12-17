// Reproducao dos sons pelo Howler.js, com variacao leve de tom e volumes configuraveis.
import { Howl, Howler } from 'howler';
import { renderSoundUrl } from './synth';
import { store } from '../state/store';

const howls = new Map();

function howlFor(name) {
  if (!howls.has(name)) {
    howls.set(name, new Howl({ src: [renderSoundUrl(name)], format: ['wav'], preload: true }));
  }
  return howls.get(name);
}

function applyMaster() {
  const { settings } = store.get();
  Howler.volume(settings.master);
  Howler.mute(settings.muted);
}
applyMaster();
store.subscribe(applyMaster);

/**
 * Toca um som. `pitch` e a variacao aleatoria de tom (0.06 = 6%) para nao ficar repetitivo;
 * `rate` fixa o tom base (por exemplo, cartas distribuidas ficam mais agudas ao longo da volta).
 */
export function play(name, { pitch = 0.06, volume = 1, rate = 1 } = {}) {
  try {
    const { settings } = store.get();
    if (settings.muted || settings.master <= 0) return;
    const howl = howlFor(name);
    const id = howl.play();
    howl.volume(Math.min(1, settings.effects * volume), id);
    howl.rate(rate * (1 + (Math.random() * 2 - 1) * pitch), id);
  } catch {
    /* sem audio disponivel: o jogo continua em silencio */
  }
}

/** Sons que acompanham a acao de um jogador. */
export function playAction(action, pot = 0) {
  if (action === 'check') play('check');
  else if (action === 'call') {
    play('call');
    play('chipBet');
  } else if (action === 'bet' || action === 'raise') {
    play('raise');
    play('chipBet');
  } else if (action === 'allin') {
    play('allin');
    play('chipBet');
  } else if (action === 'fold') play('fold');
  if (pot > 0 && action !== 'check' && action !== 'fold') play('chipPot', { volume: Math.min(1, 0.5 + pot / 4000) });
}
