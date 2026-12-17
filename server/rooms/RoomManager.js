'use strict';

/**
 * Cria, acha e limpa salas. As salas vivem em memoria; a Ranqueada tambem fica guardada no banco (codigo,
 * configuracoes e reservas) e e reaberta pelo codigo, ate passar 15 dias sem ninguem entrar.
 */
const crypto = require('crypto');
const { Room, RoomError } = require('./Room');
const { publicUser } = require('../accounts/Accounts');
const { DuplicateError, UnavailableError } = require('../db/errors');
const { log } = require('../log');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0, O, 1, I para evitar confusao
const CODE_LENGTH = 6;
const IDLE_ROOM_MS = 10 * 60 * 1000;
const ROOM_LIFE_MS = 15 * 24 * 60 * 60 * 1000;
const TOUCH_EVERY_MS = 60 * 60 * 1000; // com gente dentro, renova o prazo de hora em hora
const SAVE_RETRY_MS = 5000;

function randomCode() {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return code;
}

/** Grava uma sala Ranqueada, uma gravacao por vez e sempre com o estado mais novo. */
class RoomSaver {
  constructor({ store, code, epoch, now, retryMs, onLost }) {
    Object.assign(this, { store, code, epoch, now, retryMs, onLost });
    this.expiresAt = now() + ROOM_LIFE_MS;
    this.latest = null; // ultimo retrato coerente da sala
    this.saved = ''; // o que ja esta gravado
    this.lost = false; // outro servidor assumiu a sala
    this._running = null;
    this._retry = null;
  }

  touch() {
    this.expiresAt = this.now() + ROOM_LIFE_MS;
  }

  get dirty() {
    return !this.lost && this.latest !== null && JSON.stringify([this.latest, this.expiresAt]) !== this.saved;
  }

  /** Grava o que faltar. Erro do banco sobe para quem chamou; a nova tentativa ja fica marcada. */
  flush() {
    if (!this._running) {
      this._running = this._save().finally(() => {
        this._running = null;
      });
    }
    return this._running;
  }

  async _save() {
    clearTimeout(this._retry);
    while (this.dirty) {
      const key = JSON.stringify([this.latest, this.expiresAt]);
      try {
        const ok = await this.store.saveRoom(this.code, this.epoch, { ...this.latest, expiresAt: new Date(this.expiresAt) });
        if (!ok) {
          this.lost = true;
          this.onLost();
          return;
        }
        this.saved = key;
      } catch (error) {
        log.warn('room.save_failed', { room: this.code, retryInMs: this.retryMs });
        this._retry = setTimeout(() => this.flush().catch(() => {}), this.retryMs);
        if (this._retry.unref) this._retry.unref();
        throw error;
      }
    }
  }

  /** Grava sem esperar. A falha ja foi registrada pelo banco e a nova tentativa ja esta marcada. */
  save(record) {
    this.latest = record;
    this.flush().catch(() => {});
  }
}

class RoomManager {
  constructor({ roomOptions = {}, now = Date.now, maxRooms = 200, store = null, saveRetryMs = SAVE_RETRY_MS } = {}) {
    this.rooms = new Map();
    this.roomOptions = roomOptions;
    this.now = now;
    this.maxRooms = maxRooms;
    this.store = store; // banco, ou null quando nao configurado
    this.saveRetryMs = saveRetryMs;
    this._opening = new Map(); // codigo -> promessa, para dois pedidos juntos abrirem a mesma sala
    this._closing = new Map(); // codigo -> saver que ainda esta gravando uma sala ja fechada
    this._sweeper = null;
  }

  normalize(code) {
    return String(code || '').trim().toUpperCase();
  }

  _checkCapacity() {
    if (this.rooms.size >= this.maxRooms) throw new RoomError('SERVER_FULL', 'O servidor esta cheio, tente mais tarde');
  }

  /** Cria uma sala e coloca o criador como host (e jogador). */
  create(profile) {
    this._checkCapacity();
    let code = randomCode();
    while (this.rooms.has(code)) code = randomCode();
    const room = new Room({ code, now: this.now, ...this.roomOptions });
    const member = room.join(profile);
    this.rooms.set(code, room);
    this._watch(room);
    log.info('room.created', { room: code, rooms: this.rooms.size });
    return { room, member };
  }

