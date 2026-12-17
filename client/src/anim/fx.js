// Efeitos visuais em GSAP. Tudo e desenhado numa camada solta (#fx-layer) por cima do palco,
// criando e removendo elementos DOM direto: assim o React nao re-renderiza a cada quadro (60fps).
import gsap from 'gsap';

const CHIP_COLORS = ['#2f2926', '#4a0fd8', '#2f2926', '#e0001f', '#5fdcdf'];

const RING_SVG =
  '<svg viewBox="0 0 120 120" width="100%" height="100%" fill="none" stroke-linecap="round">' +
  '<circle cx="60" cy="60" r="50" stroke="#f9d534" stroke-width="4.500" stroke-dasharray="62 7 44 6 70 8"/>' +
  '<circle cx="60" cy="60" r="57" stroke="#fbe45c" stroke-width="2" stroke-dasharray="40 22 58 30"/></svg>';

const layer = () => document.getElementById('fx-layer');

function rectOf(selector) {
  const node = typeof selector === 'string' ? document.querySelector(selector) : selector;
  if (!node) return null;
  const r = node.getBoundingClientRect();
  if (!r.width && !r.height) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, left: r.left, top: r.top };
}

export const seatAnchor = (id) =>
  rectOf(`[data-seat-id="${id}"] .seat-avatar`) || rectOf(`[data-seat-id="${id}"]`) || rectOf('.table-oval');
export const mascotAnchor = () => rectOf('[data-anchor="mascot"]') || rectOf('.table-oval');
export const potAnchor = () => rectOf('[data-anchor="pot"]') || rectOf('.table-oval');
export const tableAnchor = () => rectOf('.table-oval');

const CARD_RATIO = 95 / 71; // altura / largura das cartas

const stageWidth = () => (rectOf('.stage') || { w: window.innerWidth }).w;

function make(className, parent = layer()) {
  const node = document.createElement('div');
  node.className = className;
  if (parent) parent.appendChild(node);
  return node;
}

/** Espera `seconds` (acompanha a velocidade global das animacoes). */
export function wait(seconds) {
  return new Promise((resolve) => gsap.delayedCall(seconds, resolve));
}

export function setSpeed(speed) {
  gsap.globalTimeline.timeScale(speed);
}

/** Curva de Bezier quadratica entre `a` e `b`, empurrada para fora do centro da mesa (um arco pela borda). */
function arcPoint(a, b, center, t, bulge = 0.45) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  let dx = mx - center.x;
  let dy = my - center.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const c = { x: mx + dx * dist * bulge, y: my + dy * dist * bulge };
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

/** Uma carta (verso) sai do mascote e gira em arco pela borda da mesa ate o jogador. */
export function flyCardBack({ from, to, delay = 0, duration = 0.75, spin = 540, onLand, scaleEnd = 0.7 }) {
  return new Promise((resolve) => {
    if (!layer() || !from || !to) {
      onLand && onLand();
      resolve();
      return;
    }
    const width = stageWidth() * 0.05;
    const node = make('fx-card');
    node.style.width = `${width}px`;
    node.style.height = `${width * CARD_RATIO}px`;
    const center = tableAnchor() || from;
    const state = { t: 0 };
    gsap.set(node, { x: from.x - width / 2, y: from.y - (width * CARD_RATIO) / 2, scale: 0.5, opacity: 0 });
    gsap.to(state, {
      t: 1,
      duration,
      delay,
      ease: 'power2.inOut',
      onStart: () => gsap.set(node, { opacity: 1 }),
      onUpdate: () => {
        const p = arcPoint(from, to, center, state.t);
        const grow = Math.sin(Math.PI * state.t);
        gsap.set(node, {
          x: p.x - width / 2,
          y: p.y - (width * CARD_RATIO) / 2,
          rotation: spin * state.t,
          scale: 0.5 + 0.5 * grow + (scaleEnd - 0.5) * state.t * (1 - grow),
        });
      },
      onComplete: () => {
        node.remove();
        onLand && onLand();
        resolve();
      },
    });
  });
}

