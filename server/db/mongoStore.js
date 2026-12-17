'use strict';

/**
 * Acesso aos dados com Mongoose. Os ids saem sempre como texto e os objetos sao simples, para o resto
 * do servidor nao depender do Mongoose. memoryStore.js tem a mesma interface.
 */
const mongoose = require('mongoose');
const { defineModels } = require('./models');
const { DuplicateError, UnavailableError } = require('./errors');
const { log: serverLog } = require('../log');

/** Mensagens do banco no formato do registro do servidor (sem o endereco, que leva a senha). */
const defaultLog = {
  log: () => serverLog.info('db.connected'),
  error: (...parts) => serverLog.error('db.error', parts.slice(1).join(' ') || parts[0]),
};

const CONNECT_OPTIONS = {
  bufferCommands: false, // sem banco, falha na hora em vez de ficar esperando
  serverSelectionTimeoutMS: 5000,
  maxPoolSize: 10,
};
const RETRY_MS = 15000;

const isId = (id) => typeof id === 'string' && /^[0-9a-f]{24}$/.test(id);

function toUser(doc) {
  if (!doc) return null;
  return {
    id: String(doc._id),
    username: doc.username,
    passwordHash: doc.passwordHash,
    avatar: doc.avatar || 0,
    photoVersion: (doc.photo && doc.photo.version) || 0,
  };
}

class MongoStore {
  constructor(uri, { dbName = 'poker_da_galera', log = defaultLog } = {}) {
    this.uri = uri;
    this.dbName = dbName; // banco proprio, separado de outros projetos no mesmo cluster
    this.log = log;
    this.connection = mongoose.createConnection();
    this.models = defineModels(this.connection);
    this.closed = false;
    this._retry = null;
    this.connection.on('error', (error) => this.log.error('[banco]', error.message));
  }

  /** Conecta em segundo plano; se falhar, tenta de novo sozinho. O jogo Casual nao espera por isso. */
  async connect() {
    try {
      await this.connection.openUri(this.uri, { ...CONNECT_OPTIONS, dbName: this.dbName });
      await Promise.all(Object.values(this.models).map((model) => model.init()));
      this.log.log('[banco] conectado');
      return true;
    } catch (error) {
      this.log.error('[banco] sem conexao:', error.message);
      if (!this.closed) {
        this._retry = setTimeout(() => this.connect(), RETRY_MS);
        if (this._retry.unref) this._retry.unref();
      }
      return false;
    }
  }

  get ready() {
    return this.connection.readyState === 1;
  }

  async close() {
    this.closed = true;
    clearTimeout(this._retry);
    await this.connection.close();
  }

  /** Executa uma operacao e traduz as falhas do banco para os erros do jogo. */
  async _run(fn) {
    if (!this.ready) throw new UnavailableError();
    try {
      return await fn(this.models);
    } catch (error) {
      if (error && error.code === 11000) throw new DuplicateError();
      this.log.error('[banco]', error.message);
      throw new UnavailableError();
    }
  }

  // ------------------------------------------------------------------ contas

  createUser({ username, usernameKey, passwordHash, avatar }) {
    return this._run(async ({ User }) => toUser(await User.create({ username, usernameKey, passwordHash, avatar })));
  }

  findUserByKey(usernameKey) {
    return this._run(async ({ User }) => toUser(await User.findOne({ usernameKey: String(usernameKey) }).lean()));
  }

  updateUser(id, { avatar, passwordHash }) {
    const $set = {};
    if (avatar !== undefined) $set.avatar = avatar;
    if (passwordHash !== undefined) $set.passwordHash = passwordHash;
    return this._run(async ({ User }) => toUser(await User.findByIdAndUpdate(id, { $set }, { returnDocument: 'after' }).lean()));
  }