  get(code) {
    return this.rooms.get(this.normalize(code)) || null;
  }

  join(code, profile, options) {
    const room = this.get(code);
    if (!room) throw new RoomError('NO_SUCH_ROOM', 'Sala nao encontrada. Confira o codigo.');
    const member = room.join(profile, options);
    this._touch(room);
    return { room, member };
  }

  rejoin(code, token) {
    const room = this.get(code);
    if (!room) throw new RoomError('NO_SUCH_ROOM', 'Sala nao encontrada. Ela pode ter sido encerrada.');
    const member = room.rejoin(token);
    this._touch(room);
    return { room, member };
  }

  // ------------------------------------------------------------------ sala guardada

  /** Acha a sala em memoria ou reabre a guardada no banco. Devolve null se ela nao existe (ou venceu). */
  async open(rawCode) {
    const code = this.normalize(rawCode);
    if (this.rooms.has(code)) return this.rooms.get(code);
    if (!this.store || !/^[A-Z0-9]{6}$/.test(code)) return null;
    if (!this._opening.has(code)) {
      this._opening.set(
        code,
        this._load(code).finally(() => this._opening.delete(code)),
      );
    }
    return this._opening.get(code);
  }

  async _load(code) {
    this._checkCapacity();
    // A sala acabou de fechar aqui e ainda esta sendo gravada: espera, para nao ler uma reserva antiga.
    const closing = this._closing.get(code);
    if (closing) {
      await closing.flush();
      this._closing.delete(code);
    }
    const saved = await this.store.claimRoom(code, this.now());
    if (!saved) return null;
    const room = new Room({ code, now: this.now, ...this.roomOptions });
    room.restore({ ...saved, players: saved.players.map((p) => ({ ...p, user: publicUser(p.user) })) });
    room.emptySince = this.now();
    this._keep(room, saved.epoch);
    this._watch(room);
    log.info('room.reopened', { room: code, accounts: saved.players.length, rooms: this.rooms.size + 1 });
    room.saver.save(room.record()); // renova os 15 dias e junta a reserva com as fichas que estavam na mesa
    this.rooms.set(code, room);
    return room;
  }

  /** Registra o que acontece na sala: so codigos e contagens, nunca nomes ou cartas. */
  _watch(room) {
    room.on('events', (events) => {
      for (const e of events) {
        const base = { room: room.code, mode: room.mode };
        if (e.type === 'handEnded') log.info('hand.ended', { ...base, hand: e.handNumber, players: room.game.players.length });
        else if (e.type === 'gameStarted') log.info('game.started', { ...base, players: room.game.players.length });
        else if (e.type === 'gameEnded') log.info('game.ended', base);
        else if (e.type === 'memberJoined') log.info('member.joined', { ...base, role: e.role, online: room.connectedHumanCount() });
        else if (e.type === 'memberLeft') log.info('member.left', { ...base, kicked: e.kicked || undefined, online: room.connectedHumanCount() });
        else if (e.type === 'memberDisconnected') log.info('member.disconnected', { ...base, online: room.connectedHumanCount() });
        else if (e.type === 'memberReconnected') log.info('member.reconnected', { ...base, online: room.connectedHumanCount() });
        else if (e.type === 'modeChanged') log.info('room.mode', base);
      }
    });
  }

  /** Quantas pessoas estao conectadas em todas as salas. */
  onlineCount() {
    let total = 0;
    for (const room of this.rooms.values()) total += room.connectedHumanCount();
    return total;
  }

  _keep(room, epoch) {
    const saver = new RoomSaver({
      store: this.store,
      code: room.code,
      epoch,
      now: this.now,
      retryMs: this.saveRetryMs,
      onLost: () => {
        log.warn('room.taken_over', { room: room.code });
        if (this.rooms.get(room.code) === room) this.destroy(room.code);
      },
    });
    room.saver = saver;
    room.on('ledger', () => saver.save(room.record()));
  }

  _touch(room) {
    if (!room.saver) return;
    room.saver.touch();
    room.saver.flush().catch(() => {});
  }

