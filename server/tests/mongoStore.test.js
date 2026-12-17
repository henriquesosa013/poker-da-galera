'use strict';

/**
 * Confere o acesso ao MongoDB de verdade, com as mesmas regras que a versao em memoria segue nos outros testes.
 * So roda com TEST_MONGODB_URI definida (npm run test:banco). Usa um banco temporario, apagado no fim.
 */
const crypto = require('crypto');
const { MongoStore } = require('../db/mongoStore');
const { Accounts } = require('../accounts/Accounts');

const URI = process.env.TEST_MONGODB_URI;
const run = URI ? describe : describe.skip;
const DAY = 24 * 60 * 60 * 1000;

run('MongoDB de verdade (FR12, FR14, FR16, FR18)', () => {
  let store;
  const silent = { log() {}, error() {} };

  beforeAll(async () => {
    store = new MongoStore(URI, { dbName: `poker_teste_${crypto.randomBytes(4).toString('hex')}`, log: silent });
    if (!(await store.connect())) throw new Error('nao conectou ao MongoDB de teste');
  }, 60000);

  afterAll(async () => {
    if (!store) return;
    try {
      // Uma colecao por vez: apagar o banco inteiro exige permissao de administrador, que o usuario do jogo nao tem.
      if (store.ready) for (const model of Object.values(store.models)) await model.collection.drop();
    } finally {
      await store.close();
    }
  }, 60000);

  test('conta, sessao, senha e foto', async () => {
    const accounts = new Accounts(store);
    const { user, token } = await accounts.register({ username: 'Ana', password: 'senha-boa-123', avatar: 2 });
    await expect(accounts.register({ username: 'ANA', password: 'senha-boa-123' })).rejects.toMatchObject({ code: 'USERNAME_TAKEN' });
    expect(await accounts.userFromToken(token)).toEqual(user);
    const other = await accounts.login({ username: 'ana', password: 'senha-boa-123' });
    await accounts.changePassword(user, token, { current: 'senha-boa-123', next: 'outra-senha-456' });
    expect(await accounts.userFromToken(other.token)).toBeNull();
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), crypto.randomBytes(5000)]);
    expect((await accounts.setPhoto(user.id, png)).photo).toContain(user.id);
    expect(await accounts.getPhoto(user.id)).toEqual({ data: png, type: 'image/png' });
    expect((await accounts.removePhoto(user.id)).photo).toBeNull();
    expect(await accounts.getPhoto(user.id)).toBeNull();
    expect(await accounts.getPhoto('id-invalido')).toBeNull();
    await accounts.logout(token);
    expect(await accounts.userFromToken(token)).toBeNull();
  }, 60000);

  test('sala guardada: grava tudo junto, troca de dono e vence', async () => {
    const now = Date.now();
    const bia = await store.createUser({ username: 'Bia', usernameKey: 'bia', passwordHash: 'x', avatar: 1 });
    const code = 'TESTE2';
    const expiresAt = new Date(now + 15 * DAY);
    const epoch = await store.createRoom({ code, ownerId: bia.id, settings: { bigBlind: 20 }, expiresAt });
    await expect(store.createRoom({ code, ownerId: bia.id, settings: {}, expiresAt })).rejects.toMatchObject({ code: 'DUPLICATE' });

    const record = { settings: { bigBlind: 40 }, started: true, players: [{ userId: bia.id, reserve: -1000, onTable: 1700 }], expiresAt };
    expect(await store.saveRoom(code, epoch, record)).toBe(true);
    expect(await store.roomsOf(bia.id, now)).toEqual([{ code, isOwner: true, reserve: 700, expiresAt: expiresAt.getTime() }]);

    const claimed = await store.claimRoom(code, now);
    expect(claimed).toMatchObject({ code, ownerId: bia.id, started: true, settings: { bigBlind: 40 }, players: [{ reserve: -1000, onTable: 1700, user: { id: bia.id, username: 'Bia' } }] });
    expect(await store.saveRoom(code, epoch, record)).toBe(false); // o dono antigo nao grava mais
    expect(await store.saveRoom(code, claimed.epoch, record)).toBe(true);
    expect(await store.claimRoom(code, now + 16 * DAY)).toBeNull();

    const indexes = await store.models.Room.collection.indexes();
    expect(indexes.find((i) => i.key.expiresAt)).toMatchObject({ expireAfterSeconds: 0 });
    await store.deleteRoom(code, claimed.epoch);
    expect(await store.claimRoom(code, now)).toBeNull();
  }, 60000);
});
