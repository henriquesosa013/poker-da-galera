'use strict';

/**
 * Servidor do Poker da Galera: Express serve o front-end compilado (dist/) e o Socket.IO
 * cuida da partida em tempo real. Um unico processo, pronto para um unico servico no Render.
 */
const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const { attachSocketServer } = require('./net/socketServer');
const { RoomManager } = require('./rooms/RoomManager');
const { Accounts } = require('./accounts/Accounts');
const { accountRoutes } = require('./accounts/routes');

const DIST_DIR = path.join(__dirname, '..', 'dist');

/** store: acesso ao banco (mongoStore.js), ou null para rodar so com o modo Casual. */
function createServer({ managerOptions = {}, distDir = DIST_DIR, store = null } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // o Render fica na frente: e ele que informa o https e o endereco de quem acessa

  const accounts = new Accounts(store);
  const manager = new RoomManager({ ...managerOptions, store });
  app.use('/api', accountRoutes(accounts, { roomsOf: (userId) => manager.roomsOf(userId) }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true, rooms: manager.rooms.size });
  });

  const hasClient = fs.existsSync(path.join(distDir, 'index.html'));
  if (hasClient) {
    app.use(express.static(distDir, { index: false, maxAge: '1h' }));
    // /sala/ABC123 e qualquer outra rota de pagina abrem o app (roteamento no cliente).
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.status(200).send('Poker da Galera: o front-end ainda nao foi compilado. Rode "npm run build" ou use "npm run dev".');
    });
  }

  const httpServer = http.createServer(app);
  const { io } = attachSocketServer(httpServer, { manager, accounts, corsOrigin: process.env.CLIENT_ORIGIN || false });
  manager.startSweeper();

  return {
    app,
    httpServer,
    io,
    manager,
    listen(port = 0) {
      return new Promise((resolve) => {
        httpServer.listen(port, () => resolve(httpServer.address().port));
      });
    },
    /** Grava o que falta, encerra as conexoes e so entao termina. */
    async close() {
      await manager.closeAll();
      await new Promise((resolve) => {
        io.close(() => resolve());
        httpServer.closeAllConnections(); // conexoes ociosas do navegador segurariam o encerramento
      });
      if (store) await store.close();
    },
  };
}

/** Escolhe o banco pelas variaveis de ambiente. Sem MONGODB_URI, o jogo roda sem contas. */
function openStore(env = process.env) {
  if (env.MONGODB_URI) {
    const { MongoStore } = require('./db/mongoStore');
    return new MongoStore(env.MONGODB_URI);
  }
  if (env.MEMORY_DB === '1' && env.NODE_ENV !== 'production') {
    const { MemoryStore } = require('./db/memoryStore');
    console.log('[banco] em memoria, so para desenvolvimento: as contas somem quando o servidor parar');
    return new MemoryStore();
  }
  console.log('[banco] MONGODB_URI nao definida: sem contas, so o modo Casual');
  return null;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3001;
  const store = openStore();
  const server = createServer({ store });
  if (store) store.connect();
  server.listen(port).then((actual) => {
    console.log(`Poker da Galera rodando em http://localhost:${actual}`);
  });
  const shutdown = () => {
    setTimeout(() => process.exit(1), 8000).unref(); // banco sem resposta nao pode travar o encerramento
    server.close().then(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

module.exports = { createServer };
