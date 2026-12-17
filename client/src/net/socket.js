// Conexao Socket.IO unica e funcoes de pedido ao servidor. O cliente so pede; o servidor decide.
import { io } from 'socket.io-client';
import { store, saveSession, clearSession } from '../state/store';
import { director } from '../anim/director';
import { drawing } from '../state/drawing';

export const socket = io({ transports: ['websocket', 'polling'] });

socket.on('connect', () => {
  store.set({ connected: true });
  // Se a conexao caiu no meio de uma sala, volta para o mesmo lugar.
  const { session } = store.get();
  if (session) {
    socket.timeout(6000).emit('room:rejoin', { code: session.code, token: session.token }, (err, res) => {
      if (!err && res && !res.ok) {
        clearSession(session.code);
        store.set({ session: null, view: null });
        store.toast(res.error.message, 'error');
      }
    });
  }
});
socket.on('disconnect', () => store.set({ connected: false }));

socket.on('room:state', (view) => {
  director.noteView(view);
  if (director.needSync) {
    director.needSync = false;
    director.syncFromView(view);
  }
  store.set({ view, clockOffset: view.serverTime - Date.now() });
});
socket.on('game:event', (event) => director.push(event));
socket.on('table:draw', (stroke) => drawing.add(stroke));
socket.on('table:erase', ({ keys }) => drawing.remove(keys));
socket.on('table:drawing', (snapshot) => drawing.load(snapshot));
socket.on('room:kicked', ({ message }) => {
  const { session } = store.get();
  if (session) clearSession(session.code);
  store.set({ session: null, view: null });
  store.toast(message, 'error');
  window.history.pushState({}, '', '/');
  window.dispatchEvent(new PopStateEvent('popstate'));
});

socket.on('room:replaced', ({ message }) => {
  store.set({ session: null, view: null });
  store.toast(message, 'error');
  window.history.pushState({}, '', '/');
  window.dispatchEvent(new PopStateEvent('popstate'));
});

/** Refaz a conexao para o servidor reconhecer a conta que entrou (ou saiu). */
export function refreshConnection() {
  socket.disconnect();
  socket.connect();
}

/** Envia um pedido e espera a resposta. Rejeita com a mensagem do servidor quando e recusado. */
export function request(event, payload = {}) {
  return new Promise((resolve, reject) => {
    socket.timeout(8000).emit(event, payload, (err, res) => {
      if (err) return reject(new Error('O servidor nao respondeu. Tente de novo.'));
      if (!res.ok) return reject(Object.assign(new Error(res.error.message), { code: res.error.code }));
      return resolve(res);
    });
  });
}

function adopt(res) {
  const session = { code: res.code, memberId: res.memberId, token: res.token };
  saveSession(session);
  director.reset();
  director.needSync = true;
  store.set({ session });
  return session;
}

export async function createRoom(profile) {
  return adopt(await request('room:create', profile));
}
export async function joinRoom(code, profile, spectate = false) {
  return adopt(await request('room:join', { code, ...profile, spectate }));
}
export async function rejoinRoom(code, token) {
  return adopt(await request('room:rejoin', { code, token }));
}
export async function leaveRoom() {
  const { session } = store.get();
  try {
    await request('room:leave');
  } catch {
    /* ja saiu */
  }
  if (session) clearSession(session.code);
  store.set({ session: null, view: null });
  director.reset();
  drawing.reset();
  store.resetDisplay();
}
