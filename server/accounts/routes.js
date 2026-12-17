'use strict';

/** Rotas HTTP das contas. A sessao fica num cookie que o JavaScript da pagina nao le. */
const express = require('express');
const { AccountError, SESSION_MS, MAX_PHOTO_BYTES } = require('./Accounts');
const { UnavailableError } = require('../db/errors');
const { log } = require('../log');

const COOKIE = 'pdg_session';

function readToken(cookieHeader) {
  for (const part of String(cookieHeader || '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0 && part.slice(0, at).trim() === COOKIE) return part.slice(at + 1).trim();
  }
  return null;
}

function accountRoutes(accounts, { roomsOf = async () => [] } = {}) {
  const router = express.Router();
  // SameSite=Lax e corpo JSON obrigatorio impedem que outro site faca pedidos em nome da pessoa.
  const json = express.json({ limit: '4kb' });
  const cookieOptions = (req) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });

  const signIn = (req, res, { user, token }) => {
    res.cookie(COOKIE, token, { ...cookieOptions(req), maxAge: SESSION_MS });
    res.json({ user });
  };

  /** So passa quem entrou na conta. */
  const auth = async (req, _res, next) => {
    req.token = readToken(req.headers.cookie);
    req.user = await accounts.userFromToken(req.token);
    if (!req.user) throw new AccountError(401, 'NO_SESSION', 'Entre na sua conta primeiro.');
    next();
  };

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.get('/me', async (req, res) => {
    const user = await accounts.userFromToken(readToken(req.headers.cookie));
    res.json({ enabled: accounts.enabled, user });
  });
  router.post('/register', json, async (req, res) => signIn(req, res, await accounts.register(req.body || {}, req.ip)));
  router.post('/login', json, async (req, res) => signIn(req, res, await accounts.login(req.body || {}, req.ip)));
  router.post('/logout', async (req, res) => {
    await accounts.logout(readToken(req.headers.cookie));
    res.clearCookie(COOKIE, cookieOptions(req));
    res.json({ ok: true });
  });

  router.patch('/me', json, auth, async (req, res) => {
    res.json({ user: await accounts.setAvatar(req.user.id, (req.body || {}).avatar) });
  });
  router.post('/me/password', json, auth, async (req, res) => {
    await accounts.changePassword(req.user, req.token, req.body || {});
    res.json({ ok: true });
  });
  router.put('/me/photo', auth, express.raw({ type: () => true, limit: MAX_PHOTO_BYTES }), async (req, res) => {
    res.json({ user: await accounts.setPhoto(req.user.id, req.body) });
  });
  router.delete('/me/photo', auth, async (req, res) => {
    res.json({ user: await accounts.removePhoto(req.user.id) });
  });
  router.get('/my-rooms', auth, async (req, res) => {
    res.json({ rooms: await roomsOf(req.user.id) });
  });

  router.get('/photos/:id', async (req, res) => {
    const photo = await accounts.getPhoto(req.params.id);
    if (!photo) {
      res.status(404).end();
      return;
    }
    // O endereco muda a cada foto nova (?v=), entao o navegador pode guardar a atual.
    res.set({
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Type': photo.type,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    });
    res.send(photo.data);
  });

  router.use((_req, _res, next) => next(new AccountError(404, 'NOT_FOUND', 'Endereço não encontrado.')));

  // eslint-disable-next-line no-unused-vars
  router.use((error, _req, res, _next) => {
    if (error instanceof UnavailableError) log.warn('db.unavailable', { path: _req.path });
    let { status, code, message } = error;
    if (error.type === 'entity.too.large') {
      [status, code, message] = [413, 'TOO_BIG', 'O arquivo é grande demais.'];
    } else if (!(error instanceof AccountError) && !(error instanceof UnavailableError)) {
      if (status >= 400 && status < 500) {
        [code, message] = ['BAD_REQUEST', 'Pedido inválido.'];
      } else {
        log.error('http.error', error, { path: _req.path });
        [status, code, message] = [500, 'INTERNAL', 'Algo deu errado no servidor.'];
      }
    }
    res.status(status).json({ error: { code, message } });
  });

  return router;
}

module.exports = { accountRoutes, readToken, COOKIE };
