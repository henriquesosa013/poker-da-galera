'use strict';

const { RoomManager, CODE_ALPHABET } = require('../rooms/RoomManager');
const { RoomError } = require('../rooms/Room');
const { sequenceRng, riggedDeck } = require('./helpers');

const FAST = { handPauseMs: 50, revealMs: 50, botRevealMs: 10, rebuyWaitMs: 50, lobbyReturnMs: 50, preActionMs: 10, turnGraceMs: 10 };

function setup(extra = {}) {
  const manager = new RoomManager({ roomOptions: { pacing: FAST, rng: sequenceRng([5, 3, 9, 1, 7, 2, 8, 4, 6]), botRng: () => 0, ...extra } });
  const { room, member: host } = manager.create({ name: 'Ana', avatar: 0 });
  return { manager, room, host };
}

function fullTable() {
  const { manager, room, host } = setup();
  const people = [host];
  ['Bia', 'Caio', 'Duda'].forEach((name, i) => people.push(room.join({ name, avatar: i + 1 })));
  room.startGame(host.id);
  return { manager, room, host, people };
}

afterEach(() => {
  jest.useRealTimers();
});

describe('salas: codigos e entrada (FR4.1, FR4.2, FR4.3)', () => {
  test('o codigo tem 6 caracteres validos, a busca ignora maiusculas e codigo inexistente da erro', () => {
    const { manager, room } = setup();
    expect(room.code).toMatch(new RegExp(`^[${CODE_ALPHABET}]{6}$`));
    expect(manager.get(room.code.toLowerCase())).toBe(room);
    expect(() => manager.join('ZZZZZZ', { name: 'Eva', avatar: 0 })).toThrow(RoomError);
    expect(() => manager.join('ZZZZZZ', { name: 'Eva', avatar: 0 })).toThrow(/Sala nao encontrada/);
  });

  test('o criador e o host e jogador; nome e avatar sao validados', () => {
    const { room, host } = setup();
    expect(room.hostId).toBe(host.id);
    expect(room.viewFor(host.id).me).toMatchObject({ role: 'player', isHost: true });
    expect(() => room.join({ name: '   ', avatar: 0 })).toThrow(/nome/);
    expect(() => room.join({ name: 'Eva', avatar: 99 })).toThrow(/Avatar/);
  });

  test('a mesa tem no maximo 8 jogadores; o 9o entra como espectador e nao ha 9o assento', () => {
    const { room } = setup();
    for (let i = 0; i < 7; i += 1) room.join({ name: `J${i}`, avatar: i % 12 });
    const ninth = room.join({ name: 'Extra', avatar: 3 });
    expect(ninth.role).toBe('spectator');
    expect(room.members.size).toBe(9);
    expect(() => room.sitDown(ninth.id)).toThrow(/lugar livre/);
  });

  test('so e possivel iniciar com pelo menos 2 jogadores, e so o host inicia', () => {
    const { room, host } = setup();
    expect(() => room.startGame(host.id)).toThrow(/pelo menos 2/);
    const guest = room.join({ name: 'Bia', avatar: 1 });
    expect(() => room.startGame(guest.id)).toThrow(/host/);
    room.startGame(host.id);
    expect(room.status).toBe('playing');
  });

  test('se o host sai, o papel passa ao proximo humano; bots nao herdam o host', () => {
    const { room, host } = setup();
    room.addBot(host.id);
    const guest = room.join({ name: 'Bia', avatar: 1 });
    room.leave(host.id);
    expect(room.hostId).toBe(guest.id);
  });
});

