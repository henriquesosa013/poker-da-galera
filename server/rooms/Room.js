'use strict';

/**
 * Uma sala: membros (jogadores, bots e espectadores), configuracoes, o motor da partida e os
 * temporizadores (vez do jogador, bots, escolha de mostrar cartas, proxima mao, blinds).
 *
 * A sala nao conhece sockets. Ela emite:
 *  - 'events' (lista de eventos publicos da mesa, que disparam animacoes e sons);
 *  - 'update' (o estado mudou; a camada de rede envia a cada membro o resultado de viewFor).
 */
const crypto = require('crypto');
const { EventEmitter } = require('events');
const { PokerGame, GameError, DEFAULT_SETTINGS, MAX_SEATS, BETTING_PHASES } = require('../engine/PokerGame');
const { Drawing } = require('./Drawing');
const { decide, botDelay, BOT_NAMES } = require('../engine/botAI');

const MAX_SPECTATORS = 17;
const AVATAR_COUNT = 12;
const EMOJIS = ['😀', '😂', '😎', '😭', '😡', '👍', '👏', '🔥', '🎉', '🤔', '😱', '💰'];
const PRE_ACTIONS = ['check', 'checkfold', 'callany'];

const DEFAULT_PACING = {
  handPauseMs: 7500, // tempo para as animacoes do fim da mao antes da proxima
  revealMs: 6000, // tempo para escolher mostrar ou esconder as cartas
  botRevealMs: 900,
  rebuyWaitMs: 12000,
  lobbyReturnMs: 15000,
  preActionMs: 400,
  turnGraceMs: 500,
  emojiCooldownMs: 800,
};

class RoomError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'RoomError';
    this.code = code;
  }
}

function cleanName(name) {
  const text = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 16);
  if (!text) throw new RoomError('BAD_NAME', 'Escolha um nome');
  return text;
}

function cleanAvatar(avatar) {
  const n = Number(avatar);
  if (!Number.isInteger(n) || n < 0 || n >= AVATAR_COUNT) throw new RoomError('BAD_AVATAR', 'Avatar invalido');
  return n;
}

/** Valida e normaliza as configuracoes enviadas pelo host. */
function cleanSettings(current, patch) {
  const next = { ...current };
  const int = (key, min, max, label) => {
    if (patch[key] === undefined) return;
    const n = Number(patch[key]);
    if (!Number.isInteger(n) || n < min || n > max) {
      throw new RoomError('BAD_SETTING', `${label} deve estar entre ${min} e ${max}`);
    }
    next[key] = n;
  };
  int('startingChips', 100, 10000, 'Fichas iniciais');
  int('bigBlind', 5, 500, 'Big blind');
  int('turnTime', 15, 90, 'Tempo por jogada');
  int('blindIncreaseMinutes', 0, 60, 'Aumento de blinds');
  if (patch.allowRebuy !== undefined) next.allowRebuy = Boolean(patch.allowRebuy);
  // O small blind e sempre metade do big blind (como no Poker Night).
  next.smallBlind = Math.max(1, Math.floor(next.bigBlind / 2));
  if (next.bigBlind * 5 > next.startingChips) throw new RoomError('BAD_SETTING', 'Fichas iniciais baixas demais para esses blinds');
  return next;
}

class Room extends EventEmitter {
  constructor({ code, rng, deckFactory = null, now = Date.now, pacing = {}, botRng = Math.random } = {}) {
    super();
    this.code = code;
    this.now = now;
    this.botRng = botRng;
    this.pacing = { ...DEFAULT_PACING, ...pacing };
    this.settings = { ...DEFAULT_SETTINGS };
    this.game = new PokerGame({ settings: this.settings, rng, deckFactory, now });
    this.status = 'lobby'; // lobby | playing | gameOver
    this.members = new Map(); // id -> membro
    this.hostId = null;
    this.preActions = new Map(); // id -> 'check' | 'checkfold' | 'callany'
    this._timer = null;
    this._blindTimer = null;
    this._botCount = 0;
    this._lastEmoji = new Map();
    this.drawing = new Drawing();
    this.destroyed = false;
    this.createdAt = now();
  }

  // ------------------------------------------------------------------ membros

