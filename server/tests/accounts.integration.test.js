'use strict';

const { io: connect } = require('socket.io-client');
const { createServer } = require('../index');
const { MemoryStore } = require('../db/memoryStore');

const PACING = { handPauseMs: 60000, revealMs: 60000 };
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]);
const open = { servers: [], sockets: [] };

async function boot(store) {
  const server = createServer({ store, managerOptions: { roomOptions: { pacing: PACING } } });
  const url = `http://localhost:${await server.listen(0)}`;
  open.servers.push(server);
  return { server, url };
}

async function api(url, method, path, { body, cookie } = {}) {
  const raw = Buffer.isBuffer(body);
  const res = await fetch(`${url}/api${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': raw ? 'image/png' : 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: raw ? body : body && JSON.stringify(body),
  });
  return res;
}

async function signUp(url, username) {
  const res = await api(url, 'POST', '/register', { body: { username, password: 'senha-boa-123', avatar: 1 } });
  expect(res.status).toBe(200);
  return { setCookie: res.headers.get('set-cookie'), cookie: res.headers.get('set-cookie').split(';')[0], user: (await res.json()).user };
}

function client(url, cookie) {
  const socket = connect(url, { transports: ['websocket'], forceNew: true, extraHeaders: cookie ? { Cookie: cookie } : {} });
  socket.on('room:state', (state) => {
    socket.state = state;
  });
  socket.call = (name, payload = {}) => new Promise((resolve) => socket.emit(name, payload, resolve));
  open.sockets.push(socket);
  return socket;
}

async function until(check, label) {
  const start = Date.now();
  while (Date.now() - start < 3000) {
    const value = check();
    if (value) return value;
    await new Promise((r) => setTimeout(r, 15));
  }
  throw new Error(`tempo esgotado esperando: ${label}`);
}

afterEach(async () => {
  while (open.sockets.length) open.sockets.pop().close();
  while (open.servers.length) await open.servers.pop().close();
});

describe('contas pela rede (FR12, FR16.2, NFR10)', () => {
  test('o cookie e httpOnly, a foto aparece para quem esta na sala e sair encerra a sessao', async () => {
    const { url } = await boot(new MemoryStore());
    const ana = await signUp(url, 'Ana');
    expect(await (await fetch(`${url}/health`)).json()).toMatchObject({ ok: true, db: 'up' });
    expect(ana.setCookie).toMatch(/HttpOnly/i);
    expect(ana.setCookie).toMatch(/SameSite=Lax/i);

    expect((await api(url, 'PUT', '/me/photo', { body: PNG })).status).toBe(401);
    const { user } = await (await api(url, 'PUT', '/me/photo', { body: PNG, cookie: ana.cookie })).json();
    const photo = await fetch(`${url}${user.photo}`);
    expect(photo.headers.get('content-type')).toBe('image/png');
    expect(photo.headers.get('x-content-type-options')).toBe('nosniff');
    expect((await api(url, 'PUT', '/me/photo', { body: Buffer.alloc(2 * 1024 * 1024), cookie: ana.cookie })).status).toBe(413);

    const socket = client(url, ana.cookie);
    const created = await socket.call('room:create', { name: 'Nome Falso', avatar: 9 });
    const guest = client(url);
    await guest.call('room:join', { code: created.code, name: 'Visita', avatar: 0 });
    const seen = await until(() => guest.state, 'estado do convidado');
    // Vale o nome da conta, nao o que o cliente mandou; e nada secreto vai junto.
    expect(seen.members.find((m) => m.id === created.memberId)).toMatchObject({ name: 'Ana', photo: user.photo });
    expect(JSON.stringify(seen)).not.toMatch(/passwordHash|scrypt/);

    await api(url, 'POST', '/logout', { cookie: ana.cookie });
    expect((await (await api(url, 'GET', '/me', { cookie: ana.cookie })).json()).user).toBeNull();
  });

  test('pedidos invalidos recebem erro claro, sem derrubar o servidor', async () => {
    const { url } = await boot(new MemoryStore());
    const bad = await fetch(`${url}/api/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{quebrado' });
    expect(bad.status).toBe(400);
    expect((await api(url, 'POST', '/login', { body: { username: { $gt: '' }, password: { $gt: '' } } })).status).toBe(401);
    expect((await api(url, 'GET', '/nada')).status).toBe(404);
    expect((await api(url, 'GET', '/photos/nao-existe')).status).toBe(404);
  });
});

describe('Ranqueada pela rede (FR13, FR14.7, FR18)', () => {
  test('duas contas jogam, o servidor reinicia e a sala volta com as reservas', async () => {
    const store = new MemoryStore();
    const first = await boot(store);
    const ana = await signUp(first.url, 'Ana');
    const bia = await signUp(first.url, 'Bia');
    const a = client(first.url, ana.cookie);
    const b = client(first.url, bia.cookie);
    const { code } = await a.call('room:create');
    await b.call('room:join', { code });
    expect((await b.call('room:mode', { mode: 'RANKED' })).error.code).toBe('NOT_HOST');
    expect((await a.call('room:mode', { mode: 'RANKED' })).ok).toBe(true);
    expect((await a.call('room:addBot', { difficulty: 'easy' })).error.code).toBe('NO_BOTS');
    expect((await a.call('room:start')).ok).toBe(true);
    await until(() => b.state && b.state.table.me && b.state.me.reserve === -1000, 'entrada da Bia');

    const actor = a.state.table.toActId === a.state.me.id ? a : b;
    await actor.call('game:action', { type: 'fold' });
    await (actor === a ? b : a).call('game:show', { show: false });
    await until(() => store.rooms.get(code).players.length === 2, 'reserva gravada');
    const loser = actor === a ? 'Ana' : 'Bia';

    a.close();
    b.close();
    await open.servers.pop().close();
    const second = await boot(store);

    const rooms = (await (await api(second.url, 'GET', '/my-rooms', { cookie: bia.cookie })).json()).rooms;
    expect(rooms).toEqual([{ code, isOwner: false, reserve: loser === 'Bia' ? -10 : 10, expiresAt: expect.any(Number), online: 0 }]);
    const back = client(second.url, bia.cookie);
    expect((await back.call('room:join', { code })).ok).toBe(true);
    const view = await until(() => back.state, 'sala reaberta');
    expect(view.room).toMatchObject({ code, mode: 'RANKED', modeLocked: true, status: 'lobby' });
    expect(view.ranking.map((r) => [r.name, r.reserve, r.isMe]).sort()).toEqual([
      ['Ana', loser === 'Ana' ? -10 : 10, false],
      ['Bia', loser === 'Bia' ? -10 : 10, true],
    ]);
  });

  test('sem banco, o Casual funciona e as contas avisam que estao fora do ar (NFR12)', async () => {
    const { url } = await boot(null);
    expect(await (await api(url, 'GET', '/me')).json()).toEqual({ enabled: false, user: null });
    expect(await (await fetch(`${url}/health`)).json()).toMatchObject({ ok: true, db: 'off', online: 0 });
    expect((await api(url, 'POST', '/login', { body: { username: 'Ana', password: 'senha-boa-123' } })).status).toBe(503);
    const a = client(url);
    expect((await a.call('room:create', { name: 'Ana', avatar: 0 })).ok).toBe(true);
    expect((await a.call('room:mode', { mode: 'RANKED' })).error.code).toBe('NEED_ACCOUNT');
    expect((await a.call('room:addBot', { difficulty: 'easy' })).ok).toBe(true);
    expect((await a.call('room:start')).ok).toBe(true);
  });
});