describe('salas: privacidade das cartas (FR3.2, FR3.4, NFR1)', () => {
  test('cada jogador ve so as proprias cartas; ninguem ve as dos outros nem o espectador', () => {
    const { room, host, people } = fullTable();
    const spectator = room.join({ name: 'Plateia', avatar: 5 });
    expect(spectator.role).toBe('spectator');

    for (const person of people) {
      const view = room.viewFor(person.id);
      const own = room.game.getPlayer(person.id).hole;
      expect(view.table.me.cards).toEqual(own);
      for (const other of view.table.players) {
        if (other.id === person.id) expect(other.cards).toEqual(own);
        else expect(other.cards.every((c) => c === null)).toBe(true);
      }
      // Nenhuma carta alheia aparece em lugar nenhum da mensagem inteira.
      const text = JSON.stringify(view);
      for (const rival of people.filter((p) => p.id !== person.id)) {
        for (const card of room.game.getPlayer(rival.id).hole) {
          expect(text.includes(`"${card}"`)).toBe(false);
        }
      }
    }

    const spectatorText = JSON.stringify(room.viewFor(spectator.id));
    for (const person of people) {
      for (const card of room.game.getPlayer(person.id).hole) {
        expect(spectatorText.includes(`"${card}"`)).toBe(false);
      }
    }
    expect(room.viewFor(spectator.id).table.me).toBeNull();
    expect(host.id).toBeTruthy();
  });

  test('os eventos publicos do inicio da mao nao carregam nenhuma carta fechada', () => {
    const { manager, room, host } = setup();
    room.join({ name: 'Bia', avatar: 1 });
    const seen = [];
    room.on('events', (events) => seen.push(...events));
    room.startGame(host.id);
    const text = JSON.stringify(seen);
    for (const p of room.game.players) {
      for (const card of p.hole) expect(text.includes(`"${card}"`)).toBe(false);
    }
    expect(seen.map((e) => e.type)).toEqual(expect.arrayContaining(['gameStarted', 'handStarted', 'cardsDealt', 'turnStarted']));
    manager.closeAll();
  });
});

describe('salas: configuracoes, bots e reconexao (FR4.6, FR5.2, FR5.3, FR6.3)', () => {
  test('o host muda as configuracoes; nao-host e valores invalidos sao recusados', () => {
    const { room, host } = setup();
    const guest = room.join({ name: 'Bia', avatar: 1 });
    room.updateSettings(host.id, { startingChips: 500, bigBlind: 10, turnTime: 20, allowRebuy: true });
    expect(room.viewFor(host.id).room.settings).toMatchObject({ startingChips: 500, smallBlind: 5, bigBlind: 10, turnTime: 20, allowRebuy: true });
    expect(room.game.getPlayer(guest.id).chips).toBe(500);
    expect(() => room.updateSettings(guest.id, { turnTime: 10 })).toThrow(/host/);
    expect(() => room.updateSettings(host.id, { turnTime: 14 })).toThrow(/Tempo por jogada/);
    expect(() => room.updateSettings(host.id, { turnTime: 91 })).toThrow(/Tempo por jogada/);
    expect(() => room.updateSettings(host.id, { bigBlind: 4 })).toThrow(/Big blind/);
    expect(() => room.updateSettings(host.id, { startingChips: 20000 })).toThrow(/Fichas iniciais/);
    expect(() => room.updateSettings(host.id, { bigBlind: 500, startingChips: 1000 })).toThrow(/baixas demais/);
    room.startGame(host.id);
    expect(() => room.updateSettings(host.id, { turnTime: 30 })).toThrow(/antes de comecar/);
  });

  test('ADD BOT senta um bot com selo, nome e avatar proprios; o host remove o bot', () => {
    const { room, host } = setup();
    const bot = room.addBot(host.id, 'hard');
    const view = room.viewFor(host.id);
    const seat = view.table.players.find((p) => p.id === bot.id);
    expect(seat).toMatchObject({ isBot: true, difficulty: 'hard' });
    expect(bot.name).toBeTruthy();
    room.removeMember(host.id, bot.id);
    expect(room.viewFor(host.id).table.players.find((p) => p.id === bot.id)).toBeUndefined();
  });

  test('quem cai volta pelo token para o mesmo lugar, com as mesmas cartas', () => {
    const { room, people } = fullTable();
    const bia = people[1];
    const before = room.viewFor(bia.id).table.me.cards;
    room.setConnected(bia.id, false);
    expect(room.viewFor(people[0].id).members.find((m) => m.id === bia.id).connected).toBe(false);
    const again = room.rejoin(bia.token);
    expect(again.id).toBe(bia.id);
    const view = room.viewFor(again.id);
    expect(view.table.me.cards).toEqual(before);
    expect(view.table.players.find((p) => p.id === bia.id).seat).toBe(room.game.getPlayer(bia.id).seat);
    expect(() => room.rejoin('token-falso')).toThrow(/Sessao/);
  });

  test('espectador pode sentar (JOIN TABLE) e jogador pode virar espectador', () => {
    const { room, host } = setup();
    const guest = room.join({ name: 'Bia', avatar: 1 }, { spectate: true });
    expect(guest.role).toBe('spectator');
    room.sitDown(guest.id);
    expect(room.viewFor(guest.id).me.role).toBe('player');
    room.spectate(guest.id);
    expect(room.viewFor(guest.id).me.role).toBe('spectator');
    expect(room.viewFor(host.id).table.players.map((p) => p.id)).toEqual([host.id]);
  });
});

