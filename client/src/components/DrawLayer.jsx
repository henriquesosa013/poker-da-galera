import React, { useEffect, useRef } from 'react';
import { drawing } from '../state/drawing';
import { store } from '../state/store';
import { request } from '../net/socket';
import { DRAW_UNITS, eraseHits, isOnFelt, toTablePoint } from '../lib/felt';

const SEND_EVERY_MS = 60;
const MAX_BATCH = 60; // pontos por mensagem (o servidor aceita ate 80)

// Continua unico entre recarregamentos da pagina, para nao emendar num traco antigo.
let nextStroke = Math.floor(Date.now() / 100) % 1e8;

/** Desenha todos os tracos (lapis branco) num canvas por cima do feltro, embaixo das cartas. */
export function DrawCanvas() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    let frame = 0;
    const paint = () => {
      frame = 0;
      const { width, height } = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(width * dpr);
      const h = Math.round(height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = '#fff';
      ctx.fillStyle = '#fff';
      ctx.lineWidth = Math.max(2, (Math.min(w, h) / 550) * 4);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const { points } of drawing.strokes.values()) {
        const at = (i) => [(points[i] / DRAW_UNITS) * w, (points[i + 1] / DRAW_UNITS) * h];
        ctx.beginPath();
        ctx.moveTo(...at(0));
        if (points.length === 2) ctx.lineTo(...at(0)); // um toque vira um ponto
        for (let i = 2; i < points.length; i += 2) ctx.lineTo(...at(i));
        ctx.stroke();
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const unsubscribe = drawing.subscribe(schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(canvas);
    schedule();
    return () => {
      unsubscribe();
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={ref} className="draw-canvas" aria-hidden="true" data-testid="draw-canvas" />;
}

/**
 * Area que recebe o lapis. So existe com o lapis ligado, entao nao atrapalha os cliques do jogo.
 * Botao esquerdo desenha; segurar o direito vira borracha e apaga os tracos que tocar, de qualquer jogador.
 */
export function DrawPad({ myId }) {
  const ref = useRef(null);

  useEffect(() => {
    const pad = ref.current;
    let stroke = null; // { id, last, pending }
    let timer = 0;

    const flush = () => {
      timer = 0;
      if (!stroke || !stroke.pending.length) return;
      const points = stroke.pending.splice(0, MAX_BATCH * 2);
      request('table:draw', { stroke: stroke.id, points }).catch((error) => store.toast(error.message, 'error'));
      if (stroke.pending.length) timer = setTimeout(flush, SEND_EVERY_MS);
    };
    const finish = () => {
      clearTimeout(timer);
      while (stroke && stroke.pending.length) flush();
      clearTimeout(timer);
      timer = 0;
      stroke = null;
    };
    const addPoint = (event) => {
      const { x, y } = toTablePoint(event.clientX, event.clientY, pad.getBoundingClientRect());
      if (!isOnFelt(x, y)) {
        finish(); // saiu do feltro: o traco termina na borda
        return;
      }
      if (stroke && Math.hypot(x - stroke.last.x, y - stroke.last.y) < 3) return;
      if (!stroke) {
        nextStroke += 1;
        stroke = { id: nextStroke, pending: [] };
      }
      stroke.last = { x, y };
      stroke.pending.push(x, y);
      drawing.add({ by: myId, stroke: stroke.id, points: [x, y] });
      if (!timer) timer = setTimeout(flush, SEND_EVERY_MS);
    };

    // Borracha: apaga na hora aqui e manda os pontos para o servidor apagar para todos.
    let erasing = null; // { pending: [], last }
    let eraseTimer = 0;
    const sendErase = () => {
      eraseTimer = 0;
      if (!erasing || !erasing.pending.length) return;
      const points = erasing.pending.splice(0, MAX_BATCH * 2);
      request('table:erase', { points }).catch((error) => store.toast(error.message, 'error'));
      if (erasing.pending.length) eraseTimer = setTimeout(sendErase, SEND_EVERY_MS);
    };
    const erasePoint = (event) => {
      const { x, y } = toTablePoint(event.clientX, event.clientY, pad.getBoundingClientRect());
      if (x < 0 || y < 0 || x > DRAW_UNITS || y > DRAW_UNITS) return;
      if (erasing.last && Math.hypot(x - erasing.last.x, y - erasing.last.y) < 6) return;
      erasing.last = { x, y };
      erasing.pending.push(x, y);
      drawing.remove(eraseHits(drawing.strokes, [x, y]));
      if (!eraseTimer) eraseTimer = setTimeout(sendErase, SEND_EVERY_MS);
    };
    const stopErasing = () => {
      clearTimeout(eraseTimer);
      while (erasing && erasing.pending.length) sendErase();
      clearTimeout(eraseTimer);
      eraseTimer = 0;
      erasing = null;
      pad.classList.remove('erasing');
    };

    let down = false;
    const onDown = (event) => {
      if (event.button !== 0 && event.button !== 2) return;
      event.preventDefault();
      pad.setPointerCapture(event.pointerId);
      down = true;
      if (event.button === 2) {
        erasing = { pending: [], last: null };
        pad.classList.add('erasing');
        erasePoint(event);
      } else {
        addPoint(event);
      }
    };
    const onMove = (event) => {
      if (!down) return;
      const steps = event.getCoalescedEvents ? event.getCoalescedEvents() : [];
      (steps.length ? steps : [event]).forEach(erasing ? erasePoint : addPoint);
    };
    const onUp = () => {
      down = false;
      finish();
      stopErasing();
    };
    const noMenu = (event) => event.preventDefault(); // o botao direito e da borracha, nao do menu

    pad.addEventListener('pointerdown', onDown);
    pad.addEventListener('pointermove', onMove);
    pad.addEventListener('pointerup', onUp);
    pad.addEventListener('pointercancel', onUp);
    pad.addEventListener('contextmenu', noMenu);
    return () => {
      finish();
      stopErasing();
      pad.removeEventListener('contextmenu', noMenu);
      pad.removeEventListener('pointerdown', onDown);
      pad.removeEventListener('pointermove', onMove);
      pad.removeEventListener('pointerup', onUp);
      pad.removeEventListener('pointercancel', onUp);
    };
  }, [myId]);

  return <div ref={ref} className="draw-pad" data-testid="draw-pad" />;
}