  /** Troca o modo da sala. Virar Ranqueada grava a sala no banco antes; sem banco, nada muda. */
  async setMode(room, memberId, mode) {
    room.checkMode(memberId, mode);
    if (mode === room.mode) return;
    if (mode === 'CASUAL') {
      const { saver } = room;
      room.setMode(memberId, mode);
      room.removeAllListeners('ledger');
      room.saver = null;
      saver.lost = true;
      await this.store.deleteRoom(room.code, saver.epoch);
      return;
    }
    if (!this.store) throw new UnavailableError('As contas não estão configuradas neste servidor, então só há o modo Casual.');
    const owner = room.members.get(memberId).user;
    let epoch;
    try {
      epoch = await this.store.createRoom({ code: room.code, ownerId: owner.id, settings: room.settings, expiresAt: new Date(this.now() + ROOM_LIFE_MS) });
    } catch (error) {
      if (error instanceof DuplicateError) throw new RoomError('CODE_TAKEN', 'Esta sala não pode virar Ranqueada agora. Crie outra sala.');
      throw error;
    }
    try {
      room.setMode(memberId, mode); // confere tudo de novo: algo pode ter mudado durante a gravacao
    } catch (error) {
      await this.store.deleteRoom(room.code, epoch);
      throw error;
    }
    this._keep(room, epoch);
    room.saver.save(room.record());
  }

  /** Comeca a partida. Na Ranqueada, so se o banco estiver gravando: ninguem joga valendo sem registro. */
  async start(room, memberId) {
    // Confere antes de gravar: com a partida andando, o retrato pegaria apostas no meio da mao.
    room.checkStart(memberId);
    if (room.saver) {
      room.saver.touch();
      room.saver.latest = room.record();
      room.saver.saved = ''; // grava mesmo sem mudanca: e assim que se confere o banco
      await room.saver.flush();
    }
    room.startGame(memberId);
  }

  /** Salas Ranqueadas da pessoa, com a reserva atual mesmo se a ultima gravacao estiver atrasada. */
  async roomsOf(userId) {
    if (!this.store) return [];
    const list = await this.store.roomsOf(userId, this.now());
    return list.map((item) => {
      const room = this.rooms.get(item.code);
      if (!room || !room.ledger) return { ...item, online: 0 };
      const online = [...room.members.values()].filter((m) => m.connected).length;
      return { ...item, reserve: room.ledger.reserveOf(userId), online };
    });
  }

  // ------------------------------------------------------------------ limpeza

  /** Remove a sala da memoria se ela ficou sem humanos. A Ranqueada continua guardada no banco. */
  collectIfEmpty(room) {
    if (room.humanCount() === 0) this.destroy(room.code);
  }

  destroy(code) {
    const room = this.rooms.get(code);
    if (!room) return;
    const { saver } = room;
    room.destroy();
    this.rooms.delete(code);
    log.info('room.closed', { room: code, mode: room.mode, rooms: this.rooms.size });
    if (saver && saver.dirty) {
      this._closing.set(code, saver);
      saver.flush().catch(() => {});
    }
  }

  /** Remove da memoria salas sem ninguem conectado ha muito tempo e renova o prazo das que tem gente. */
  sweep() {
    const now = this.now();
    for (const [code, room] of this.rooms) {
      const since = room.emptySince;
      if (room.connectedHumanCount() === 0 && now - (since === null ? room.createdAt : since) > IDLE_ROOM_MS) {
        this.destroy(code);
      } else if (room.saver && room.connectedHumanCount() > 0 && room.saver.expiresAt - now < ROOM_LIFE_MS - TOUCH_EVERY_MS) {
        this._touch(room);
      }
    }
    for (const [code, saver] of this._closing) if (!saver.dirty) this._closing.delete(code);
  }

  startSweeper(intervalMs = 60000) {
    this.stopSweeper();
    this._sweeper = setInterval(() => this.sweep(), intervalMs);
    if (this._sweeper.unref) this._sweeper.unref();
  }

  stopSweeper() {
    if (this._sweeper) clearInterval(this._sweeper);
    this._sweeper = null;
  }

  /** Fecha tudo e espera as gravacoes pendentes. */
  async closeAll() {
    this.stopSweeper();
    for (const code of [...this.rooms.keys()]) this.destroy(code);
    await Promise.allSettled([...this._closing.values()].map((saver) => saver.flush()));
  }
}

module.exports = { RoomManager, CODE_ALPHABET, CODE_LENGTH, ROOM_LIFE_MS, IDLE_ROOM_MS };
