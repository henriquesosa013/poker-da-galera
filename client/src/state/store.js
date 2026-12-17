// Estado global minimo, sem biblioteca: um objeto imutavel + useSyncExternalStore.
import { useSyncExternalStore } from 'react';

const STORAGE = {
  profile: 'pdg.profile',
  settings: 'pdg.settings',
  sessions: 'pdg.sessions',
};

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* sem localStorage (modo privado): segue sem salvar */
  }
}

export const DEFAULT_SETTINGS = { master: 0.8, effects: 1, muted: false, speed: 1 };

/** O que a mesa mostra de cada animacao em andamento (separado do estado real do servidor). */
export function freshDisplay() {
  return {
    community: [], // cartas comunitarias ja reveladas na tela
    showdownVisible: false, // cartas dos outros so aparecem depois do showdown animado
    dealt: {}, // jogador -> quantas cartas ja chegaram nele
    potShown: 0,
    stackHold: {}, // jogador -> fichas a mostrar enquanto as fichas do pote ainda voam
    mascot: 'neutral', // neutral | happy
    winners: [],
    winnerLabels: {},
    winBest: [], // cartas da(s) mao(s) vencedora(s)
    dim: false, // escurece as cartas que nao fazem parte da mao vencedora
    medals: {},
  };
}

let state = {
  profile: { name: '', avatar: 0, ...read(STORAGE.profile, {}) },
  settings: { ...DEFAULT_SETTINGS, ...read(STORAGE.settings, {}) },
  account: { loading: true, enabled: false, user: null }, // conta de quem entrou (so dados publicos)
  session: null, // { code, memberId, token }
  view: null, // ultimo room:state do servidor
  clockOffset: 0, // servidor - cliente, em ms
  connected: false,
  display: freshDisplay(),
  toasts: [],
};

const listeners = new Set();

function emit() {
  listeners.forEach((l) => l());
}

export const store = {
  get: () => state,
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  set(patch) {
    state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
    emit();
  },
  setDisplay(patch) {
    state = { ...state, display: { ...state.display, ...(typeof patch === 'function' ? patch(state.display) : patch) } };
    emit();
  },
  resetDisplay() {
    state = { ...state, display: freshDisplay() };
    emit();
  },
  setProfile(profile) {
    state = { ...state, profile: { ...state.profile, ...profile } };
    write(STORAGE.profile, state.profile);
    emit();
  },
  setSettings(patch) {
    state = { ...state, settings: { ...state.settings, ...patch } };
    write(STORAGE.settings, state.settings);
    emit();
  },
  toast(text, kind = 'info') {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    state = { ...state, toasts: [...state.toasts, { id, text, kind }].slice(-4) };
    emit();
    setTimeout(() => {
      state = { ...state, toasts: state.toasts.filter((t) => t.id !== id) };
      emit();
    }, 3800);
  },
};

export function useStore(selector) {
  return useSyncExternalStore(store.subscribe, () => selector(state));
}

// ---- sessao por sala (para reconectar com o mesmo lugar e as mesmas cartas)

export function saveSession(session) {
  const all = read(STORAGE.sessions, {});
  all[session.code] = session;
  write(STORAGE.sessions, all);
}

export function loadSession(code) {
  return read(STORAGE.sessions, {})[String(code).toUpperCase()] || null;
}

export function clearSession(code) {
  const all = read(STORAGE.sessions, {});
  delete all[String(code).toUpperCase()];
  write(STORAGE.sessions, all);
}