describe('salas: andamento com temporizadores (FR1.9, FR6.2, FR7.6)', () => {
  test('bots jogam sozinhos: a mao avanca e a proxima comeca', () => {
    jest.useFakeTimers();
    const { room, host } = setup();
    room.addBot(host.id, 'easy');
    room.addBot(host.id, 'medium');
    room.sitOut(host.id, true); // so os bots jogam
    room.addBot(host.id, 'hard');
    room.startGame(host.id);
    const first = room.game.handNumber;
    jest.advanceTimersByTime(60000);
    expect(room.game.handNumber).toBeGreaterThan(first);
    expect(room.game.players.reduce((s, p) => s + p.chips, 0)).toBeLessThanOrEqual(4000);
  });

  test('o tempo da vez de um humano acaba e a sala age por ele (check ou fold)', () => {
    jest.useFakeTimers();
    const { room, host } = setup();
    room.updateSettings(host.id, { turnTime: 15 });
    const guest = room.join({ name: 'Bia', avatar: 1 });
    room.startGame(host.id);
    const actor = room.game.toActId;
    expect([host.id, guest.id]).toContain(actor);
    jest.advanceTimersByTime(15030);
    // Heads-up: o dealer (small blind) devia 10 ao big blind, entao o timeout foi um fold e a mao acabou.
    expect(['showdown', 'handOver']).toContain(room.game.phase);
    expect(room.game.players.find((p) => p.id === actor).folded).toBe(true);
  });

  test('pre-acao CHECK/FOLD: da check quando da, senao desiste, sem esperar o tempo', () => {
    jest.useFakeTimers();
    const { room, host } = setup();
    const guest = room.join({ name: 'Bia', avatar: 1 });
    room.startGame(host.id);
    const waiting = room.game.toActId === host.id ? guest.id : host.id;
    room.setPreAction(waiting, 'checkfold');
    expect(room.viewFor(waiting).me.preAction).toBe('checkfold');
    expect(() => room.setPreAction(waiting, 'invalida')).toThrow(/Pre-acao/);
    const actor = room.game.toActId;
    room.playerAction(actor, { type: 'call' });
    jest.advanceTimersByTime(100);
    // O jogador da pre-acao podia dar check (e o big blind): a mao segue para o flop.
    expect(room.game.phase).not.toBe('preflop');
    expect(room.viewFor(waiting).me.preAction).toBeNull();
  });

  test('so 1 jogador com fichas: a partida acaba e a sala volta ao lobby da mesa', () => {
    jest.useFakeTimers();
    // Baralho fixo: o host (dealer, assento 0) recebe AA e a convidada recebe 7-2.
    const duel = riggedDeck(['7c', 'As', '2d', 'Ah', '9s', '4h', 'Jd', '3c', '8h']);
    const { room, host } = setup({ deckFactory: () => duel.slice() });
    const guest = room.join({ name: 'Bia', avatar: 1 });
    room.startGame(host.id);
    const first = room.game.toActId;
    room.playerAction(first, { type: 'allin' });
    room.playerAction(room.game.toActId, { type: 'call' });
    jest.advanceTimersByTime(20000);
    expect(['lobby', 'gameOver']).toContain(room.status);
    jest.advanceTimersByTime(20000);
    expect(room.status).toBe('lobby');
    expect(room.game.phase).toBe('waiting');
    expect(room.game.getPlayer(guest.id).chips).toBe(1000);
  });
});

describe('salas: showdown um de cada vez', () => {
  // B: Kh Qh, C: 7c 2d, A (host, dealer): As Ad. Mesa: 9s 4h Jd 3c 8h. A vence.
  const deck = riggedDeck(['Kh', '7c', 'As', 'Qh', '2d', 'Ad', '9s', '4h', 'Jd', '3c', '8h']);

  test('o bot perdedor esconde logo; o humano tem o tempo dele, e o vencedor aparece no fim', () => {
    jest.useFakeTimers();
    const { room, host } = setup({ deckFactory: () => deck.slice(), pacing: { ...FAST, handPauseMs: 60000, revealMs: 6000, botRevealMs: 900 } });
    const bia = room.join({ name: 'Bia', avatar: 1 });
    const bot = room.addBot(host.id, 'easy');
    room.startGame(host.id);
    const order = room.game.players.map((p) => p.id);
    expect(order).toEqual([host.id, bia.id, bot.id]);
    // Todos so pagam e passam ate o showdown.
    let guard = 0;
    while (room.game.phase !== 'showdown' && guard < 40) {
      const id = room.game.toActId;
      if (id === bot.id) jest.advanceTimersByTime(2100);
      else room.playerAction(id, { type: room.game.getLegalActions(id).canCheck ? 'check' : 'call' });
      guard += 1;
    }
    expect(room.game.phase).toBe('showdown'); // o bot (rng fixo) paga ate o fim
    expect(room.game.pendingReveal).toEqual([bia.id]);
    jest.advanceTimersByTime(5000);
    expect(room.game.pendingReveal).toEqual([bia.id]); // humano: ainda dentro dos 6 s
    room.showOrMuck(bia.id, true);
    expect(room.game.pendingReveal).toEqual([bot.id]);
    jest.advanceTimersByTime(950); // bot esconde em menos de 1 s
    expect(room.game.phase).toBe('handOver');
    expect(room.game.result.winners).toEqual([host.id]);
  });
});

