'use strict';

const { io: connect } = require('socket.io-client');
const { createServer } = require('../index');
const { riggedDeck } = require('./helpers');

// Heads-up: Ana (dealer, assento 0) recebe As Ah; Bia recebe 7c 2d. Mesa: 9s 4h Jd 3c 8h.
const DECK = riggedDeck(['7c', 'As', '2d', 'Ah', '9s', '4h', 'Jd', '3c', '8h']);
const PACING = { handPauseMs: 60000, revealMs: 60000, botRevealMs: 10, preActionMs: 10, turnGraceMs: 10 };

let server;
let url;
const sockets = [];

function client() {
  const socket = connect(url, { transports: ['websocket'], forceNew: true });
  socket.lastState = null;
  socket.events = [];
  socket.on('room:state', (state) => {
    socket.lastState = state;
  });
  socket.on('game:event', (event) => socket.events.push(event));
  sockets.push(socket);
  return socket;
}

const call = (socket, name, payload = {}) =>
  new Promise((resolve) => {
    socket.emit(name, payload, resolve);
  });

async function until(check, label, timeoutMs = 3000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const value = check();
    if (value) return value;
    await new Promise((r) => setTimeout(r, 15));
  }
  throw new Error(`tempo esgotado esperando: ${label}`);
}

beforeAll(async () => {
  server = createServer({ managerOptions: { roomOptions: { pacing: PACING, deckFactory: () => DECK.slice() } } });
  const port = await server.listen(0);
  url = `http://localhost:${port}`;
});

afterEach(() => {
  while (sockets.length) sockets.pop().close();
});

afterAll(async () => {
  await server.close();
});

