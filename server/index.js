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

const DIST_DIR = path.join(__dirname, '..', 'dist');

function createServer({ managerOptions = {}, distDir = DIST_DIR } = {}) {
  const app = express();
  app.disable('x-powered-by');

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
  const manager = new RoomManager(managerOptions);
  const { io } = attachSocketServer(httpServer, { manager, corsOrigin: process.env.CLIENT_ORIGIN || false });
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
    close() {
      manager.closeAll();
      return new Promise((resolve) => {
        io.close(() => resolve());
      });
    },
  };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3001;
  const server = createServer();
  server.listen(port).then((actual) => {
    console.log(`Poker da Galera rodando em http://localhost:${actual}`);
  });
  const shutdown = () => {
    server.close().then(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

module.exports = { createServer };