describe('salas: lapis na mesa', () => {
  const CENTER = [499, 484, 510, 490];

  test('o traco vai para a sala e fica guardado para quem entra depois', () => {
    const { room, host } = setup();
    const sent = [];
    room.on('draw', (d) => sent.push(d));
    room.draw(host.id, 1, CENTER);
    room.draw(host.id, 1, [520, 500]);
    expect(sent).toHaveLength(2);
    expect(sent[0]).toMatchObject({ by: host.id, stroke: 1, points: CENTER });
    expect(room.drawing.snapshot().strokes).toEqual([{ by: host.id, stroke: 1, points: [...CENTER, 520, 500] }]);
  });

  test('recusa fora do feltro, formato invalido e quem so assiste', () => {
    const { room, host } = setup();
    const watcher = room.join({ name: 'Bia', avatar: 1 }, { spectate: true });
    expect(() => room.draw(host.id, 1, [10, 10])).toThrow(/na mesa/);
    expect(() => room.draw(host.id, 1, [499])).toThrow(/na mesa/);
    expect(() => room.draw(host.id, 1, ['499', 484])).toThrow(/na mesa/);
    expect(() => room.draw(host.id, 'x', CENTER)).toThrow(/na mesa/);
    expect(() => room.draw(watcher.id, 1, CENTER)).toThrow(/Sente/);
    expect(room.drawing.snapshot().strokes).toEqual([]);
  });

  test('ha um limite de pontos por jogador em cada mao', () => {
    const { room, host } = setup();
    const batch = Array.from({ length: 160 }, (_, i) => (i % 2 ? 484 : 499)); // 80 pontos
    for (let i = 0; i < 50; i += 1) room.draw(host.id, 1, batch);
    expect(() => room.draw(host.id, 2, CENTER)).toThrow(/acabou/);
  });

  test('borracha: e um traco que apaga, guardado na ordem para todos verem igual', () => {
    const { room, host } = setup();
    const bia = room.join({ name: 'Bia', avatar: 1 });
    const sent = [];
    room.on('draw', (d) => sent.push(d));
    room.draw(host.id, 1, CENTER);
    room.draw(bia.id, 2, [505, 480, 505, 500], true);
    room.draw(bia.id, 2, [506, 510], 'sim'); // so true liga a borracha; o traco ja e borracha e continua sendo
    expect(sent[1]).toMatchObject({ by: bia.id, stroke: 2, erase: true });
    expect(sent[2]).toMatchObject({ erase: true });
    expect(sent[0].erase).toBeUndefined();
    expect(room.drawing.snapshot().strokes).toEqual([
      { by: host.id, stroke: 1, points: CENTER },
      { by: bia.id, stroke: 2, erase: true, points: [505, 480, 505, 500, 506, 510] },
    ]);
    expect(() => room.draw(bia.id, 3, [10, 10], true)).toThrow(/na mesa/);
  });

  test('a mesa e limpa quando a mao termina', () => {
    const { room, host } = setup();
    room.join({ name: 'Bia', avatar: 1 });
    const events = [];
    room.on('events', (list) => events.push(...list));
    room.startGame(host.id);
    room.draw(host.id, 1, CENTER);
    const round = room.drawing.snapshot().round;
    room.playerAction(room.game.toActId, { type: 'fold' });
    expect(room.drawing.snapshot().strokes).toHaveLength(1); // ainda falta escolher mostrar ou nao
    room.showOrMuck(room.game.pendingReveal[0], false);
    expect(room.drawing.snapshot()).toEqual({ round: round + 1, strokes: [] });
    expect(events.find((e) => e.type === 'handEnded').drawRound).toBe(round);
    room.destroy();
  });
});
