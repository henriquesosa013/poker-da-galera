'use strict';

/**
 * Mesma interface do mongoStore.js, guardada em memoria: usada nos testes e para desenvolver sem banco
 * (MEMORY_DB=1). Tudo some quando o processo termina, por isso e recusada em producao.
 */
const crypto = require('crypto');
const { DuplicateError, UnavailableError } = require('./errors');

const copy = (value) => structuredClone(value);
const newId = () => crypto.randomBytes(12).toString('hex');

class MemoryStore {
  constructor() {
    this.ready = true;
    this.users = new Map();
    this.sessions = new Map();
    this.rooms = new Map();
  }

  async connect() {
    return true;
  }

  async close() {}

  _check() {
    if (!this.ready) throw new UnavailableError();
  }

  _user(user) {
    if (!user) return null;
    return { id: user.id, username: user.username, passwordHash: user.passwordHash, avatar: user.avatar, photoVersion: user.photoVersion };
  }

  async createUser({ username, usernameKey, passwordHash, avatar }) {
    this._check();
    if ([...this.users.values()].some((u) => u.usernameKey === usernameKey)) throw new DuplicateError();
    const user = { id: newId(), username, usernameKey, passwordHash, avatar, photo: null, photoVersion: 0 };
    this.users.set(user.id, user);
    return this._user(user);
  }

  async findUserByKey(usernameKey) {
    this._check();
    return this._user([...this.users.values()].find((u) => u.usernameKey === usernameKey));
  }

  async updateUser(id, { avatar, passwordHash }) {
    this._check();
    const user = this.users.get(id);
    if (avatar !== undefined) user.avatar = avatar;
    if (passwordHash !== undefined) user.passwordHash = passwordHash;
    return this._user(user);
  }

  async setPhoto(id, photo) {
    this._check();
    const user = this.users.get(id);
    user.photo = photo;
    user.photoVersion = photo ? Math.max(Date.now(), user.photoVersion + 1) : 0;
    return this._user(user);
  }

  async getPhoto(id) {
    this._check();
    const user = this.users.get(id);
    return (user && user.photo) || null;
  }

  async createSession({ tokenHash, userId, expiresAt }) {
    this._check();
    this.sessions.set(tokenHash, { userId, expiresAt: expiresAt.getTime() });
  }

  async findSessionUser(tokenHash, now) {
    this._check();
    const session = this.sessions.get(tokenHash);
    return session && session.expiresAt > now ? this._user(this.users.get(session.userId)) : null;
  }

  async deleteSession(tokenHash) {
    this._check();
    this.sessions.delete(tokenHash);
  }

  async deleteOtherSessions(userId, keepTokenHash) {
    this._check();
    for (const [hash, s] of this.sessions) if (s.userId === userId && hash !== keepTokenHash) this.sessions.delete(hash);
  }

  async createRoom({ code, ownerId, settings, expiresAt }) {
    this._check();
    if (this.rooms.has(code)) throw new DuplicateError();
    this.rooms.set(code, copy({ code, ownerId, settings, expiresAt: expiresAt.getTime(), started: false, players: [], epoch: 1 }));
    return 1;
  }

  async deleteRoom(code, epoch) {
    this._check();
    const room = this.rooms.get(code);
    if (room && room.epoch === epoch) this.rooms.delete(code);
  }

  async claimRoom(code, now) {
    this._check();
    const room = this.rooms.get(code);
    if (!room || room.expiresAt <= now) return null;
    room.epoch += 1;
    const { players, ...rest } = copy(room);
    return { ...rest, players: players.map((p) => ({ user: this._user(this.users.get(p.userId)), reserve: p.reserve, onTable: p.onTable })) };
  }

  async saveRoom(code, epoch, { settings, started, players, expiresAt }) {
    this._check();
    const room = this.rooms.get(code);
    if (!room || room.epoch !== epoch) return false;
    Object.assign(room, copy({ settings, started, players, expiresAt: expiresAt.getTime() }));
    return true;
  }

  async roomsOf(userId, now) {
    this._check();
    return [...this.rooms.values()]
      .filter((r) => r.expiresAt > now && (r.ownerId === userId || r.players.some((p) => p.userId === userId)))
      .sort((a, b) => b.expiresAt - a.expiresAt)
      .map((r) => {
        const mine = r.players.find((p) => p.userId === userId);
        return { code: r.code, isOwner: r.ownerId === userId, reserve: mine ? mine.reserve + mine.onTable : 0, expiresAt: r.expiresAt };
      });
  }
}

module.exports = { MemoryStore };