  /** Troca a foto, ou tira (photo = null). A versao muda para o navegador nao mostrar a antiga. */
  setPhoto(id, photo) {
    const $set = photo
      ? { 'photo.data': photo.data, 'photo.type': photo.type, 'photo.version': Date.now() }
      : { 'photo.data': null, 'photo.type': null, 'photo.version': 0 };
    return this._run(async ({ User }) => toUser(await User.findByIdAndUpdate(id, { $set }, { returnDocument: 'after' }).lean()));
  }

  getPhoto(id) {
    if (!isId(id)) return Promise.resolve(null);
    return this._run(async ({ User }) => {
      const doc = await User.findById(id).select('+photo.data');
      if (!doc || !doc.photo || !doc.photo.version || !doc.photo.data) return null;
      return { data: Buffer.from(doc.photo.data), type: doc.photo.type };
    });
  }

  // ------------------------------------------------------------------ sessoes

  createSession({ tokenHash, userId, expiresAt }) {
    return this._run(({ Session }) => Session.create({ tokenHash, userId, expiresAt }));
  }

  findSessionUser(tokenHash, now) {
    return this._run(async ({ Session, User }) => {
      const session = await Session.findOne({ tokenHash, expiresAt: { $gt: new Date(now) } }).lean();
      return session ? toUser(await User.findById(session.userId).lean()) : null;
    });
  }

  deleteSession(tokenHash) {
    return this._run(({ Session }) => Session.deleteOne({ tokenHash }));
  }

  deleteOtherSessions(userId, keepTokenHash) {
    return this._run(({ Session }) => Session.deleteMany({ userId, tokenHash: { $ne: keepTokenHash } }));
  }

  // ------------------------------------------------------------------ salas Ranqueadas

  createRoom({ code, ownerId, settings, expiresAt }) {
    return this._run(async ({ Room }) => {
      await Room.create({ code, ownerId, settings, expiresAt, players: [], epoch: 1 });
      return 1;
    });
  }

  deleteRoom(code, epoch) {
    return this._run(({ Room }) => Room.deleteOne({ code, epoch }));
  }

  /** Abre a sala para este servidor e tira a posse de qualquer outro. Vencida conta como inexistente. */
  claimRoom(code, now) {
    return this._run(async ({ Room, User }) => {
      const doc = await Room.findOneAndUpdate(
        { code: String(code), expiresAt: { $gt: new Date(now) } },
        { $inc: { epoch: 1 } },
        { returnDocument: 'after' },
      ).lean();
      if (!doc) return null;
      const users = await User.find({ _id: { $in: doc.players.map((p) => p.userId) } }).lean();
      const byId = new Map(users.map((u) => [String(u._id), toUser(u)]));
      return {
        code: doc.code,
        epoch: doc.epoch,
        ownerId: String(doc.ownerId),
        settings: doc.settings,
        started: doc.started,
        players: doc.players.map((p) => ({ user: byId.get(String(p.userId)) || { id: String(p.userId), username: '?', avatar: 0, photoVersion: 0 }, reserve: p.reserve, onTable: p.onTable })),
      };
    });
  }

  /** Grava a sala inteira de uma vez. Devolve false se outro servidor ja assumiu (ou se ela sumiu). */
  saveRoom(code, epoch, { settings, started, players, expiresAt }) {
    return this._run(async ({ Room }) => {
      const result = await Room.updateOne({ code, epoch }, { $set: { settings, started, players, expiresAt } });
      return result.matchedCount === 1;
    });
  }

  roomsOf(userId, now) {
    return this._run(async ({ Room }) => {
      const docs = await Room.find({ expiresAt: { $gt: new Date(now) }, $or: [{ ownerId: userId }, { 'players.userId': userId }] })
        .sort({ expiresAt: -1 })
        .limit(50)
        .lean();
      return docs.map((doc) => {
        const mine = doc.players.find((p) => String(p.userId) === userId);
        return { code: doc.code, isOwner: String(doc.ownerId) === userId, reserve: mine ? mine.reserve + mine.onTable : 0, expiresAt: doc.expiresAt.getTime() };
      });
    });
  }
}

module.exports = { MongoStore };
