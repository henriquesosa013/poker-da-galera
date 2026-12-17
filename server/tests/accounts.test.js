'use strict';

const { Accounts, MAX_PHOTO_BYTES } = require('../accounts/Accounts');
const { MemoryStore } = require('../db/memoryStore');

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]);
const GOOD = { username: 'Ana_1', password: 'senha-boa-123', avatar: 3 };

function setup() {
  const clock = { t: 1_000_000 };
  const store = new MemoryStore();
  return { clock, store, accounts: new Accounts(store, { now: () => clock.t }) };
}

describe('contas: criar e entrar (FR12.1, FR12.2, FR12.3)', () => {
  test('cria a conta, entra com qualquer caixa e a sessao dura 30 dias', async () => {
    const { accounts, clock } = setup();
    const { user, token } = await accounts.register(GOOD);
    expect(user).toEqual({ id: expect.any(String), username: 'Ana_1', avatar: 3, photo: null });
    expect((await accounts.login({ username: 'ANA_1', password: GOOD.password })).user.id).toBe(user.id);
    clock.t += 29 * 24 * 3600 * 1000;
    expect((await accounts.userFromToken(token)).id).toBe(user.id);
    clock.t += 2 * 24 * 3600 * 1000;
    expect(await accounts.userFromToken(token)).toBeNull();
  });

  test('recusa nome repetido (sem diferenciar maiusculas), nome invalido e senha curta', async () => {
    const { accounts } = setup();
    await accounts.register(GOOD);
    await expect(accounts.register({ ...GOOD, username: 'ana_1' })).rejects.toMatchObject({ code: 'USERNAME_TAKEN' });
    for (const username of ['ab', 'a'.repeat(17), 'com espaco', 'joão', { $ne: null }]) {
      await expect(accounts.register({ ...GOOD, username })).rejects.toMatchObject({ code: 'BAD_USERNAME' });
    }
    await expect(accounts.register({ ...GOOD, username: 'Bia', password: '1234567' })).rejects.toMatchObject({ code: 'BAD_PASSWORD' });
  });

  test('usuario errado e senha errada dao exatamente a mesma resposta', async () => {
    const { accounts } = setup();
    await accounts.register(GOOD);
    const wrong = await accounts.login({ username: 'Ana_1', password: 'outra-senha' }).catch((e) => e);
    const missing = await accounts.login({ username: 'ninguem', password: 'outra-senha' }).catch((e) => e);
    expect([wrong.status, wrong.message]).toEqual([401, 'Usuário ou senha incorretos.']);
    expect([missing.status, missing.message]).toEqual([wrong.status, wrong.message]);
  });

  test('sair encerra a sessao', async () => {
    const { accounts } = setup();
    const { token } = await accounts.register(GOOD);
    await accounts.logout(token);
    expect(await accounts.userFromToken(token)).toBeNull();
  });
});

describe('contas: protecao (NFR10, NFR12)', () => {
  test('nem a senha nem o token ficam guardados em texto legivel, e senhas iguais tem hashes diferentes', async () => {
    const { accounts, store } = setup();
    const { token } = await accounts.register(GOOD);
    await accounts.register({ ...GOOD, username: 'Bia' });
    const saved = JSON.stringify([[...store.users.values()], [...store.sessions]]);
    expect(saved).not.toContain(GOOD.password);
    expect(saved).not.toContain(token);
    const [a, b] = [...store.users.values()].map((u) => u.passwordHash);
    expect(a).not.toBe(b);
  });

  test('depois de 10 senhas erradas, nem a certa entra ate passarem 15 minutos', async () => {
    const { accounts, clock } = setup();
    await accounts.register(GOOD);
    const attempts = Array.from({ length: 12 }, () => accounts.login({ username: 'Ana_1', password: 'errada-errada' }).catch((e) => e.status));
    const statuses = await Promise.all(attempts); // todas ao mesmo tempo: o limite vale do mesmo jeito
    expect(statuses.filter((s) => s === 401)).toHaveLength(10);
    expect(statuses.filter((s) => s === 429)).toHaveLength(2);
    await expect(accounts.login(GOOD)).rejects.toMatchObject({ code: 'TOO_MANY' });
    clock.t += 15 * 60 * 1000 + 1;
    expect((await accounts.login(GOOD)).user.username).toBe('Ana_1');
  });

  test('sem banco, as contas respondem com mensagem em vez de travar', async () => {
    const off = new Accounts(null);
    expect(off.enabled).toBe(false);
    expect(await off.userFromToken('x')).toBeNull();
    await expect(off.login(GOOD)).rejects.toMatchObject({ code: 'DB_DOWN' });
    const { accounts, store } = setup();
    store.ready = false;
    await expect(accounts.login(GOOD)).rejects.toMatchObject({ code: 'DB_DOWN', status: 503 });
  });
});

describe('contas: perfil e foto (FR12.4, FR16.1, FR16.3, FR16.4)', () => {
  test('troca de senha pede a atual e encerra as outras sessoes', async () => {
    const { accounts } = setup();
    const { user, token } = await accounts.register(GOOD);
    const other = await accounts.login(GOOD);
    await expect(accounts.changePassword(user, token, { current: 'errada-errada', next: 'nova-senha-456' })).rejects.toMatchObject({ status: 401 });
    await accounts.changePassword(user, token, { current: GOOD.password, next: 'nova-senha-456' });
    expect(await accounts.userFromToken(token)).not.toBeNull();
    expect(await accounts.userFromToken(other.token)).toBeNull();
    await expect(accounts.login(GOOD)).rejects.toMatchObject({ status: 401 });
    expect((await accounts.login({ ...GOOD, password: 'nova-senha-456' })).user.id).toBe(user.id);
  });

  test('foto valida aparece no perfil e pode ser removida; arquivo ruim e recusado sem perder a atual', async () => {
    const { accounts } = setup();
    const { user } = await accounts.register(GOOD);
    const withPhoto = await accounts.setPhoto(user.id, PNG);
    expect(withPhoto.photo).toMatch(new RegExp(`^/api/photos/${user.id}\\?v=\\d+$`));
    expect(await accounts.getPhoto(user.id)).toEqual({ data: PNG, type: 'image/png' });
    await expect(accounts.setPhoto(user.id, Buffer.from('<svg onload="alert(1)"></svg>'))).rejects.toMatchObject({ code: 'BAD_PHOTO' });
    await expect(accounts.setPhoto(user.id, Buffer.concat([PNG, Buffer.alloc(MAX_PHOTO_BYTES)]))).rejects.toMatchObject({ code: 'PHOTO_TOO_BIG' });
    expect((await accounts.getPhoto(user.id)).data).toEqual(PNG);
    expect((await accounts.removePhoto(user.id)).photo).toBeNull();
    expect(await accounts.getPhoto(user.id)).toBeNull();
    expect((await accounts.setAvatar(user.id, 7)).avatar).toBe(7);
    await expect(accounts.setAvatar(user.id, 12)).rejects.toMatchObject({ code: 'BAD_AVATAR' });
  });
});
