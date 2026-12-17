import React, { useEffect, useRef } from 'react';
import { drawing } from '../state/drawing';
import { store } from '../state/store';
import { request } from '../net/socket';
import { DRAW_UNITS, isOnFelt, toTablePoint } from '../lib/felt';

const SEND_EVERY_MS = 60;
const MAX_BATCH = 60; // pontos por mensagem (o servidor aceita ate 80)
const ERASER_WIDTH = 5; // a borracha e 5 vezes mais grossa que o lapis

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
      const pencil = Math.max(2, (Math.min(w, h) / 550) * 4);
      ctx.strokeStyle = '#fff';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Na ordem em que foram feitos: a borracha apaga o que esta embaixo dela, como no Paint.
      for (const { points, erase } of drawing.strokes.values()) {
        ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
        ctx.lineWidth = erase ? pencil * ERASER_WIDTH : pencil;
        const at = (i) => [(points[i] / DRAW_UNITS) * w, (points[i + 1] / DRAW_UNITS) * h];
        ctx.beginPath();
        ctx.moveTo(...at(0));
        if (points.length === 2) ctx.lineTo(...at(0)); // um toque vira um ponto
        for (let i = 2; i < points.length; i += 2) ctx.lineTo(...at(i));
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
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
 * Botao esquerdo desenha; segurar o direito vira borracha e apaga so por onde passa, como no Paint.
 */
export function DrawPad({ myId }) {
  const ref = useRef(null);

  useEffect(() => {
    const pad = ref.current;
    let stroke = null; // { id, last, pending, erase }
    let timer = 0;

    const flush = () => {
      timer = 0;
      if (!stroke || !stroke.pending.length) return;
      const points = stroke.pending.splice(0, MAX_BATCH * 2);
      request('table:draw', { stroke: stroke.id, points, erase: stroke.erase }).catch((error) => store.toast(error.message, 'error'));
      if (stroke.pending.length) timer = setTimeout(flush, SEND_EVERY_MS);
    };
    const finish = () => {
      clearTimeout(timer);
      while (stroke && stroke.pending.length) flush();
      clearTimeout(timer);
      timer = 0;
      stroke = null;
    };
    let erasing = false;
    const addPoint = (event) => {
      const { x, y } = toTablePoint(event.clientX, event.clientY, pad.getBoundingClientRect());
      if (!isOnFelt(x, y)) {
        finish(); // saiu do feltro: o traco termina na borda
        return;
      }
      if (stroke && Math.hypot(x - stroke.last.x, y - stroke.last.y) < 3) return;
      if (!stroke) {
        nextStroke += 1;
        stroke = { id: nextStroke, pending: [], erase: erasing };
      }
      stroke.last = { x, y };
      stroke.pending.push(x, y);
      drawing.add({ by: myId, stroke: stroke.id, points: [x, y], erase: stroke.erase });
      if (!timer) timer = setTimeout(flush, SEND_EVERY_MS);
    };

    let down = false;
    const onDown = (event) => {
      if (event.button !== 0 && event.button !== 2) return;
      event.preventDefault();
      pad.setPointerCapture(event.pointerId);
      down = true;
      erasing = event.button === 2; // botao direito: borracha
      pad.classList.toggle('erasing', erasing);
      addPoint(event);
    };
    const onMove = (event) => {
      if (!down) return;
      const steps = event.getCoalescedEvents ? event.getCoalescedEvents() : [];
      (steps.length ? steps : [event]).forEach(addPoint);
    };
    const onUp = () => {
      down = false;
      finish();
      erasing = false;
      pad.classList.remove('erasing');
    };
    const noMenu = (event) => event.preventDefault(); // o botao direito e da borracha, nao do menu

    pad.addEventListener('pointerdown', onDown);
    pad.addEventListener('pointermove', onMove);
    pad.addEventListener('pointerup', onUp);
    pad.addEventListener('pointercancel', onUp);
    pad.addEventListener('contextmenu', noMenu);
    return () => {
      finish();
      pad.removeEventListener('pointerdown', onDown);
      pad.removeEventListener('pointermove', onMove);
      pad.removeEventListener('pointerup', onUp);
      pad.removeEventListener('pointercancel', onUp);
      pad.removeEventListener('contextmenu', noMenu);
    };
  }, [myId]);

  return <div ref={ref} className="draw-pad" data-testid="draw-pad" />;
}
