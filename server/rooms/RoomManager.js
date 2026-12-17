'use strict';

/** Cria, acha e limpa salas. As salas ficam so em memoria. */
const crypto = require('crypto');
const { Room, RoomError } = require('./Room');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0, O, 1, I para evitar confusao
const CODE_LENGTH = 6;
const IDLE_ROOM_MS = 10 * 60 * 1000;

function randomCode() {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return code;
}

class RoomManager {
  constructor({ roomOptions = {}, now = Date.now, maxRooms = 200 } = {}) {
    this.rooms = new Map();
    this.roomOptions = roomOptions;
    this.now = now;
    this.maxRooms = maxRooms;
    this._sweeper = null;
  }

  normalize(code) {
    return String(code || '').trim().toUpperCase();
  }

  /** Cria uma sala e coloca o criador como host (e jogador). */
  create(profile) {
    if (this.rooms.size >= this.maxRooms) throw new RoomError('SERVER_FULL', 'O servidor esta cheio, tente mais tarde');
    let code = randomCode();
    while (this.rooms.has(code)) code = randomCode();
    const room = new Room({ code, now: this.now, ...this.roomOptions });
    this.rooms.set(code, room);
    const member = room.join(profile);
    return { room, member };
  }

  get(code) {
    return this.rooms.get(this.normalize(code)) || null;
  }

  join(code, profile, options) {
    const room = this.get(code);
    if (!room) throw new RoomError('NO_SUCH_ROOM', 'Sala nao encontrada. Confira o codigo.');
    const member = room.join(profile, options);
    return { room, member };
  }

  rejoin(code, token) {
    const room = this.get(code);
    if (!room) throw new RoomError('NO_SUCH_ROOM', 'Sala nao encontrada. Ela pode ter sido encerrada.');
    const member = room.rejoin(token);
    return { room, member };
  }

  /** Remove a sala se ela ficou sem humanos. */
  collectIfEmpty(room) {
    if (room.humanCount() === 0) this.destroy(room.code);
  }

  destroy(code) {
    const room = this.rooms.get(code);
    if (!room) return;
    room.destroy();
    this.rooms.delete(code);
  }

  /** Remove salas sem ninguem conectado ha muito tempo. */
  sweep() {
    for (const [code, room] of this.rooms) {
      if (room.connectedHumanCount() === 0 && this.now() - (room.lastActivity || room.createdAt) > IDLE_ROOM_MS) {
        this.destroy(code);
      }
    }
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

  closeAll() {
    this.stopSweeper();
    for (const code of [...this.rooms.keys()]) this.destroy(code);
  }
}

module.exports = { RoomManager, CODE_ALPHABET, CODE_LENGTH };
