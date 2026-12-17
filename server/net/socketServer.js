'use strict';

/**
 * Liga o Socket.IO as salas. Toda mensagem do cliente e validada aqui e de novo no motor;
 * o cliente nunca decide nada: so envia pedidos e recebe estado (room:state) e eventos (game:event).
 */
const { Server } = require('socket.io');
const { RoomManager } = require('../rooms/RoomManager');
const { RoomError } = require('../rooms/Room');
const { GameError } = require('../engine/PokerGame');
const { UnavailableError } = require('../db/errors');
const { readToken } = require('../accounts/routes');
const { log } = require('../log');

const MAX_PAYLOAD_BYTES = 4096;
const RATE_LIMIT = { windowMs: 1000, max: 40 };

function attachSocketServer(httpServer, { manager = new RoomManager(), accounts = null, corsOrigin = false } = {}) {
  const io = new Server(httpServer, {
    cors: corsOrigin ? { origin: corsOrigin } : undefined,
    maxHttpBufferSize: MAX_PAYLOAD_BYTES,
    serveClient: false,
  });

  // Quem esta logado chega identificado pelo cookie da conexao. Sem conta (ou sem banco), e convidado.
  io.use(async (socket, next) => {
    socket.data.user = null;
    try {
      if (accounts) socket.data.user = await accounts.userFromToken(readToken(socket.handshake.headers.cookie));
    } catch (error) {
      if (!(error instanceof UnavailableError)) log.error('socket.auth_error', error);
    }
    next();
  });

  const bound = new WeakSet();

  /** Liga uma sala nova aos sockets: eventos publicos para todos, estado personalizado para cada um. */
  function bindRoom(room) {
    if (bound.has(room)) return;
    bound.add(room);
    room.sockets = new Map(); // memberId -> socketId
    let queued = false;

    room.on('events', (events) => {
      for (const event of events) io.to(`room:${room.code}`).emit('game:event', event);
      for (const event of events) {
        if (event.type === 'memberLeft' && event.kicked) {
          const socketId = room.sockets.get(event.id);
          if (socketId) {
            io.to(socketId).emit('room:kicked', { message: 'O host removeu voce da sala.' });
            const target = io.sockets.sockets.get(socketId);
            if (target) {
              target.leave(`room:${room.code}`);
              target.data.memberId = null;
              target.data.roomCode = null;
            }
            room.sockets.delete(event.id);
          }
        }
      }
    });

    // O lapis vai direto, fora da fila de animacoes. Quem desenhou ja ve o proprio traco.
    room.on('draw', (stroke) => {
      const author = room.sockets.get(stroke.by);
      const target = io.to(`room:${room.code}`);
      (author ? target.except(author) : target).emit('table:draw', stroke);
    });

    room.on('erase', (erased) => io.to(`room:${room.code}`).emit('table:erase', erased));

    room.on('update', () => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        if (room.destroyed) return;
        for (const [memberId, socketId] of room.sockets) {
          if (room.members.has(memberId)) io.to(socketId).emit('room:state', room.viewFor(memberId));
        }
      });
    });
  }

  function attach(socket, room, member) {
    bindRoom(room);
    socket.data.roomCode = room.code;
    socket.data.memberId = member.id;
    socket.join(`room:${room.code}`);
    const previous = io.sockets.sockets.get(room.sockets.get(member.id));
    if (previous && previous !== socket) {
      // O mesmo lugar foi aberto em outra aba ou aparelho: a conexao antiga solta a sala.
      previous.leave(`room:${room.code}`);
      previous.data.roomCode = null;
      previous.data.memberId = null;
      previous.emit('room:replaced', { message: 'Você abriu esta sala em outro lugar.' });
    }
    room.sockets.set(member.id, socket.id);
    socket.emit('table:drawing', room.drawing.snapshot());
  }

  function ctx(socket) {
    const room = manager.get(socket.data.roomCode);
    const memberId = socket.data.memberId;
    if (!room || !memberId || !room.members.has(memberId)) {
      throw new RoomError('NOT_IN_ROOM', 'Voce nao esta em uma sala');
    }
    return { room, memberId };
  }

  function text(value, max = 40) {
    return typeof value === 'string' ? value.slice(0, max) : '';
  }

  io.on('connection', (socket) => {
    let windowStart = Date.now();
    let count = 0;
    const allowed = () => {
      const now = Date.now();
      if (now - windowStart > RATE_LIMIT.windowMs) {
        windowStart = now;
        count = 0;
      }
      count += 1;
      return count <= RATE_LIMIT.max;
    };

    /** Registra um pedido do cliente: valida, executa, responde com { ok } ou { ok:false, error }. */
    const on = (name, handler) => {
      socket.on(name, (payload, ack) => {
        const reply = typeof ack === 'function' ? ack : typeof payload === 'function' ? payload : () => {};
        const data = typeof payload === 'object' && payload !== null ? payload : {};
        const fail = (error) => {
          if (error instanceof RoomError || error instanceof GameError || error instanceof UnavailableError) {
            reply({ ok: false, error: { code: error.code, message: error.message } });
          } else {
            log.error('socket.error', error, { request: name });
            reply({ ok: false, error: { code: 'INTERNAL', message: 'Algo deu errado no servidor' } });
          }
        };
        try {
          if (!allowed()) throw new RoomError('RATE_LIMIT', 'Calma, voce esta enviando coisas demais');
          const result = handler(data);
          if (result instanceof Promise) result.then((value) => reply({ ok: true, ...value }), fail);
          else reply({ ok: true, ...result });
        } catch (error) {
          fail(error);
        }
      });
    };

    const leaveCurrent = () => {
      const room = manager.get(socket.data.roomCode);
      const memberId = socket.data.memberId;
      if (room && memberId && room.members.has(memberId)) {
        room.sockets.delete(memberId);
        room.leave(memberId);
        manager.collectIfEmpty(room);
      }
      if (socket.data.roomCode) socket.leave(`room:${socket.data.roomCode}`);
      socket.data.roomCode = null;
      socket.data.memberId = null;
    };

    const profile = ({ name, avatar }) => ({ name: text(name, 40), avatar, user: socket.data.user });

    /** Entrar pode depender do banco (sala guardada). Nesse meio tempo, nao aceita outro pedido de entrada. */
    const entering = async (fn) => {
      if (socket.data.entering) throw new RoomError('BUSY', 'Calma, já estamos entrando na sala');
      socket.data.entering = true;
      try {
        return await fn();
      } finally {
        socket.data.entering = false;
      }
    };
    const stillHere = () => {
      if (!socket.connected) throw new RoomError('GONE', 'A conexão caiu');
    };

    on('room:create', (data) => {
      leaveCurrent();
      const { room, member } = manager.create(profile(data));
      attach(socket, room, member);
      room.emit('update');
      return { code: room.code, memberId: member.id, token: member.token };
    });

    on('room:join', (data) =>
      entering(async () => {
        await manager.open(text(data.code, 12));
        stillHere();
        leaveCurrent();
        const { room, member } = manager.join(text(data.code, 12), profile(data), { spectate: Boolean(data.spectate) });
        attach(socket, room, member);
        room.emit('update');
        return { code: room.code, memberId: member.id, token: member.token };
      }),
    );

    on('room:rejoin', ({ code, token }) => {
      const { room, member } = manager.rejoin(text(code, 12), text(token, 64));
      attach(socket, room, member);
      room.emit('update');
      return { code: room.code, memberId: member.id, token: member.token };
    });

    on('room:leave', () => {
      leaveCurrent();
    });

    on('room:settings', ({ patch }) => {
      const { room, memberId } = ctx(socket);
      room.updateSettings(memberId, patch && typeof patch === 'object' ? patch : {});
    });
    on('room:mode', async ({ mode }) => {
      const { room, memberId } = ctx(socket);
      await manager.setMode(room, memberId, text(mode, 10));
    });
    on('room:addBot', ({ difficulty }) => {
      const { room, memberId } = ctx(socket);
      room.addBot(memberId, text(difficulty, 10) || 'medium');
    });
    on('room:removeMember', ({ id }) => {
      const { room, memberId } = ctx(socket);
      room.removeMember(memberId, text(id, 40));
    });
    on('room:start', async () => {
      const { room, memberId } = ctx(socket);
      await manager.start(room, memberId);
    });
    on('room:backToLobby', () => {
      const { room, memberId } = ctx(socket);
      room.backToLobby(memberId);
    });
    on('room:spectate', () => {
      const { room, memberId } = ctx(socket);
      room.spectate(memberId);
    });
    on('room:sitDown', () => {
      const { room, memberId } = ctx(socket);
      room.sitDown(memberId);
    });

    on('player:sitOut', ({ value }) => {
      const { room, memberId } = ctx(socket);
      room.sitOut(memberId, Boolean(value));
    });
    on('player:rebuy', () => {
      const { room, memberId } = ctx(socket);
      room.rebuy(memberId);
    });

    on('game:action', ({ type, amount }) => {
      const { room, memberId } = ctx(socket);
      room.playerAction(memberId, { type: text(type, 10), amount: typeof amount === 'number' ? amount : undefined });
    });
    on('game:show', ({ show }) => {
      const { room, memberId } = ctx(socket);
      room.showOrMuck(memberId, Boolean(show));
    });
    on('game:preAction', ({ value }) => {
      const { room, memberId } = ctx(socket);
      room.setPreAction(memberId, typeof value === 'string' ? value : null);
    });
    on('table:draw', ({ stroke, points }) => {
      const { room, memberId } = ctx(socket);
      room.draw(memberId, stroke, points);
    });
    on('table:erase', ({ points }) => {
      const { room, memberId } = ctx(socket);
      room.erase(memberId, points);
    });
    on('game:emoji', ({ emoji }) => {
      const { room, memberId } = ctx(socket);
      room.emoji(memberId, text(emoji, 8));
    });

    socket.on('disconnect', () => {
      const room = manager.get(socket.data.roomCode);
      const memberId = socket.data.memberId;
      if (!room || !memberId) return;
      // So marca como desconectado se este socket ainda e o dono do assento (nao foi trocado por reconexao).
      if (room.sockets && room.sockets.get(memberId) === socket.id) {
        room.sockets.delete(memberId);
        room.setConnected(memberId, false);
      }
    });
  });

  return { io, manager };
}

module.exports = { attachSocketServer };
