'use strict';

const { RoomManager, ROOM_LIFE_MS, IDLE_ROOM_MS } = require('../rooms/RoomManager');
const { MemoryStore } = require('../db/memoryStore');
const { riggedDeck } = require('./helpers');

const PACING = { handPauseMs: 1e8, revealMs: 1e8, rebuyWaitMs: 1e8, lobbyReturnMs: 1e8, preActionMs: 1e8 };
// O dealer (assento 0) recebe AA e o outro recebe 7-2.
const DUEL = riggedDeck(['7c', 'As', '2d', 'Ah', '9s', '4h', 'Jd', '3c', '8h']);

const managers = [];
afterEach(async () => {
  while (managers.length) await managers.pop().closeAll();
});

async function setup({ deckFactory = null } = {}) {
  const clock = { t: Date.now() };
  const store = new MemoryStore();
  const newManager = () => {
    const m = new RoomManager({ store, now: () => clock.t, saveRetryMs: 5, roomOptions: { pacing: PACING, deckFactory } });
    managers.push(m);
    return m;
  };
  const manager = newManager();
  const users = {};
  for (const name of ['Ana', 'Bia', 'Caio']) {
    const u = await store.createUser({ username: name, usernameKey: name.toLowerCase(), passwordHash: 'x', avatar: 0 });
    users[name] = { id: u.id, username: u.username, avatar: 0, photo: null };
  }
  return { clock, store, manager, newManager, users };
}

async function rankedRoom(options) {
  const ctx = await setup(options);
  const { room, member: ana } = ctx.manager.create({ user: ctx.users.Ana });
  const { member: bia } = ctx.manager.join(room.code, { user: ctx.users.Bia });
  await ctx.manager.setMode(room, ana.id, 'RANKED');
  return { ...ctx, room, ana, bia };
}

const total = (room) => {
  const { players } = room.record();
  return players.reduce((sum, p) => sum + p.reserve + p.onTable, 0);
};
const reserve = (room, member) => room.ledger.reserveOf(member.user.id);
const flush = (room) => room.saver.flush();

describe('modo da partida (FR13)', () => {
  test('so o host com conta escolhe Ranqueada; bots saem e convidados passam a assistir', async () => {
    const { manager, users } = await setup();
    const { room, member: ana } = manager.create({ user: users.Ana });
    const guest = room.join({ name: 'Visita', avatar: 2 });
    room.addBot(ana.id);
    expect(room.viewFor(ana.id).room.mode).toBe('CASUAL');
    expect(room.viewFor(ana.id).ranking).toBeNull();
    await expect(manager.setMode(room, guest.id, 'RANKED')).rejects.toMatchObject({ code: 'NOT_HOST' });
    await manager.setMode(room, ana.id, 'RANKED');
    expect(room.game.players.map((p) => p.id)).toEqual([ana.id]);
    expect(guest.role).toBe('spectator');
    expect(() => room.sitDown(guest.id)).toThrow(/quem tem conta/);
    expect(() => room.addBot(ana.id)).toThrow(/bots/);
    expect(room.join({ name: 'Outra', avatar: 1 }).role).toBe('spectator');
  });

  test('host convidado nao consegue escolher Ranqueada', async () => {
    const { manager } = await setup();
    const { room, member } = manager.create({ name: 'Visita', avatar: 0 });
    await expect(manager.setMode(room, member.id, 'RANKED')).rejects.toMatchObject({ code: 'NEED_ACCOUNT' });
    expect(room.mode).toBe('CASUAL');
  });

  test('1000 fichas e recomeco sao fixos; a sala que ja teve Ranqueada nao volta a Casual', async () => {
    const { manager, store, room, ana } = await rankedRoom();
    room.updateSettings(ana.id, { startingChips: 5000, allowRebuy: false, bigBlind: 40 });
    expect(room.settings).toMatchObject({ startingChips: 1000, allowRebuy: true, bigBlind: 40 });
    await manager.setMode(room, ana.id, 'CASUAL'); // ainda nao comecou: pode
    expect(store.rooms.size).toBe(0);
    await manager.setMode(room, ana.id, 'RANKED');
    await manager.start(room, ana.id);
    await expect(manager.setMode(room, ana.id, 'CASUAL')).rejects.toMatchObject({ code: 'GAME_STARTED' });
    room.leave(room.members.get(ana.id).id);
    expect(room.started).toBe(true);
  });

  test('START GAME repetido com a partida andando e recusado sem gravar a mao pela metade (NFR11)', async () => {
    const { manager, store, room, ana } = await rankedRoom();
    await manager.start(room, ana.id);
    await flush(room);
    const saved = JSON.stringify(store.rooms.get(room.code));
    await expect(manager.start(room, ana.id)).rejects.toMatchObject({ code: 'ALREADY_STARTED' });
    await flush(room);
    expect(JSON.stringify(store.rooms.get(room.code))).toBe(saved);
    const { players } = store.rooms.get(room.code);
    expect(players.reduce((s, p) => s + p.reserve + p.onTable, 0)).toBe(0);
  });

  test('a mesma conta em outro aparelho retoma o mesmo lugar (FR13.6)', async () => {
    const { manager, room, bia, users } = await rankedRoom();
    const again = manager.join(room.code, { user: users.Bia });
    expect(again.member.id).toBe(bia.id);
    expect(room.game.players).toHaveLength(2);
  });

  test('a partida Casual nao mexe na reserva', async () => {
    const { manager, store, users } = await setup();
    const { room, member } = manager.create({ user: users.Ana });
    room.join({ user: users.Bia });
    await manager.start(room, member.id);
    expect(room.ledger).toBeNull();
    expect(store.rooms.size).toBe(0);
  });
});

