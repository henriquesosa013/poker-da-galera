'use strict';

const { log, describe: describeError } = require('../log');
const { Accounts } = require('../accounts/Accounts');
const { MemoryStore } = require('../db/memoryStore');
const { RoomManager } = require('../rooms/RoomManager');

let lines;
let previous;
beforeEach(() => {
  lines = [];
  previous = log.setSink((line) => lines.push(line));
});
afterEach(() => log.setSink(previous));

const events = () => lines.map((line) => JSON.parse(line).event);

describe('registro do servidor (monitoramento)', () => {
  test('cada linha e um JSON com hora, nivel e acontecimento', () => {
    log.info('teste', { room: 'ABC123', vazio: undefined });
    expect(JSON.parse(lines[0])).toEqual({ t: expect.stringMatching(/^\d{4}-\d\d-\d\dT/), level: 'info', event: 'teste', room: 'ABC123' });
  });

  test('erros saem em uma linha so e sem o endereco do banco', () => {
    const error = new Error('falhou mongodb+srv://usuario:segredo@cluster.exemplo.net/?x=1 agora');
    log.error('db.error', error);
    expect(lines).toHaveLength(1);
    expect(lines[0]).not.toContain('segredo');
    expect(describeError(error)).toContain('[endereco-do-banco]');
  });

  test('contas e partidas sao registradas sem nome, senha, token ou cartas', async () => {
    const store = new MemoryStore();
    const accounts = new Accounts(store);
    const ana = await accounts.register({ username: 'Ana_Secreta', password: 'senha-muito-secreta', avatar: 0 });
    const bia = await accounts.register({ username: 'Bia_Secreta', password: 'senha-muito-secreta', avatar: 1 });
    await accounts.login({ username: 'Ana_Secreta', password: 'errada-errada' }).catch(() => {});
    const manager = new RoomManager({ store, roomOptions: { pacing: { handPauseMs: 1e8, revealMs: 1e8 } } });
    const { room, member } = manager.create({ user: ana.user });
    manager.join(room.code, { user: bia.user });
    await manager.setMode(room, member.id, 'RANKED');
    await manager.start(room, member.id);
    const cards = room.game.players.flatMap((p) => p.hole);
    room.playerAction(room.game.toActId, { type: 'fold' });
    room.showOrMuck(room.game.pendingReveal[0], false);
    await manager.closeAll();

    expect(events()).toEqual(expect.arrayContaining(['account.created', 'login.refused', 'room.created', 'member.joined', 'room.mode', 'game.started', 'hand.ended', 'room.closed']));
    const text = lines.join('\n');
    for (const secret of ['Ana_Secreta', 'Bia_Secreta', 'senha-muito-secreta', ana.token, bia.token, ...cards.map((c) => `"${c}"`)]) {
      expect(text).not.toContain(secret);
    }
  });
});