  /** Entra na sala. Devolve o membro (com o token privado de reconexao). */
  join({ name, avatar }, { spectate = false } = {}) {
    const humans = [...this.members.values()].filter((m) => !m.isBot);
    if (humans.length >= MAX_SEATS + MAX_SPECTATORS) throw new RoomError('ROOM_FULL', 'A sala esta cheia');
    const member = {
      id: `p_${crypto.randomBytes(5).toString('hex')}`,
      token: crypto.randomBytes(16).toString('hex'),
      name: cleanName(name),
      avatar: cleanAvatar(avatar),
      isBot: false,
      difficulty: null,
      connected: true,
      role: 'spectator',
    };
    this.members.set(member.id, member);
    if (!this.hostId) this.hostId = member.id;
    const seatsFree = this._seatedCount() < MAX_SEATS;
    if (!spectate && seatsFree && this.status === 'lobby') this._seat(member);
    this._emitEvent({ type: 'memberJoined', id: member.id, name: member.name, role: member.role });
    this._changed();
    return member;
  }

  /** Reconecta pelo token: devolve o mesmo membro (mesmo assento, mesmas cartas). */
  rejoin(token) {
    const member = [...this.members.values()].find((m) => !m.isBot && m.token === token);
    if (!member) throw new RoomError('NO_SESSION', 'Sessao nao encontrada nesta sala');
    member.connected = true;
    this._emitEvent({ type: 'memberReconnected', id: member.id });
    this._changed();
    return member;
  }

  setConnected(memberId, connected) {
    const member = this.members.get(memberId);
    if (!member || member.isBot) return;
    if (member.connected === connected) return;
    member.connected = connected;
    this._emitEvent({ type: connected ? 'memberReconnected' : 'memberDisconnected', id: memberId });
    this._changed();
  }

  _seat(member) {
    this.game.addPlayer({ id: member.id, name: member.name, avatar: member.avatar, isBot: member.isBot, difficulty: member.difficulty });
    member.role = 'player';
  }

  _seatedCount() {
    return [...this.members.values()].filter((m) => m.role === 'player').length;
  }

  /** Sai da sala de vez (ou e removido). Se era o host, o papel passa a outro humano. */
  leave(memberId, { kicked = false } = {}) {
    const member = this.members.get(memberId);
    if (!member) return;
    if (member.role === 'player') this.game.removePlayer(memberId);
    this.members.delete(memberId);
    this.preActions.delete(memberId);
    this._emitEvent({ type: 'memberLeft', id: memberId, kicked });
    if (this.hostId === memberId) {
      const next = [...this.members.values()].find((m) => !m.isBot);
      this.hostId = next ? next.id : null;
      if (next) this._emitEvent({ type: 'hostChanged', id: next.id });
    }
    this._changed();
  }

  /** Assiste sem jogar: levanta da mesa (se estava sentado). */
  spectate(memberId) {
    const member = this._member(memberId);
    if (member.role !== 'player') return;
    this.game.removePlayer(memberId);
    member.role = 'spectator';
    this.preActions.delete(memberId);
    this._changed();
  }

  /** JOIN TABLE: espectador senta numa cadeira livre. */
  sitDown(memberId) {
    const member = this._member(memberId);
    if (member.role === 'player') return;
    if (this._seatedCount() >= MAX_SEATS) throw new RoomError('TABLE_FULL', 'Nao ha lugar livre na mesa');
    this._seat(member);
    this._emitEvent({ type: 'memberSeated', id: member.id });
    this._changed();
    if (this.status === 'playing') this._kickstartIfWaiting();
  }

  // ------------------------------------------------------------------ host

  _requireHost(memberId) {
    if (memberId !== this.hostId) throw new RoomError('NOT_HOST', 'So o host pode fazer isso');
  }

  updateSettings(memberId, patch) {
    this._requireHost(memberId);
    if (this.status !== 'lobby') throw new RoomError('GAME_STARTED', 'As configuracoes so mudam antes de comecar');
    this.settings = cleanSettings(this.settings, patch || {});
    this.game.updateSettings(this.settings);
    this._changed();
  }