describe('reserva durante a partida (FR14)', () => {
  test('a entrada tira 1000 e sair no meio da mao deixa no pote so o que ja foi apostado', async () => {
    const { manager, room, ana, bia, users } = await rankedRoom();
    const { member: caio } = manager.join(room.code, { user: users.Caio });
    await manager.start(room, ana.id);
    expect([ana, bia, caio].map((m) => reserve(room, m))).toEqual([-1000, -1000, -1000]);
    room.leave(caio.id); // Caio e o big blind: 20 ficam no pote
    expect(reserve(room, caio)).toBe(-1000); // a mao ainda corre
    room.playerAction(room.game.toActId, { type: 'fold' });
    room.showOrMuck(room.game.pendingReveal[0], false);
    expect(reserve(room, caio)).toBe(-20);
    expect(total(room)).toBe(0);
  });

  test('quem sai na sua vez nao trava a mesa', async () => {
    const { manager, room, ana, users } = await rankedRoom();
    manager.join(room.code, { user: users.Caio });
    await manager.start(room, ana.id);
    const leaver = room.game.toActId;
    const events = [];
    room.on('events', (list) => events.push(...list.map((e) => e.type)));
    room.leave(leaver);
    expect(room.game.toActId).not.toBe(leaver);
    expect(events).toEqual(expect.arrayContaining(['playerFolded', 'turnStarted']));
  });

  test('quem perde tudo recomeca com mais 1000 da reserva, uma vez por clique valido', async () => {
    const { manager, room, ana, bia } = await rankedRoom({ deckFactory: () => DUEL.slice() });
    await manager.start(room, ana.id);
    room.playerAction(room.game.toActId, { type: 'allin' });
    room.playerAction(room.game.toActId, { type: 'call' });
    expect(room.game.phase).toBe('handOver');
    room.rebuy(bia.id);
    expect(() => room.rebuy(bia.id)).toThrow();
    expect(reserve(room, bia)).toBe(-2000);
    expect(room.game.getPlayer(bia.id).chips).toBe(1000);
    room.leave(ana.id);
    expect(reserve(room, ana)).toBe(1000); // saiu com 2000
    expect(total(room)).toBe(0);
  });

  test('pedir para recomecar durante a mao dos outros vale na mao seguinte, uma vez so', async () => {
    const { manager, room, ana, bia, users } = await rankedRoom({ deckFactory: () => DUEL.slice() });
    const { member: caio } = manager.join(room.code, { user: users.Caio });
    await manager.start(room, ana.id);
    // Todos apostam tudo menos quem desistir primeiro: sobra alguem sem fichas e dois jogando.
    room.playerAction(room.game.toActId, { type: 'fold' });
    room.playerAction(room.game.toActId, { type: 'allin' });
    room.playerAction(room.game.toActId, { type: 'call' });
    const busted = [ana, bia, caio].find((m) => room.game.getPlayer(m.id).chips === 0);
    room._nextHand();
    room.rebuy(busted.id);
    room.rebuy(busted.id);
    expect(reserve(room, busted)).toBe(-1000); // ainda nao cobrou
    expect(room.viewFor(busted.id).me.rebuyQueued).toBe(true);
    room.playerAction(room.game.toActId, { type: 'fold' });
    room.showOrMuck(room.game.pendingReveal[0], false);
    room._nextHand();
    expect(reserve(room, busted)).toBe(-2000);
    expect(room.game.getPlayer(busted.id).inHand).toBe(true);
    expect(room.viewFor(busted.id).me.rebuyQueued).toBe(false);
  });

  test('com so um jogador com fichas, o recomeco ja abre a mao seguinte', async () => {
    const { manager, room, ana, bia } = await rankedRoom({ deckFactory: () => DUEL.slice() });
    await manager.start(room, ana.id);
    room.playerAction(room.game.toActId, { type: 'allin' });
    room.playerAction(room.game.toActId, { type: 'call' });
    room._nextHand();
    expect(room.status).toBe('playing');
    room.rebuy(bia.id);
    expect(room.game.handNumber).toBe(2);
    expect(total(room)).toBe(-30); // os blinds da mao nova estao no pote
  });

  test('no fim da partida as fichas voltam sozinhas e a proxima cobra de novo', async () => {
    const { manager, room, ana, bia } = await rankedRoom({ deckFactory: () => DUEL.slice() });
    await manager.start(room, ana.id);
    room.playerAction(room.game.toActId, { type: 'allin' });
    room.playerAction(room.game.toActId, { type: 'call' });
    room._nextHand();
    room._nextHand({ final: true }); // acabou o tempo de recomecar
    expect(room.status).toBe('gameOver');
    expect([reserve(room, ana), reserve(room, bia)]).toEqual([1000, -1000]);
    room.backToLobby(ana.id);
    await manager.start(room, ana.id);
    expect([reserve(room, ana), reserve(room, bia)]).toEqual([0, -2000]);
  });

  test('todos saem depois do showdown: o resultado da mao vale', async () => {
    const { manager, newManager, room, ana, bia, users } = await rankedRoom();
    await manager.start(room, ana.id);
    const loser = room.game.toActId; // small blind desiste e perde 10
    room.playerAction(loser, { type: 'fold' });
    expect(room.game.phase).toBe('showdown'); // o vencedor ainda escolhe se mostra
    room.leave(ana.id);
    room.leave(bia.id);
    manager.collectIfEmpty(room);
    const reopened = await newManager().open(room.code);
    const expected = { [loser]: -10, [loser === ana.id ? bia.id : ana.id]: 10 };
    expect(reopened.ledger.reserveOf(users.Ana.id)).toBe(expected[ana.id]);
    expect(reopened.ledger.reserveOf(users.Bia.id)).toBe(expected[bia.id]);
  });

  test('a soma de reservas e fichas e sempre 0 em uma sequencia longa e aleatoria (NFR11)', async () => {
    const { manager, room, ana, users } = await rankedRoom();
    let seed = 12345;
    const rnd = (n) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return Math.floor((seed / 2147483648) * n);
    };
    const ids = () => [...room.members.values()].map((m) => m.id);
    let hands = 0;
    let checks = 0;
    room.on('ledger', () => {
      checks += 1;
      expect(total(room)).toBe(0);
    });
    for (let i = 0; i < 4000; i += 1) {
      const { game } = room;
      const attempt = (fn) => {
        try {
          fn();
        } catch (error) {
          if (!error.code) throw error; // so recusas do jogo sao esperadas aqui
        }
      };
      const roll = rnd(100);
      if (roll < 3) attempt(() => room.leave(ids()[rnd(ids().length)]));
      else if (roll < 8) attempt(() => manager.join(room.code, { user: Object.values(users)[rnd(3)] }));
      else if (roll < 12) attempt(() => room.sitDown(ids()[rnd(ids().length)]));
      else if (roll < 14) attempt(() => room.spectate(ids()[rnd(ids().length)]));
      else if (roll < 20) attempt(() => room.rebuy(ids()[rnd(ids().length)]));
      else if (room.status === 'lobby') attempt(() => room.startGame(room.hostId));
      else if (room.status === 'gameOver') attempt(() => room.backToLobby(room.hostId));
      else if (game.toActId) attempt(() => room.playerAction(game.toActId, { type: ['call', 'check', 'fold', 'allin', 'call', 'check'][rnd(6)] }));
      else if (game.phase === 'showdown') attempt(() => room.showOrMuck(game.pendingReveal[0], rnd(2) === 1));
      else if (['handOver', 'waiting'].includes(game.phase)) {
        hands += 1;
        attempt(() => room._nextHand({ final: rnd(4) === 0 }));
      }
    }
    expect(hands).toBeGreaterThan(100);
    expect(checks).toBeGreaterThan(100);
    expect(room.ledger.ranking().some((r) => r.reserve < 0)).toBe(true);
    expect(ana.user.username).toBe('Ana');
  });
});