describe('integracao por socket (FR3.2, FR3.3, FR4.2, FR4.6, NFR1, NFR4)', () => {
  test('dois clientes jogam: cada um so ve as proprias cartas e acao invalida recebe erro', async () => {
    const ana = client();
    const bia = client();

    const created = await call(ana, 'room:create', { name: 'Ana', avatar: 0 });
    expect(created.ok).toBe(true);
    expect(created.code).toMatch(/^[A-Z2-9]{6}$/);

    const missing = await call(bia, 'room:join', { code: 'ZZZZZZ', name: 'Bia', avatar: 1 });
    expect(missing.ok).toBe(false);
    expect(missing.error.code).toBe('NO_SUCH_ROOM');

    const joined = await call(bia, 'room:join', { code: created.code.toLowerCase(), name: 'Bia', avatar: 1 });
    expect(joined.ok).toBe(true);

    // So o host inicia.
    const denied = await call(bia, 'room:start');
    expect(denied.ok).toBe(false);
    expect(denied.error.code).toBe('NOT_HOST');
    expect((await call(ana, 'room:start')).ok).toBe(true);

    const anaView = await until(() => ana.lastState && ana.lastState.table.me && ana.lastState, 'estado da Ana');
    const biaView = await until(() => bia.lastState && bia.lastState.table.me && bia.lastState, 'estado da Bia');
    expect(anaView.table.me.cards).toEqual(['As', 'Ah']);
    expect(biaView.table.me.cards).toEqual(['7c', '2d']);

    // Nada das cartas da Ana chega ao cliente da Bia, e vice-versa (estado e eventos).
    const biaText = JSON.stringify([biaView, bia.events]);
    expect(biaText.includes('"As"')).toBe(false);
    expect(biaText.includes('"Ah"')).toBe(false);
    const anaText = JSON.stringify([anaView, ana.events]);
    expect(anaText.includes('"7c"')).toBe(false);
    expect(anaText.includes('"2d"')).toBe(false);
    expect(bia.events.map((e) => e.type)).toEqual(expect.arrayContaining(['handStarted', 'cardsDealt', 'turnStarted']));

    // Acao fora da vez e recusada; a acao valida da vez passa e chega ao outro cliente rapido.
    const actorId = anaView.table.toActId;
    const [actor, waiter] = actorId === created.memberId ? [ana, bia] : [bia, ana];
    const wrong = await call(waiter, 'game:action', { type: 'check' });
    expect(wrong.ok).toBe(false);
    expect(wrong.error.code).toBe('NOT_YOUR_TURN');

    const sentAt = Date.now();
    const ok = await call(actor, 'game:action', { type: 'call' });
    expect(ok.ok).toBe(true);
    await until(() => waiter.lastState.table.toActId !== actorId, 'estado apos a acao');
    expect(Date.now() - sentAt).toBeLessThan(500); // NFR4
  });

  test('reconexao: quem cai volta pelo token ao mesmo lugar com as mesmas cartas', async () => {
    const ana = client();
    let bia = client();
    const created = await call(ana, 'room:create', { name: 'Ana', avatar: 0 });
    const joined = await call(bia, 'room:join', { code: created.code, name: 'Bia', avatar: 1 });
    await call(ana, 'room:start');
    const before = await until(() => bia.lastState && bia.lastState.table.me && bia.lastState, 'cartas da Bia');

    bia.close();
    await until(() => {
      const m = ana.lastState && ana.lastState.members.find((x) => x.id === joined.memberId);
      return m && m.connected === false;
    }, 'Bia desconectada');

    bia = client();
    const back = await call(bia, 'room:rejoin', { code: created.code, token: joined.token });
    expect(back.ok).toBe(true);
    expect(back.memberId).toBe(joined.memberId);
    const after = await until(() => bia.lastState && bia.lastState.table.me && bia.lastState, 'estado apos reconectar');
    expect(after.table.me.cards).toEqual(before.table.me.cards);
    expect(after.me.role).toBe('player');

    const bad = await call(client(), 'room:rejoin', { code: created.code, token: 'falso' });
    expect(bad.ok).toBe(false);
  });

  test('lapis: o outro jogador ve o traco na hora e quem entra depois recebe o desenho', async () => {
    const ana = client();
    const bia = client();
    const seen = [];
    const own = [];
    bia.on('table:draw', (d) => seen.push(d));
    ana.on('table:draw', (d) => own.push(d));
    const created = await call(ana, 'room:create', { name: 'Ana', avatar: 0 });
    await call(bia, 'room:join', { code: created.code, name: 'Bia', avatar: 1 });

    expect((await call(ana, 'table:draw', { stroke: 7, points: [499, 484, 520, 500] })).ok).toBe(true);
    await until(() => seen.length, 'traco da Ana');
    expect(seen[0]).toMatchObject({ by: created.memberId, stroke: 7, points: [499, 484, 520, 500] });
    expect(own).toEqual([]); // quem desenhou nao recebe o proprio traco de volta
    expect((await call(bia, 'table:draw', { stroke: 1, points: [5, 5] })).error.code).toBe('BAD_DRAWING');

    const fromBia = [];
    ana.on('table:draw', (d) => fromBia.push(d));
    expect((await call(bia, 'table:draw', { stroke: 3, points: [510, 492], erase: true })).ok).toBe(true);
    await until(() => fromBia.length, 'borracha da Bia');
    expect(fromBia[0]).toMatchObject({ stroke: 3, erase: true, points: [510, 492] });

    const caio = client();
    let drawing = null;
    caio.on('table:drawing', (d) => { drawing = d; });
    await call(caio, 'room:join', { code: created.code, name: 'Caio', avatar: 2 });
    await until(() => drawing, 'desenho guardado');
    expect(drawing.strokes).toEqual([
      { by: created.memberId, stroke: 7, points: [499, 484, 520, 500] },
      expect.objectContaining({ stroke: 3, erase: true, points: [510, 492] }),
    ]);
  });

  test('o servidor responde /health e mensagens malformadas nao derrubam nada', async () => {
    const res = await fetch(`${url}/health`);
    expect((await res.json()).ok).toBe(true);
    const odd = client();
    const reply = await call(odd, 'game:action', { type: 'raise', amount: 'muito' });
    expect(reply.ok).toBe(false);
    expect(reply.error.code).toBe('NOT_IN_ROOM');
  });
});