/** Raios amarelos + anel dourado em volta de um ponto (acoes e vitoria). */
export function burst(at, { big = false, rings = big ? 3 : 1, rays = big ? 16 : 10 } = {}) {
  return new Promise((resolve) => {
    if (!layer() || !at) return resolve();
    const base = stageWidth() * (big ? 0.075 : 0.05);
    const tl = gsap.timeline({ onComplete: resolve });
    for (let r = 0; r < rings; r += 1) {
      const ring = make('fx-ring');
      ring.innerHTML = RING_SVG;
      gsap.set(ring, { x: at.x, y: at.y, width: base, height: base, xPercent: -50, yPercent: -50, scale: 0.3, opacity: 1 });
      tl.to(ring, { scale: big ? 2.6 : 2, opacity: 0, duration: 0.8, ease: 'power2.out', onComplete: () => ring.remove() }, r * 0.14);
    }
    for (let i = 0; i < rays; i += 1) {
      const ray = make(big || i % 3 === 0 ? 'fx-ray' : 'fx-spark');
      const angle = (i / rays) * Math.PI * 2 + Math.random() * 0.2;
      const dist = base * (big ? 1.9 : 1.4) * (0.8 + Math.random() * 0.4);
      gsap.set(ray, { x: at.x, y: at.y, xPercent: -50, yPercent: -50, rotation: (angle * 180) / Math.PI + 90, scale: 0.4, opacity: 1 });
      tl.to(ray, { x: at.x + Math.cos(angle) * dist, y: at.y + Math.sin(angle) * dist, scale: 1, opacity: 0, duration: 0.65, ease: 'power3.out', onComplete: () => ray.remove() }, 0);
    }
  });
}

/** Nuvem de fumaca laranja cartoon (fold). */
export function puff(at) {
  return new Promise((resolve) => {
    if (!layer() || !at) return resolve();
    const size = stageWidth() * 0.035;
    const tl = gsap.timeline({ onComplete: resolve });
    for (let i = 0; i < 9; i += 1) {
      const cloud = make('fx-puff');
      const angle = (i / 9) * Math.PI * 2;
      gsap.set(cloud, { x: at.x, y: at.y, width: size, height: size, xPercent: -50, yPercent: -50, scale: 0.2, opacity: 0.95 });
      tl.to(
        cloud,
        {
          x: at.x + Math.cos(angle) * size * 1.4,
          y: at.y + Math.sin(angle) * size * 1.1 - size * 0.8,
          scale: 1.5 + Math.random() * 0.7,
          opacity: 0,
          duration: 0.9,
          ease: 'power2.out',
          onComplete: () => cloud.remove(),
        },
        i * 0.025
      );
    }
  });
}

/** Fichas coloridas pulando de um ponto a outro, uma depois da outra. */
export function flyChips(from, to, { count = 5, delay = 0, duration = 0.7, height = 0.12, onEach } = {}) {
  return new Promise((resolve) => {
    if (!layer() || !from || !to) return resolve();
    const size = stageWidth() * 0.022;
    let done = 0;
    for (let i = 0; i < count; i += 1) {
      const chip = make('fx-chip');
      chip.style.width = `${size}px`;
      chip.style.height = `${size}px`;
      chip.style.setProperty('--chip', CHIP_COLORS[i % CHIP_COLORS.length]);
      const jitter = { x: (Math.random() - 0.5) * size * 1.2, y: (Math.random() - 0.5) * size };
      const state = { t: 0 };
      gsap.set(chip, { x: from.x, y: from.y, scale: 0.4, opacity: 0 });
      gsap.to(state, {
        t: 1,
        duration,
        delay: delay + i * 0.09,
        ease: 'power1.inOut',
        onStart: () => gsap.set(chip, { opacity: 1 }),
        onUpdate: () => {
          const arc = Math.sin(Math.PI * state.t) * stageWidth() * height;
          gsap.set(chip, {
            x: from.x + (to.x + jitter.x - from.x) * state.t - size / 2,
            y: from.y + (to.y + jitter.y - from.y) * state.t - arc - size / 2,
            rotation: state.t * 360,
            scale: 0.6 + 0.5 * Math.sin(Math.PI * state.t),
          });
        },
        onComplete: () => {
          chip.remove();
          onEach && onEach(i);
          done += 1;
          if (done === count) resolve();
        },
      });
    }
  });
}

/**
 * Fim da mao: as cartas da mesa explodem para cima, espalham-se girando pela tela (algumas crescem
 * vindo na direcao da camera) e sao sugadas de volta pelo mascote.
 */