  addBot(memberId, difficulty = 'medium') {
    this._requireHost(memberId);
    if (this._seatedCount() >= MAX_SEATS) throw new RoomError('TABLE_FULL', 'Nao ha lugar livre na mesa');
    if (!['easy', 'medium', 'hard'].includes(difficulty)) throw new RoomError('BAD_DIFFICULTY', 'Dificuldade invalida');
    const usedNames = new Set([...this.members.values()].map((m) => m.name));
    const name = BOT_NAMES.find((n) => !usedNames.has(n)) || `Bot ${this._botCount + 1}`;
    this._botCount += 1;
    const usedAvatars = new Set([...this.members.values()].map((m) => m.avatar));
    let avatar = 0;
    while (usedAvatars.has(avatar) && avatar < AVATAR_COUNT - 1) avatar += 1;
    const bot = {
      id: `bot_${this._botCount}_${crypto.randomBytes(2).toString('hex')}`,
      token: null,
      name,
      avatar,
      isBot: true,
      difficulty,
      connected: true,
      role: 'spectator',
    };
    this.members.set(bot.id, bot);
    this._seat(bot);
    this._emitEvent({ type: 'memberJoined', id: bot.id, name: bot.name, role: 'player' });
    this._changed();
    if (this.status === 'playing') this._kickstartIfWaiting();
    return bot;
  }

  /** Remove um bot, um jogador ou um espectador. */
  removeMember(memberId, targetId) {
    this._requireHost(memberId);
    if (targetId === memberId) throw new RoomError('BAD_TARGET', 'Use "sair" para sair da sala');
    if (!this.members.has(targetId)) throw new RoomError('NO_SUCH_MEMBER', 'Jogador nao encontrado');
    this.leave(targetId, { kicked: true });
  }

  startGame(memberId) {
    this._requireHost(memberId);
    if (this.status !== 'lobby') throw new RoomError('ALREADY_STARTED', 'A partida ja comecou');
    const seated = [...this.members.values()].filter((m) => m.role === 'player');
    if (seated.length < 2) throw new RoomError('NOT_ENOUGH_PLAYERS', 'Sao necessarios pelo menos 2 jogadores');
    this.game.updateSettings(this.settings);
    this.status = 'playing';
    this._emitEvent({ type: 'gameStarted', drawRound: this.drawing.clear() });
    this._startBlindTimer();
    this._nextHand();
  }

  /** Volta ao lobby da mesa depois da tela de vencedor. */
  backToLobby(memberId = null) {
    if (memberId !== null) this._requireHost(memberId);
    if (this.status !== 'gameOver') return;
    this._clearTimer();
    this.game.resetToLobby();
    this.status = 'lobby';
    this.preActions.clear();
    this._emitEvent({ type: 'backToLobby' });
    this._changed();
  }

  // ------------------------------------------------------------------ acoes dos jogadores

  playerAction(memberId, action) {
    const member = this._member(memberId);
    if (member.role !== 'player' || this.status !== 'playing') throw new GameError('NOT_IN_HAND', 'Voce nao esta jogando');
    this.preActions.delete(memberId);
    this.game.act(memberId, action);
    this._afterEngineChange();
  }

  showOrMuck(memberId, show) {
    this._member(memberId);
    this.game.showOrMuck(memberId, Boolean(show));
    this._afterEngineChange();
  }

  setPreAction(memberId, preAction) {
    const member = this._member(memberId);
    if (member.role !== 'player') return;
    if (preAction === null || preAction === undefined || preAction === '') {
      this.preActions.delete(memberId);
    } else if (PRE_ACTIONS.includes(preAction)) {
      this.preActions.set(memberId, preAction);
    } else {
      throw new RoomError('BAD_PRE_ACTION', 'Pre-acao invalida');
    }
    this._changed();
  }

  sitOut(memberId, value) {
    const member = this._member(memberId);
    if (member.role !== 'player') throw new RoomError('NOT_SEATED', 'Voce nao esta sentado');
    this.game.setSitOut(memberId, Boolean(value));
    this._afterEngineChange();
    if (!value && this.status === 'playing') this._kickstartIfWaiting();
  }

  rebuy(memberId) {
    const member = this._member(memberId);
    if (member.role !== 'player') throw new RoomError('NOT_SEATED', 'Voce nao esta sentado');
    this.game.rebuy(memberId);
    this._afterEngineChange();
  }

