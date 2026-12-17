'use strict';

/** Contas: criar, entrar, sair, perfil, senha e foto. Nao conhece HTTP; routes.js cuida disso. */
const crypto = require('crypto');
const { DuplicateError, UnavailableError } = require('../db/errors');
const { Limiter } = require('./limiter');
const { hashPassword, verifyPassword } = require('./passwords');
const { log } = require('../log');

const AVATAR_COUNT = 12;
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_PHOTO_BYTES = 400 * 1024; // o navegador ja manda recortada em 256 x 256
const MINUTE = 60 * 1000;

class AccountError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'AccountError';
    this.status = status;
    this.code = code;
  }
}

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

/** Descobre o tipo da imagem pelos primeiros bytes; o nome e o tipo declarado nao contam. */
function imageType(data) {
  if (!Buffer.isBuffer(data) || data.length < 12) return null;
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg';
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/** O que pode sair do servidor sobre uma conta. Nunca inclui o hash da senha. */
function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    avatar: user.avatar,
    photo: user.photoVersion ? `/api/photos/${user.id}?v=${user.photoVersion}` : null,
  };
}

function cleanAvatar(avatar) {
  if (!Number.isInteger(avatar) || avatar < 0 || avatar >= AVATAR_COUNT) throw new AccountError(400, 'BAD_AVATAR', 'Avatar inválido.');
  return avatar;
}

function checkNewPassword(password) {
  if (typeof password !== 'string' || password.length < 8) throw new AccountError(400, 'BAD_PASSWORD', 'A senha precisa ter pelo menos 8 caracteres.');
  if (password.length > 128) throw new AccountError(400, 'BAD_PASSWORD', 'A senha pode ter no máximo 128 caracteres.');
  return password;
}

class Accounts {
  constructor(store, { now = Date.now } = {}) {
    this.store = store; // null quando o banco nao foi configurado
    this.now = now;
    this.failures = new Limiter({ max: 10, windowMs: 15 * MINUTE, now }); // por usuario
    this.ipFailures = new Limiter({ max: 60, windowMs: 15 * MINUTE, now }); // por endereco
    this.signups = new Limiter({ max: 20, windowMs: 60 * MINUTE, now }); // por endereco
  }

  get enabled() {
    return Boolean(this.store);
  }

  _store() {
    if (!this.store) throw new UnavailableError('As contas não estão configuradas neste servidor. Dá para jogar no modo Casual.');
    return this.store;
  }

  async _openSession(user) {
    const token = crypto.randomBytes(32).toString('base64url');
    await this._store().createSession({ tokenHash: hashToken(token), userId: user.id, expiresAt: new Date(this.now() + SESSION_MS) });
    return { user: publicUser(user), token };
  }

  async register({ username, password, avatar = 0 }, ip = '') {
    const store = this._store();
    const name = typeof username === 'string' ? username.trim() : '';
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) {
      throw new AccountError(400, 'BAD_USERNAME', 'O usuário precisa ter de 3 a 16 caracteres: letras, números e "_".');
    }
    checkNewPassword(password);
    cleanAvatar(avatar);
    if (this.signups.blocked(ip)) {
      log.warn('account.signup_limited');
      throw new AccountError(429, 'TOO_MANY', 'Muitas contas criadas daqui. Tente de novo mais tarde.');
    }
    this.signups.hit(ip);
    const passwordHash = await hashPassword(password);
    try {
      const opened = await this._openSession(await store.createUser({ username: name, usernameKey: name.toLowerCase(), passwordHash, avatar }));
      log.info('account.created');
      return opened;
    } catch (error) {
      if (error instanceof DuplicateError) throw new AccountError(409, 'USERNAME_TAKEN', 'Esse nome de usuário já existe. Escolha outro.');
      throw error;
    }
  }

  async login({ username, password }, ip = '') {
    const store = this._store();
    const key = typeof username === 'string' ? username.trim().toLowerCase().slice(0, 64) : '';
    const secret = typeof password === 'string' ? password.slice(0, 128) : '';
    if (this.failures.blocked(key) || this.ipFailures.blocked(ip)) {
      log.warn('login.refused', { reason: 'too_many' });
      throw new AccountError(429, 'TOO_MANY', 'Muitas tentativas erradas. Espere 15 minutos e tente de novo.');
    }
    // Conta antes de conferir: pedidos simultaneos nao passam do limite.
    this.failures.hit(key);
    this.ipFailures.hit(ip);
    const user = await store.findUserByKey(key);
    // Sem conta, confere contra um hash qualquer: o tempo de resposta nao revela se o usuario existe.
    if (!this._dummy) this._dummy = await hashPassword(crypto.randomBytes(16).toString('hex'));
    const ok = await verifyPassword(secret, user ? user.passwordHash : this._dummy);
    if (!user || !ok) {
      log.info('login.refused', { reason: 'bad_credentials' });
      throw new AccountError(401, 'BAD_LOGIN', 'Usuário ou senha incorretos.');
    }
    this.failures.clear(key);
    log.info('login.ok');
    return this._openSession(user);
  }

  async logout(token) {
    if (this.store && token) await this.store.deleteSession(hashToken(token));
  }

  /** A conta dona do token, ou null (sem token, vencido ou invalido). */
  async userFromToken(token) {
    if (!this.store || !token) return null;
    const user = await this.store.findSessionUser(hashToken(token), this.now());
    return user ? publicUser(user) : null;
  }

  async setAvatar(userId, avatar) {
    return publicUser(await this._store().updateUser(userId, { avatar: cleanAvatar(avatar) }));
  }

  async changePassword(user, token, { current, next }) {
    const store = this._store();
    const key = user.username.toLowerCase();
    checkNewPassword(next);
    if (this.failures.blocked(key)) throw new AccountError(429, 'TOO_MANY', 'Muitas tentativas erradas. Espere 15 minutos e tente de novo.');
    this.failures.hit(key);
    const stored = await store.findUserByKey(key);
    if (!stored || !(await verifyPassword(typeof current === 'string' ? current.slice(0, 128) : '', stored.passwordHash))) {
      throw new AccountError(401, 'BAD_LOGIN', 'A senha atual não confere.');
    }
    this.failures.clear(key);
    await store.updateUser(user.id, { passwordHash: await hashPassword(next) });
    await store.deleteOtherSessions(user.id, hashToken(token)); // sai dos outros aparelhos
  }

  async setPhoto(userId, data) {
    if (Buffer.isBuffer(data) && data.length > MAX_PHOTO_BYTES) throw new AccountError(413, 'PHOTO_TOO_BIG', 'A foto é grande demais.');
    const type = imageType(data);
    if (!type) throw new AccountError(400, 'BAD_PHOTO', 'Esse arquivo não é uma imagem JPG, PNG ou WebP.');
    return publicUser(await this._store().setPhoto(userId, { data, type }));
  }

  async removePhoto(userId) {
    return publicUser(await this._store().setPhoto(userId, null));
  }

  async getPhoto(userId) {
    return this._store().getPhoto(String(userId));
  }
}

module.exports = { Accounts, AccountError, publicUser, SESSION_MS, MAX_PHOTO_BYTES };