export function explodeAndSuck(cards, mascot) {
  return new Promise((resolve) => {
    if (!layer() || !mascot || !cards.length) return resolve();
    const width = stageWidth() * 0.06;
    const tl = gsap.timeline({ onComplete: resolve });
    const nodes = cards.map((c, i) => {
      const node = make('fx-card face');
      node.innerHTML = c.html;
      node.style.width = `${c.w || width}px`;
      node.style.height = `${(c.w || width) * CARD_RATIO}px`;
      gsap.set(node, { x: c.x - (c.w || width) / 2, y: c.y - ((c.w || width) * CARD_RATIO) / 2, opacity: 1 });
      return { node, i, c };
    });
    nodes.forEach(({ node, i, c }) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3;
      const dist = stageWidth() * (0.18 + Math.random() * 0.25);
      const close = i % 2 === 0; // algumas crescem como se viessem na direcao da camera
      tl.to(
        node,
        {
          x: c.x + Math.cos(angle) * dist,
          y: c.y + Math.sin(angle) * dist * 0.8 - stageWidth() * 0.05,
          rotation: (Math.random() < 0.5 ? -1 : 1) * (240 + Math.random() * 300),
          scale: close ? 2.6 : 1.2,
          duration: 0.7,
          ease: 'back.out(1.6)',
        },
        i * 0.03
      );
      tl.to(
        node,
        {
          x: mascot.x - (c.w || width) / 2,
          y: mascot.y - ((c.w || width) * CARD_RATIO) / 2,
          rotation: '+=540',
          scale: 0,
          opacity: 0.2,
          duration: 0.65,
          ease: 'power3.in',
          onComplete: () => node.remove(),
        },
        0.9 + i * 0.06
      );
    });
  });
}

/** Emoji que sobe em cima do avatar, balanca e some. */
export function emojiRise(at, emoji) {
  if (!layer() || !at) return;
  const node = make('fx-emoji');
  node.textContent = emoji;
  const size = stageWidth() * 0.035;
  node.style.fontSize = `${size}px`;
  gsap.set(node, { x: at.x, y: at.y - size, xPercent: -50, yPercent: -50, scale: 0.3, opacity: 0 });
  const tl = gsap.timeline({ onComplete: () => node.remove() });
  tl.to(node, { opacity: 1, scale: 1.2, duration: 0.2, ease: 'back.out(3)' });
  tl.to(node, { y: at.y - size * 3.4, duration: 1.6, ease: 'power1.out' }, 0);
  tl.to(node, { x: `+=${size * 0.5}`, duration: 0.4, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0.1);
  tl.to(node, { opacity: 0, duration: 0.5 }, 1.3);
}

/** Chuva de confete (tela de vencedor). Devolve uma funcao que para tudo. */
export function confetti({ count = 90 } = {}) {
  const host = layer();
  if (!host) return () => {};
  const colors = ['#ff5470', '#ffd166', '#06d6a0', '#4cc9f0', '#b388ff', '#ff9f1c'];
  const nodes = [];
  const tweens = [];
  for (let i = 0; i < count; i += 1) {
    const piece = make('fx-confetti');
    piece.style.background = colors[i % colors.length];
    piece.style.width = `${6 + Math.random() * 8}px`;
    piece.style.height = `${8 + Math.random() * 10}px`;
    nodes.push(piece);
    const startX = Math.random() * window.innerWidth;
    gsap.set(piece, { x: startX, y: -30 - Math.random() * window.innerHeight * 0.6, rotation: Math.random() * 360 });
    tweens.push(
      gsap.to(piece, {
        y: window.innerHeight + 40,
        x: startX + (Math.random() - 0.5) * 200,
        rotation: `+=${360 + Math.random() * 540}`,
        duration: 3 + Math.random() * 3,
        delay: Math.random() * 2,
        ease: 'none',
        repeat: -1,
      })
    );
  }
  return () => {
    tweens.forEach((t) => t.kill());
    nodes.forEach((n) => n.remove());
  };
}

/** Limpa qualquer efeito pendente (troca de sala, reconexao). */
export function clearFx() {
  const host = layer();
  if (host) host.innerHTML = '';
}