  /** Lapis: acrescenta pontos a um traco e avisa a sala ('draw'). So para quem esta sentado. */
  draw(memberId, stroke, points) {
    const member = this._member(memberId);
    if (member.role !== 'player') throw new RoomError('NOT_SEATED', 'Sente na mesa para desenhar');
    const added = this.drawing.add(memberId, stroke, points);
    if (!added) throw new RoomError('BAD_DRAWING', 'So da para desenhar na mesa');
    if (added.full) throw new RoomError('DRAWING_FULL', 'O lápis acabou por esta mão. Na próxima ele volta!');
    this.lastActivity = this.now();
    this.emit('draw', added);
  }

  emoji(memberId, emoji) {
    this._member(memberId);
    if (!EMOJIS.includes(emoji)) throw new RoomError('BAD_EMOJI', 'Emoji invalido');
    const last = this._lastEmoji.get(memberId) || 0;
    if (this.now() - last < this.pacing.emojiCooldownMs) return;
    this._lastEmoji.set(memberId, this.now());
    this._emitEvent({ type: 'emoji', playerId: memberId, emoji });
    this.emit('update');
  }

  // ------------------------------------------------------------------ visao de cada membro

  /** Tudo que `memberId` pode ver. As cartas dos outros nunca aparecem antes do showdown. */
  viewFor(memberId) {
    const member = this.members.get(memberId) || null;
    const isPlayer = member && member.role === 'player';
    return {
      serverTime: this.now(),
      room: {
        code: this.code,
        status: this.status,
        mode: 'CASUAL',
        hostId: this.hostId,
        settings: { ...this.settings },
      },
      me: member
        ? {
            id: member.id,
            role: member.role,
            isHost: member.id === this.hostId,
            preAction: this.preActions.get(member.id) || null,
          }
        : null,
      members: [...this.members.values()].map((m) => ({
        id: m.id,
        name: m.name,
        avatar: m.avatar,
        isBot: m.isBot,
        difficulty: m.difficulty,
        connected: m.connected,
        role: m.role,
        isHost: m.id === this.hostId,
      })),
      table: this.game.snapshot(isPlayer ? memberId : null),
    };
  }

  // ------------------------------------------------------------------ andamento da partida

  _member(memberId) {
    const member = this.members.get(memberId);
    if (!member) throw new RoomError('NO_SUCH_MEMBER', 'Voce nao esta nesta sala');
    return member;
  }

  _nextHand({ final = false } = {}) {
    if (this.destroyed || this.status !== 'playing') return;
    const outcome = this.game.nextHand({ final });
    this.preActions.clear();
    if (outcome.status === 'gameOver') this.status = 'gameOver';
    this._pendingOutcome = outcome.status;
    this._afterEngineChange();
  }

  /** Se a partida estava parada esperando jogadores, tenta seguir. */
  _kickstartIfWaiting() {
    if (this._pendingOutcome === 'waitingPlayers' && this.game.phase === 'handOver') this._nextHand();
    if (this._pendingOutcome === 'waitingPlayers' && this.game.phase === 'waiting') this._nextHand();
  }

  _afterEngineChange() {
    this.lastActivity = this.now();
    const events = this.game.drainEvents();
    // A mao acabou: a mesa e limpa. O numero da rodada diz aos clientes quais tracos apagar.
    for (const event of events) if (event.type === 'handEnded') event.drawRound = this.drawing.clear();
    if (events.length) this.emit('events', events);
    this.emit('update');
    this._schedule();
  }

  _clearTimer() {
    if (this._timer) clearTimeout(this._timer);
    this._timer = null;
  }

  _later(ms, fn) {
    this._clearTimer();
    const handNumber = this.game.handNumber;
    const phase = this.game.phase;
    const toActId = this.game.toActId;
    this._timer = setTimeout(() => {
      this._timer = null;
      if (this.destroyed) return;
      // Descarta o gatilho se a mesa ja andou desde que ele foi agendado.
      if (this.game.handNumber !== handNumber || this.game.phase !== phase || this.game.toActId !== toActId) return;
      try {
        fn();
      } catch (error) {
        if (!(error instanceof GameError)) console.error('[sala]', this.code, error);
        this._afterEngineChange();
      }
    }, Math.max(0, ms));
    if (this._timer.unref) this._timer.unref();
  }