describe('sala guardada (FR18, FR14.7)', () => {
  test('reabre com o mesmo codigo e reservas; quem criou volta a ser o host', async () => {
    const { manager, newManager, room, ana, bia, users } = await rankedRoom();
    await manager.start(room, ana.id);
    room.playerAction(room.game.toActId, { type: 'fold' });
    room.showOrMuck(room.game.pendingReveal[0], false);
    await flush(room);
    const before = [reserve(room, ana) + room.game.getPlayer(ana.id).chips, reserve(room, bia) + room.game.getPlayer(bia.id).chips];
    room._nextHand(); // nova mao em andamento: se o servidor cair agora, vale o fim da anterior
    room.playerAction(room.game.toActId, { type: 'allin' });

    const other = newManager(); // outro servidor, como numa publicacao nova
    const [again, same] = await Promise.all([other.open(room.code.toLowerCase()), other.open(room.code)]);
    expect(same).toBe(again);
    expect(again.status).toBe('lobby');
    expect([again.ledger.reserveOf(users.Ana.id), again.ledger.reserveOf(users.Bia.id)]).toEqual(before);
    const guest = other.join(room.code, { name: 'Visita', avatar: 0 }).member;
    expect(again.hostId).toBeNull();
    const second = other.join(room.code, { user: users.Bia }).member;
    expect(again.hostId).toBe(second.id);
    const owner = other.join(room.code, { user: users.Ana }).member;
    expect(again.hostId).toBe(owner.id);
    expect(guest.role).toBe('spectator');
    await expect(other.setMode(again, owner.id, 'CASUAL')).rejects.toMatchObject({ code: 'RANKED_LOCKED' });
  });

  test('o servidor antigo nao grava por cima do novo e fecha a sala dele', async () => {
    const { manager, newManager, room, ana, store } = await rankedRoom();
    await manager.start(room, ana.id);
    const other = newManager();
    await other.open(room.code);
    const saved = JSON.stringify(store.rooms.get(room.code).players);
    jest.spyOn(console, 'error').mockImplementationOnce(() => {});
    room.playerAction(room.game.toActId, { type: 'fold' });
    room.showOrMuck(room.game.pendingReveal[0], false);
    await flush(room);
    expect(manager.get(room.code)).toBeNull();
    expect(JSON.stringify(store.rooms.get(room.code).players)).toBe(saved);
  });

  test('some depois de 15 dias sem ninguem entrar; cada entrada recomeca a contagem', async () => {
    const { clock, manager, newManager, room, ana, bia, users } = await rankedRoom();
    await flush(room);
    expect(await manager.roomsOf(users.Ana.id)).toEqual([{ code: room.code, isOwner: true, reserve: 0, expiresAt: clock.t + ROOM_LIFE_MS, online: 2 }]);
    room.leave(ana.id);
    room.leave(bia.id);
    manager.collectIfEmpty(room);
    clock.t += ROOM_LIFE_MS - 1000;
    const back = await newManager().open(room.code); // entrou no ultimo segundo: mais 15 dias
    await flush(back);
    clock.t += ROOM_LIFE_MS - 1000;
    const third = await newManager().open(room.code);
    expect(third).not.toBeNull();
    await flush(third);
    clock.t += ROOM_LIFE_MS + 1;
    expect(await newManager().open(room.code)).toBeNull();
  });

  test('a limpeza tira da memoria a sala abandonada, mesmo com a partida andando, e renova a que tem gente', async () => {
    const { clock, manager, room, ana, bia, store } = await rankedRoom();
    await manager.start(room, ana.id);
    clock.t += 2 * 60 * 60 * 1000;
    manager.sweep();
    await flush(room);
    expect(store.rooms.get(room.code).expiresAt).toBe(clock.t + ROOM_LIFE_MS);
    room.setConnected(ana.id, false);
    room.setConnected(bia.id, false);
    clock.t += IDLE_ROOM_MS + 1;
    room.lastActivity = clock.t; // os temporizadores continuam jogando sozinhos
    manager.sweep();
    expect(manager.get(room.code)).toBeNull();
    expect(store.rooms.has(room.code)).toBe(true);
  });

  test('banco fora do ar: nao comeca Ranqueada, e o que faltou gravar vai depois (NFR12)', async () => {
    const { manager, store, room, ana } = await rankedRoom();
    await flush(room);
    store.ready = false;
    await expect(manager.start(room, ana.id)).rejects.toMatchObject({ code: 'DB_DOWN' });
    expect(room.status).toBe('lobby');
    store.ready = true;
    await manager.start(room, ana.id);
    store.ready = false;
    room.playerAction(room.game.toActId, { type: 'fold' });
    room.showOrMuck(room.game.pendingReveal[0], false);
    expect(store.rooms.get(room.code).players).toEqual([]);
    await new Promise((r) => setTimeout(r, 20));
    store.ready = true;
    await new Promise((r) => setTimeout(r, 40)); // a nova tentativa acontece sozinha
    expect(store.rooms.get(room.code).players.reduce((s, p) => s + p.onTable, 0)).toBe(2000);
  });
});
