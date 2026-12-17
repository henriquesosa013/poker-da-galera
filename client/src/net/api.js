// Contas pela API HTTP. A sessao fica num cookie que esta pagina nao le; aqui so chegam os dados publicos.
import { refreshConnection } from './socket';
import { store } from '../state/store';

async function call(method, path, { json, file } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: json ? { 'Content-Type': 'application/json' } : file ? { 'Content-Type': file.type } : undefined,
      body: json ? JSON.stringify(json) : file,
    });
  } catch {
    throw new Error('O servidor não respondeu. Tente de novo.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ? data.error.message : 'Algo deu errado. Tente de novo.'), { status: res.status });
  return data;
}

/** Guarda a conta e refaz a conexao da mesa, que identifica a pessoa pelo cookie. */
function adopt(user) {
  store.set((s) => ({ account: { ...s.account, loading: false, user } }));
  refreshConnection();
}

/** Ao abrir a pagina: descobre se ha alguem logado e se este servidor tem contas. */
export async function loadAccount() {
  try {
    const { enabled, user } = await call('GET', '/me');
    store.set({ account: { loading: false, enabled, user } });
  } catch {
    // Banco fora do ar: segue como convidado, e a tela de entrar explica o problema se for usada.
    store.set({ account: { loading: false, enabled: true, user: null } });
  }
}

export async function signUp(username, password, avatar) {
  adopt((await call('POST', '/register', { json: { username, password, avatar } })).user);
}
export async function signIn(username, password) {
  adopt((await call('POST', '/login', { json: { username, password } })).user);
}
export async function signOut() {
  await call('POST', '/logout');
  adopt(null);
}
export async function saveAvatar(avatar) {
  adopt((await call('PATCH', '/me', { json: { avatar } })).user);
}
export async function savePhoto(blob) {
  adopt((await call('PUT', '/me/photo', { file: blob })).user);
}
export async function removePhoto() {
  adopt((await call('DELETE', '/me/photo')).user);
}
export async function savePassword(current, next) {
  await call('POST', '/me/password', { json: { current, next } });
}
export async function myRooms() {
  return (await call('GET', '/my-rooms')).rooms;
}