  _schedule() {
    this._clearTimer();
    if (this.destroyed) return;
    const game = this.game;

    if (this.status === 'gameOver') {
      this._timer = setTimeout(() => this.backToLobby(), this.pacing.lobbyReturnMs);
      if (this._timer.unref) this._timer.unref();
      this._stopBlindTimer();
      return;
    }
    if (this.status !== 'playing') return;

    if (BETTING_PHASES.includes(game.phase) && game.toActId) {
      const id = game.toActId;
      const member = this.members.get(id);
      if (member && member.isBot) {
        this._later(botDelay(this.botRng), () => {
          const action = decide(game, id, { difficulty: member.difficulty || 'medium', rng: this.botRng });
          try {
            game.act(id, action);
          } catch (error) {
            // Rede de seguranca: nunca travar a mesa por causa de um bot.
            const legal = game.getLegalActions(id);
            game.act(id, legal && legal.canCheck ? { type: 'check' } : { type: 'fold' });
          }
          this._afterEngineChange();
        });
        return;
      }
      const pre = this.preActions.get(id);
      if (pre) {
        this._later(this.pacing.preActionMs, () => this._applyPreAction(id, pre));
        return;
      }
      const left = (game.turnDeadline || this.now()) - this.now();
      this._later(left + this.pacing.turnGraceMs, () => {
        game.handleTimeout();
        this._emitEvent({ type: 'turnTimedOut', playerId: id });
        this._afterEngineChange();
      });
      return;
    }

    if (game.phase === 'showdown') {
      const pendingBots = game.pendingReveal.filter((id) => (this.members.get(id) || {}).isBot);
      if (pendingBots.length) {
        this._later(this.pacing.botRevealMs, () => {
          for (const id of pendingBots) if (game.pendingReveal.includes(id)) game.showOrMuck(id, false);
          this._afterEngineChange();
        });
      } else {
        this._later(this.pacing.revealMs, () => {
          game.skipReveals();
          this._afterEngineChange();
        });
      }
      return;
    }

    if (game.phase === 'handOver' || game.phase === 'waiting') {
      if (this._pendingOutcome === 'waitingRebuy') {
        this._later(this.pacing.rebuyWaitMs, () => this._nextHand({ final: true }));
      } else if (this._pendingOutcome === 'waitingPlayers') {
        // Fica parado ate alguem voltar do sit out ou sentar (ver _kickstartIfWaiting).
      } else {
        this._later(this.pacing.handPauseMs, () => this._nextHand());
      }
    }
  }

  _applyPreAction(id, pre) {
    this.preActions.delete(id);
    const game = this.game;
    const legal = game.getLegalActions(id);
    if (!legal) return;
    let action = null;
    if (pre === 'check') action = legal.canCheck ? { type: 'check' } : null;
    if (pre === 'checkfold') action = legal.canCheck ? { type: 'check' } : { type: 'fold' };
    if (pre === 'callany') action = legal.canCheck ? { type: 'check' } : { type: 'call' };
    if (action) game.act(id, action);
    this._afterEngineChange();
  }

  _startBlindTimer() {
    this._stopBlindTimer();
    const minutes = this.settings.blindIncreaseMinutes;
    if (!minutes) return;
    this._blindTimer = setInterval(() => {
      this.game.queueBlindIncrease();
      this._emitEvent({ type: 'blindsIncreaseQueued' });
      this.emit('update');
    }, minutes * 60000);
    if (this._blindTimer.unref) this._blindTimer.unref();
  }

  _stopBlindTimer() {
    if (this._blindTimer) clearInterval(this._blindTimer);
    this._blindTimer = null;
  }

  _emitEvent(event) {
    this.emit('events', [{ seq: 0, ...event }]);
  }

  _changed() {
    this.lastActivity = this.now();
    this.emit('update');
  }

  humanCount() {
    return [...this.members.values()].filter((m) => !m.isBot).length;
  }

  connectedHumanCount() {
    return [...this.members.values()].filter((m) => !m.isBot && m.connected).length;
  }

  destroy() {
    this.destroyed = true;
    this._clearTimer();
    this._stopBlindTimer();
    this.removeAllListeners();
  }
}

module.exports = { Room, RoomError, EMOJIS, AVATAR_COUNT, MAX_SPECTATORS };
