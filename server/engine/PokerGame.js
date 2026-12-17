'use strict';

/**
 * Motor de uma partida de Texas Hold'em. Classe pura: nao depende de Socket.IO, Express nem de
 * temporizadores. Aleatoriedade (`rng`) e relogio (`now`) entram por parametro, entao os testes
 * sao deterministicos. Toda validacao de regra acontece aqui, antes de qualquer mudanca de estado.
 *
 * Fluxo: addPlayer -> startHand -> act (varias vezes) -> [showOrMuck] -> handEnded -> nextHand ...
 * O que acontece na mesa sai como eventos (drainEvents), que a camada de salas envia aos clientes.
 */
const { newShuffledDeck, secureRng } = require('./cards');
const { evaluate } = require('./handEvaluator');
const { buildPots } = require('./pots');

const MAX_SEATS = 8;

const DEFAULT_SETTINGS = {
  startingChips: 1000,
  smallBlind: 10,
  bigBlind: 20,
  turnTime: 30, // segundos
  blindIncreaseMinutes: 0, // 0 = desligado
  allowRebuy: false,
};

class GameError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'GameError';
    this.code = code;
  }
}

const BETTING_PHASES = ['preflop', 'flop', 'turn', 'river'];

class PokerGame {
  constructor({ settings = {}, rng = secureRng, deckFactory = null, now = Date.now } = {}) {
    this.settings = { ...DEFAULT_SETTINGS, ...settings };
    this.rng = rng;
    this.deckFactory = deckFactory || (() => newShuffledDeck(this.rng));
    this.now = now;

    this.players = [];
    this.phase = 'waiting'; // waiting | preflop | flop | turn | river | showdown | handOver | gameOver
    this.handNumber = 0;
    this.dealerSeat = null;
    this.sbId = null;
    this.bbId = null;
    this.community = [];
    this.deck = [];
    this.currentBet = 0;
    this.minRaise = this.settings.bigBlind;
    this.toActId = null;
    this.turnDeadline = null;
    this.result = null;
    this.pendingReveal = []; // quem escolhe agora mostrar ou esconder (no showdown, um perdedor por vez)
    this.revealQueue = []; // perdedores que ainda vao escolher, na ordem a esquerda do dealer
    this._pendingShowdown = null; // resultado guardado ate os perdedores escolherem
    this.blindLevel = 0;
    this.blinds = { sb: this.settings.smallBlind, bb: this.settings.bigBlind };
    this.pendingBlindIncrease = false;
    this.eliminated = [];
    this.gameResult = null;
    this.events = [];
    this._eventSeq = 0;
  }

  // ------------------------------------------------------------------ jogadores

  /** Senta um jogador. Entra na proxima mao se houver uma em andamento. */
  addPlayer({ id, name, avatar = 0, isBot = false, difficulty = null }, seat = null) {
    if (this.players.some((p) => p.id === id)) throw new GameError('ALREADY_SEATED', 'Jogador ja esta na mesa');
    if (this.players.filter((p) => !p.leaving).length >= MAX_SEATS) throw new GameError('TABLE_FULL', 'A mesa esta cheia');
    let chosen = seat;
    if (chosen === null || chosen === undefined) {
      for (let s = 0; s < MAX_SEATS; s += 1) {
        if (!this.players.some((p) => p.seat === s)) {
          chosen = s;
          break;
        }
      }
    }
    if (this.players.some((p) => p.seat === chosen)) throw new GameError('SEAT_TAKEN', 'Assento ocupado');
    const player = {
      id,
      name,
      avatar,
      isBot,
      difficulty,
      seat: chosen,
      chips: this.settings.startingChips,
      hole: [],
      bet: 0,
      totalBet: 0,
      folded: false,
      allIn: false,
      inHand: false,
      sittingOut: false,
      busted: false,
      leaving: false,
      shown: false,
      needsToAct: false,
      canRaise: true,
      lastAction: null,
      handStartChips: this.settings.startingChips,
    };
    this.players.push(player);
    this._emit({ type: 'playerSeated', playerId: id, seat: chosen });
    return player;
  }

  getPlayer(id) {
    return this.players.find((p) => p.id === id) || null;
  }

  /** Tira um jogador da mesa. Se estiver numa mao em andamento, e tratado como fold. */
  removePlayer(id) {
    const player = this.getPlayer(id);
    if (!player) return false;
    const handRunning = BETTING_PHASES.includes(this.phase) || this.phase === 'showdown';
    if (this.revealQueue.includes(id)) {
      // Saiu esperando a vez de mostrar: esconde as cartas e sai da fila.
      this.revealQueue = this.revealQueue.filter((x) => x !== id);
      this._emit({ type: 'cardsMucked', playerId: id });
    }
    if (player.inHand && handRunning) {
      player.leaving = true;
      if (BETTING_PHASES.includes(this.phase) && !player.folded) {
        const wasTurn = this.toActId === id;
        player.folded = true;
        player.needsToAct = false;
        player.lastAction = { type: 'fold', amount: 0 };
        this._emit({ type: 'playerFolded', playerId: id, reason: 'left' });
        if (wasTurn) this._afterAction(player);
        else this._checkRoundState();
      }
      this._emit({ type: 'playerLeft', playerId: id });
      return true;
    }
    this.players = this.players.filter((p) => p.id !== id);
    this.pendingReveal = this.pendingReveal.filter((x) => x !== id);
    this._emit({ type: 'playerLeft', playerId: id });
    return true;
  }

  /** Sai por uma mao (ou volta). Vale a partir da proxima mao. */
  setSitOut(id, value) {
    const player = this.getPlayer(id);
    if (!player) throw new GameError('NO_SUCH_PLAYER', 'Jogador nao encontrado');
    player.sittingOut = Boolean(value);
    this._emit({ type: 'playerSitOut', playerId: id, sittingOut: player.sittingOut });
  }

  /** Recompra de fichas para quem ficou sem nada, entre duas maos. */
  rebuy(id) {
    const player = this.getPlayer(id);
    if (!player) throw new GameError('NO_SUCH_PLAYER', 'Jogador nao encontrado');
    if (!this.settings.allowRebuy) throw new GameError('REBUY_DISABLED', 'Rebuy nao permitido nesta mesa');
    if (player.chips > 0) throw new GameError('STILL_HAS_CHIPS', 'Voce ainda tem fichas');
    if (BETTING_PHASES.includes(this.phase) || this.phase === 'showdown') {
      throw new GameError('HAND_IN_PROGRESS', 'Espere a mao terminar');
    }
    player.chips = this.settings.startingChips;
    player.busted = false;
    player.sittingOut = false;
    this.eliminated = this.eliminated.filter((e) => e.id !== id);
    this._emit({ type: 'playerRebought', playerId: id, chips: player.chips });
  }

  /** Atualiza configuracoes (so antes da primeira mao). */
  updateSettings(patch) {
    if (this.handNumber > 0) throw new GameError('GAME_STARTED', 'A partida ja comecou');
    this.settings = { ...this.settings, ...patch };
    this.blinds = { sb: this.settings.smallBlind, bb: this.settings.bigBlind };
    this.minRaise = this.settings.bigBlind;
    for (const p of this.players) {
      p.chips = this.settings.startingChips;
      p.handStartChips = this.settings.startingChips;
    }
  }

  /** O relogio de blinds pede um aumento; ele vale a partir da proxima mao. */
  queueBlindIncrease() {
    this.pendingBlindIncrease = true;
  }

  // ------------------------------------------------------------------ inicio da mao

  /** Comeca uma nova mao. Devolve false se nao ha jogadores suficientes com fichas. */
  startHand() {
    if (!['waiting', 'handOver'].includes(this.phase)) {
      throw new GameError('HAND_IN_PROGRESS', 'Ja existe uma mao em andamento');
    }
    this.players = this.players.filter((p) => !p.leaving);

    if (this.pendingBlindIncrease) {
      this.pendingBlindIncrease = false;
      this.blindLevel += 1;
      this.blinds = { sb: this.blinds.sb * 2, bb: this.blinds.bb * 2 };
      this._emit({ type: 'blindsIncreased', level: this.blindLevel, blinds: { ...this.blinds } });
    }

    const eligible = this.players.filter((p) => p.chips > 0 && !p.sittingOut);
    if (eligible.length < 2) return false;

    this.handNumber += 1;
    for (const p of this.players) {
      p.hole = [];
      p.bet = 0;
      p.totalBet = 0;
      p.folded = false;
      p.allIn = false;
      p.shown = false;
      p.needsToAct = false;
      p.canRaise = true;
      p.lastAction = null;
      p.inHand = eligible.includes(p);
      p.handStartChips = p.chips;
    }
    this.community = [];
    this.result = null;
    this.pendingReveal = []; // quem escolhe agora mostrar ou esconder (no showdown, um perdedor por vez)
    this.revealQueue = []; // perdedores que ainda vao escolher, na ordem a esquerda do dealer
    this._pendingShowdown = null; // resultado guardado ate os perdedores escolherem
    this.currentBet = 0;
    this.minRaise = this.blinds.bb;
    this.toActId = null;
    this.turnDeadline = null;

    // Botao do dealer: proximo jogador elegivel depois do botao anterior.
    const dealer = this._nextSeated(eligible, this.dealerSeat);
    this.dealerSeat = dealer.seat;
    const order = this._orderFrom(eligible, dealer.seat); // dealer primeiro
    const headsUp = eligible.length === 2;
    const sbPlayer = headsUp ? order[0] : order[1];
    const bbPlayer = headsUp ? order[1] : order[2];
    this.sbId = sbPlayer.id;
    this.bbId = bbPlayer.id;

    this.deck = this.deckFactory();
    this.phase = 'preflop';

    this._postBlind(sbPlayer, this.blinds.sb);
    this._postBlind(bbPlayer, this.blinds.bb);
    this.currentBet = Math.max(sbPlayer.bet, bbPlayer.bet);

    this._emit({
      type: 'handStarted',
      handNumber: this.handNumber,
      dealerId: dealer.id,
      sbId: this.sbId,
      bbId: this.bbId,
      blinds: { ...this.blinds },
      playerIds: order.map((p) => p.id),
    });

    // Distribuicao: duas voltas, comecando pelo jogador a esquerda do dealer.
    const dealOrder = order.slice(1).concat(order[0]);
    const dealSequence = [];
    for (let round = 0; round < 2; round += 1) {
      for (const p of dealOrder) {
        p.hole.push(this.deck.shift());
        dealSequence.push(p.id);
      }
    }
    this._emit({ type: 'cardsDealt', order: dealSequence });

    for (const p of eligible) p.needsToAct = !p.allIn;

    // Primeiro a agir: heads-up e o dealer; senao, o jogador depois do big blind.
    const first = headsUp ? order[0] : order[3 % order.length];
    this._setTurnFrom(first.seat - 1);
    return true;
  }

  _postBlind(player, amount) {
    const paid = Math.min(amount, player.chips);
    this._commit(player, player.bet + paid);
    player.lastAction = player.allIn ? { type: 'allin', amount: player.bet } : null;
  }

  // ------------------------------------------------------------------ acoes

  /**
   * Aplica uma acao do jogador da vez.
   * action = { type: 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin', amount? }
   * Para bet/raise, `amount` e o valor TOTAL da aposta do jogador na rodada ("raise para").
   * Lanca GameError sem alterar o estado quando a acao e invalida.
   */
  act(playerId, action) {
    if (!BETTING_PHASES.includes(this.phase)) throw new GameError('NO_BETTING', 'Nao ha aposta em andamento');
    if (!action || typeof action.type !== 'string') throw new GameError('BAD_ACTION', 'Acao invalida');
    const player = this.getPlayer(playerId);
    if (!player || !player.inHand || player.folded) throw new GameError('NOT_IN_HAND', 'Voce nao esta na mao');
    if (this.toActId !== playerId) throw new GameError('NOT_YOUR_TURN', 'Nao e a sua vez');

    const toCall = this.currentBet - player.bet;
    const maxTotal = player.bet + player.chips;

    switch (action.type) {
      case 'fold':
        player.folded = true;
        player.needsToAct = false;
        player.lastAction = { type: 'fold', amount: 0 };
        this._emit({ type: 'playerFolded', playerId, reason: 'fold' });
        break;

      case 'check':
        if (toCall > 0) throw new GameError('CANNOT_CHECK', 'Ha uma aposta para pagar');
        player.needsToAct = false;
        player.lastAction = { type: 'check', amount: 0 };
        this._emit({ type: 'playerActed', playerId, action: 'check', amount: 0, total: player.bet, pot: this._potTotal() });
        break;

      case 'call': {
        if (toCall <= 0) throw new GameError('NOTHING_TO_CALL', 'Nao ha nada para pagar');
        const paid = Math.min(toCall, player.chips);
        this._commit(player, player.bet + paid);
        player.needsToAct = false;
        const type = player.allIn ? 'allin' : 'call';
        player.lastAction = { type, amount: paid };
        this._emit({ type: 'playerActed', playerId, action: type, amount: paid, total: player.bet, allIn: player.allIn, pot: this._potTotal() });
        break;
      }

      case 'bet':
      case 'raise':
      case 'allin': {
        let target = action.type === 'allin' ? maxTotal : action.amount;
        if (!Number.isInteger(target)) throw new GameError('BAD_AMOUNT', 'Valor invalido');
        if (target > maxTotal) throw new GameError('NOT_ENOUGH_CHIPS', 'Voce nao tem fichas suficientes');
        if (target <= player.bet && action.type !== 'allin') throw new GameError('BAD_AMOUNT', 'Valor invalido');

        if (target <= this.currentBet) {
          // All-in que so paga (ou paga menos que) a aposta atual.
          if (action.type !== 'allin' || target !== maxTotal) {
            throw new GameError('RAISE_TOO_SMALL', 'O aumento precisa passar da aposta atual');
          }
          this._commit(player, target);
          player.needsToAct = false;
          player.lastAction = { type: 'allin', amount: player.bet };
          this._emit({ type: 'playerActed', playerId, action: 'allin', amount: player.bet, total: player.bet, allIn: true, pot: this._potTotal() });
          break;
        }

        const isAllInMove = target === maxTotal;
        const minTarget = this.currentBet + this.minRaise;
        if (!player.canRaise) throw new GameError('CANNOT_RAISE', 'A aposta nao foi reaberta: so e possivel pagar ou desistir');
        if (target < minTarget && !isAllInMove) {
          throw new GameError('RAISE_TOO_SMALL', `O aumento minimo e ate ${minTarget}`);
        }

        const raiseSize = target - this.currentBet;
        const wasBet = this.currentBet === 0;
        this._commit(player, target);
        player.needsToAct = false;
        if (raiseSize >= this.minRaise) {
          this.minRaise = raiseSize;
          for (const q of this.players) {
            if (q !== player && q.inHand && !q.folded && !q.allIn) {
              q.needsToAct = true;
              q.canRaise = true;
            }
          }
        } else {
          // All-in curto: quem ja agiu precisa responder, mas nao pode aumentar de novo.
          for (const q of this.players) {
            if (q !== player && q.inHand && !q.folded && !q.allIn && !q.needsToAct) {
              q.needsToAct = true;
              q.canRaise = false;
            }
          }
        }
        this.currentBet = target;

        const type = player.allIn ? 'allin' : wasBet ? 'bet' : 'raise';
        player.lastAction = { type, amount: player.bet };
        this._emit({ type: 'playerActed', playerId, action: type, amount: player.bet, total: player.bet, allIn: player.allIn, pot: this._potTotal() });
        break;
      }

      default:
        throw new GameError('BAD_ACTION', 'Acao desconhecida');
    }

    this._afterAction(player);
    return player.lastAction;
  }

  /** Acoes validas agora para um jogador (usado pelos bots, pelo cliente e pelos testes). */
  getLegalActions(playerId) {
    const p = this.getPlayer(playerId);
    if (!p || !BETTING_PHASES.includes(this.phase) || this.toActId !== playerId) return null;
    const toCall = this.currentBet - p.bet;
    const maxTotal = p.bet + p.chips;
    const minTarget = this.currentBet + this.minRaise;
    return {
      canCheck: toCall <= 0,
      canCall: toCall > 0,
      callAmount: Math.min(Math.max(toCall, 0), p.chips),
      canRaise: p.canRaise && maxTotal > this.currentBet,
      isBet: this.currentBet === 0,
      minRaiseTo: Math.min(minTarget, maxTotal),
      maxRaiseTo: maxTotal,
      pot: this._potTotal(),
      currentBet: this.currentBet,
    };
  }

  /** Tempo da vez acabou: check se der, senao fold. */
  handleTimeout() {
    if (!this.toActId) return null;
    const id = this.toActId;
    const legal = this.getLegalActions(id);
    const action = legal.canCheck ? { type: 'check' } : { type: 'fold' };
    this.act(id, action);
    return { playerId: id, action: action.type };
  }

  isTurnExpired() {
    return Boolean(this.toActId && this.turnDeadline && this.now() >= this.turnDeadline);
  }

  // ------------------------------------------------------------------ fluxo da mao

  _afterAction(actor) {
    const live = this.players.filter((p) => p.inHand && !p.folded);
    if (live.length === 1) {
      this._winByFold(live[0]);
      return;
    }
    this._advanceFrom(actor.seat);
  }

  /** Reavalia o estado depois de uma saida inesperada (jogador saiu fora da vez). */
  _checkRoundState() {
    const live = this.players.filter((p) => p.inHand && !p.folded);
    if (live.length === 1) {
      this._winByFold(live[0]);
      return;
    }
    if (this.toActId) return;
    this._advanceFrom(this.dealerSeat);
  }

  _advanceFrom(seat) {
    const next = this._findNext(seat);
    if (next) {
      this._setTurn(next);
    } else {
      this._endBettingRound();
    }
  }

  _setTurnFrom(seat) {
    this._advanceFrom(seat);
  }

  _setTurn(player) {
    this.toActId = player.id;
    this.turnDeadline = this.settings.turnTime > 0 ? this.now() + this.settings.turnTime * 1000 : null;
    this._emit({
      type: 'turnStarted',
      playerId: player.id,
      deadline: this.turnDeadline,
      timeLimit: this.settings.turnTime,
    });
  }

  /** Proximo jogador (a partir do assento dado, no sentido horario) que ainda precisa agir. */
  _findNext(fromSeat) {
    const active = this.players.filter((p) => p.inHand && !p.folded && !p.allIn);
    const live = this.players.filter((p) => p.inHand && !p.folded);
    if (live.length <= 1) return null;
    const order = this._orderFrom(this.players.filter((p) => p.inHand), fromSeat, true);
    for (const p of order) {
      if (p.folded || p.allIn || !p.needsToAct) continue;
      // Sozinho contra all-ins e sem nada para pagar: nao ha mais aposta possivel.
      if (active.length <= 1 && p.bet >= this.currentBet) return null;
      return p;
    }
    return null;
  }

  _endBettingRound() {
    this.toActId = null;
    this.turnDeadline = null;
    for (const p of this.players) {
      p.bet = 0;
      if (p.lastAction && !['fold', 'allin'].includes(p.lastAction.type)) p.lastAction = null;
    }
    this.currentBet = 0;
    this.minRaise = this.blinds.bb;

    const live = this.players.filter((p) => p.inHand && !p.folded);
    const canAct = live.filter((p) => !p.allIn);
    this._emit({ type: 'roundEnded', phase: this.phase, pot: this._potTotal(), pots: this._potAmounts() });

    if (this.phase === 'river') {
      // Com alguem all-in no river, todos mostram as cartas.
      const allInShowdown = live.some((p) => p.allIn);
      if (allInShowdown) for (const p of live) p.shown = true;
      this._showdown(allInShowdown);
      return;
    }
    // Se ninguem mais pode apostar, as cartas restantes saem de uma vez (all-in showdown).
    const runOut = canAct.length <= 1;
    if (runOut && live.length > 1) {
      for (const p of live) p.shown = true;
    }
    this._dealNextStreet();
    if (runOut) {
      while (this.phase !== 'river') this._dealNextStreet();
      this._showdown(true);
      return;
    }
    for (const p of canAct) {
      p.needsToAct = true;
      p.canRaise = true;
    }
    this._advanceFrom(this.dealerSeat);
  }

  _dealNextStreet() {
    let street;
    let count;
    if (this.phase === 'preflop') {
      street = 'flop';
      count = 3;
    } else if (this.phase === 'flop') {
      street = 'turn';
      count = 1;
    } else {
      street = 'river';
      count = 1;
    }
    const cards = [];
    for (let i = 0; i < count; i += 1) cards.push(this.deck.shift());
    this.community.push(...cards);
    this.phase = street;
    this._emit({ type: 'communityDealt', street, cards, community: this.community.slice() });
  }

  // ------------------------------------------------------------------ fim da mao

  _winByFold(winner) {
    this.toActId = null;
    this.turnDeadline = null;
    const total = this.players.reduce((sum, p) => sum + p.totalBet, 0);
    for (const p of this.players) p.bet = 0;
    winner.chips += total;
    this.result = {
      foldWin: true,
      winners: [winner.id],
      payouts: { [winner.id]: total },
      pots: [{ amount: total, eligible: [winner.id], winners: [winner.id], handLabel: null }],
      hands: {},
    };
    this.pendingReveal = [winner.id];
    this.phase = 'showdown';
    this._emit({ type: 'potAwarded', awards: [{ playerId: winner.id, amount: total, potIndex: 0 }], foldWin: true, winners: [winner.id] });
  }

  _showdown(allInRunOut) {
    this.toActId = null;
    this.turnDeadline = null;
    const live = this.players.filter((p) => p.inHand && !p.folded);
    const hands = {};
    for (const p of live) hands[p.id] = evaluate([...p.hole, ...this.community]);

    const contributions = this.players
      .filter((p) => p.inHand)
      .map((p) => ({ id: p.id, amount: p.totalBet, folded: p.folded }));
    const pots = buildPots(contributions);

    const payouts = {};
    const potResults = [];
    const awards = [];
    const winnerIds = new Set();
    const seatOrder = this._orderFrom(live, this.dealerSeat, true); // a esquerda do dealer primeiro
    pots.forEach((pot, potIndex) => {
      const contenders = pot.eligible.filter((id) => hands[id]);
      let best = -1;
      let winners = [];
      for (const id of contenders) {
        const score = hands[id].score;
        if (score > best) {
          best = score;
          winners = [id];
        } else if (score === best) {
          winners.push(id);
        }
      }
      // Os vencedores na ordem a esquerda do dealer: a ficha sobrando vai para o primeiro.
      winners.sort((a, b) => seatOrder.findIndex((p) => p.id === a) - seatOrder.findIndex((p) => p.id === b));
      const share = Math.floor(pot.amount / winners.length);
      let remainder = pot.amount - share * winners.length;
      for (const id of winners) {
        const amount = share + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder -= 1;
        payouts[id] = (payouts[id] || 0) + amount;
        awards.push({ playerId: id, amount, potIndex });
        winnerIds.add(id);
      }
      potResults.push({
        amount: pot.amount,
        eligible: pot.eligible,
        winners,
        handLabel: winners.length ? hands[winners[0]].label : null,
      });
    });

    for (const p of this.players) p.bet = 0;
    this.phase = 'showdown';
    const info = (id) => ({ label: hands[id].label, categoryLabel: hands[id].categoryLabel, best: hands[id].best });
    this._pendingShowdown = { awards, payouts, pots: potResults, winners: [...winnerIds], info, allInRunOut };

    if (allInRunOut) {
      // All-in: todas as cartas ja estavam abertas; o resultado sai de uma vez.
      const reveals = {};
      const handInfo = {};
      for (const p of live) {
        p.shown = true;
        reveals[p.id] = p.hole.slice();
        handInfo[p.id] = info(p.id);
      }
      this._emit({ type: 'showdown', reveals, hands: handInfo, community: this.community.slice(), allInRunOut: true });
      this._payShowdown(handInfo);
      return;
    }

    // Sem all-in: os perdedores escolhem um de cada vez, a partir da esquerda do dealer; o vencedor mostra por ultimo.
    this.revealQueue = seatOrder.filter((p) => !winnerIds.has(p.id)).map((p) => p.id);
    this._emit({ type: 'showdown', reveals: {}, hands: {}, community: this.community.slice(), allInRunOut: false, sequential: true });
    this._nextReveal();
  }

  /** Passa a escolha para o proximo perdedor da fila; sem ninguem, revela o vencedor e paga. */
  _nextReveal() {
    const next = this.revealQueue.shift();
    if (next) {
      this.pendingReveal = [next];
      this._emit({ type: 'revealTurn', playerId: next });
      return;
    }
    this.pendingReveal = [];
    const { winners, info } = this._pendingShowdown;
    const handInfo = {};
    for (const id of winners) {
      const winner = this.getPlayer(id);
      winner.shown = true;
      handInfo[id] = info(id);
      this._emit({ type: 'cardsShown', playerId: id, cards: winner.hole.slice(), hands: { [id]: handInfo[id] }, winner: true });
    }
    this._payShowdown(handInfo);
  }

  /** Paga os potes guardados, publica o resultado e encerra a mao se ninguem mais precisa escolher. */
  _payShowdown(handInfo) {
    const { awards, payouts, pots, winners, allInRunOut } = this._pendingShowdown;
    for (const a of awards) this.getPlayer(a.playerId).chips += a.amount;
    const hands = { ...handInfo };
    for (const p of this.players) if (p.shown && p.inHand && !p.folded && !hands[p.id]) hands[p.id] = this._pendingShowdown.info(p.id);
    this.result = { foldWin: false, winners, payouts, pots, hands, allInRunOut };
    this._pendingShowdown = null;
    this._emit({ type: 'potAwarded', awards, winners, pots, foldWin: false });
    this._finishHand();
  }

  /** Jogador escolhe mostrar ou esconder (muck) as cartas depois do showdown ou de ganhar por fold. */
  showOrMuck(playerId, show) {
    if (this.phase !== 'showdown') throw new GameError('NOT_SHOWDOWN', 'Nao ha escolha de cartas agora');
    if (!this.pendingReveal.includes(playerId)) throw new GameError('NO_CHOICE', 'Voce nao precisa escolher');
    const player = this.getPlayer(playerId);
    this.pendingReveal = this.pendingReveal.filter((id) => id !== playerId);
    if (show) {
      player.shown = true;
      const hands = {};
      if (this._pendingShowdown) hands[playerId] = this._pendingShowdown.info(playerId);
      this._emit({ type: 'cardsShown', playerId, cards: player.hole.slice(), hands });
    } else {
      this._emit({ type: 'cardsMucked', playerId });
    }
    if (this._pendingShowdown) this._nextReveal(); // showdown: vez do proximo perdedor, ou do vencedor
    else if (this.pendingReveal.length === 0) this._finishHand(); // vitoria por fold: o vencedor escolheu
  }

  /** O tempo do jogador da vez acabou: ele esconde as cartas e a escolha passa ao proximo. */
  muckCurrent() {
    if (this.phase === 'showdown' && this.pendingReveal.length) this.showOrMuck(this.pendingReveal[0], false);
  }

  /** Quem ainda nao escolheu esconde as cartas (fim do tempo de escolha). */
  skipReveals() {
    if (this.phase !== 'showdown') return;
    // Quem nao escolheu a tempo esconde; os que ainda estavam na fila tambem.
    if (this._pendingShowdown) {
      for (const id of this.revealQueue) this._emit({ type: 'cardsMucked', playerId: id });
      this.revealQueue = [];
    }
    while (this.phase === 'showdown' && this.pendingReveal.length) this.showOrMuck(this.pendingReveal[0], false);
  }

  _finishHand() {
    this.phase = 'handOver';
    for (const p of this.players) {
      if (p.inHand && p.chips === 0 && !p.busted) {
        p.busted = true;
        this.eliminated.push({
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          isBot: p.isBot,
          handNumber: this.handNumber,
          startChips: p.handStartChips,
        });
        this._emit({ type: 'playerBusted', playerId: p.id });
      }
    }
    this._emit({ type: 'handEnded', handNumber: this.handNumber, result: this.result });
  }

  /**
   * Prepara a proxima mao. Devolve { status }:
   *  - 'started': nova mao comecou;
   *  - 'waitingRebuy': sobrou so um com fichas, mas quem estourou ainda pode comprar de novo;
   *  - 'waitingPlayers': ha jogadores com fichas, mas poucos sentados na mesa (sit out);
   *  - 'gameOver': a partida acabou (gameResult tem o vencedor e o ranking).
   * Com { final: true }, o ultimo rebuy pendente e ignorado.
   */
  nextHand({ final = false } = {}) {
    if (this.phase === 'gameOver') return { status: 'gameOver' };
    if (!['waiting', 'handOver'].includes(this.phase)) {
      throw new GameError('HAND_IN_PROGRESS', 'A mao ainda esta em andamento');
    }
    this.players = this.players.filter((p) => !p.leaving);
    const withChips = this.players.filter((p) => p.chips > 0);
    if (withChips.length <= 1) {
      const canRebuy = this.settings.allowRebuy && this.players.some((p) => p.chips === 0);
      if (canRebuy && !final) return { status: 'waitingRebuy' };
      this._endGame(withChips[0] || null);
      return { status: 'gameOver' };
    }
    if (this.startHand()) return { status: 'started' };
    return { status: 'waitingPlayers' };
  }

  _endGame(winner) {
    this.phase = 'gameOver';
    const ranking = [];
    if (winner) ranking.push({ id: winner.id, name: winner.name, avatar: winner.avatar, isBot: winner.isBot, chips: winner.chips });
    // Quem caiu por ultimo fica melhor colocado; na mesma mao, quem tinha mais fichas antes.
    const out = this.eliminated
      .slice()
      .sort((a, b) => b.handNumber - a.handNumber || b.startChips - a.startChips);
    for (const e of out) {
      if (!ranking.some((r) => r.id === e.id)) ranking.push({ id: e.id, name: e.name, avatar: e.avatar, isBot: e.isBot, chips: 0 });
    }
    this.gameResult = { winnerId: winner ? winner.id : null, ranking };
    this._emit({ type: 'gameEnded', winnerId: this.gameResult.winnerId, ranking });
  }

  /** Volta ao estado de lobby depois da tela de vencedor: todos recebem fichas iniciais. */
  resetToLobby() {
    this.players = this.players.filter((p) => !p.leaving);
    this.phase = 'waiting';
    this.handNumber = 0;
    this.dealerSeat = null;
    this.eliminated = [];
    this.gameResult = null;
    this.result = null;
    this.community = [];
    this.currentBet = 0;
    this.toActId = null;
    this.turnDeadline = null;
    this.pendingReveal = []; // quem escolhe agora mostrar ou esconder (no showdown, um perdedor por vez)
    this.revealQueue = []; // perdedores que ainda vao escolher, na ordem a esquerda do dealer
    this._pendingShowdown = null; // resultado guardado ate os perdedores escolherem
    this.blindLevel = 0;
    this.pendingBlindIncrease = false;
    this.blinds = { sb: this.settings.smallBlind, bb: this.settings.bigBlind };
    this.minRaise = this.blinds.bb;
    for (const p of this.players) {
      p.chips = this.settings.startingChips;
      p.handStartChips = this.settings.startingChips;
      p.hole = [];
      p.bet = 0;
      p.totalBet = 0;
      p.folded = false;
      p.allIn = false;
      p.inHand = false;
      p.shown = false;
      p.busted = false;
      p.sittingOut = false;
      p.lastAction = null;
    }
  }

  // ------------------------------------------------------------------ auxiliares

  _commit(player, newTotal) {
    const delta = newTotal - player.bet;
    player.chips -= delta;
    player.bet = newTotal;
    player.totalBet += delta;
    if (player.chips === 0) player.allIn = true;
  }

  _potTotal() {
    return this.players.reduce((sum, p) => sum + p.totalBet, 0);
  }

  /** Valores dos potes para exibir: principal primeiro, laterais depois. */
  _potAmounts() {
    const total = this._potTotal();
    if (!this.players.some((p) => p.inHand && p.allIn && !p.folded)) return total > 0 ? [total] : [];
    const pots = buildPots(this.players.filter((p) => p.inHand).map((p) => ({ id: p.id, amount: p.totalBet, folded: p.folded })));
    return pots.map((pot) => pot.amount);
  }

  /** Primeiro jogador da lista cujo assento vem depois de `seat` (ou o primeiro, se seat e nulo). */
  _nextSeated(list, seat) {
    const sorted = list.slice().sort((a, b) => a.seat - b.seat);
    if (seat === null || seat === undefined) return sorted[0];
    return sorted.find((p) => p.seat > seat) || sorted[0];
  }

  /**
   * Lista ordenada por assento, comecando em `seat`. Se `exclusive` e verdadeiro, comeca no
   * primeiro assento DEPOIS de `seat`; senao, `seat` (se ocupado) vem primeiro.
   */
  _orderFrom(list, seat, exclusive = false) {
    const sorted = list.slice().sort((a, b) => a.seat - b.seat);
    const index = sorted.findIndex((p) => (exclusive ? p.seat > seat : p.seat >= seat));
    const start = index === -1 ? 0 : index;
    return sorted.slice(start).concat(sorted.slice(0, start));
  }

  _emit(event) {
    this._eventSeq += 1;
    this.events.push({ seq: this._eventSeq, ...event });
  }

  drainEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }

  // ------------------------------------------------------------------ visao para um jogador

  /**
   * Estado da mesa como `viewerId` pode ve-lo. As cartas dos outros jogadores so aparecem se
   * eles as mostraram (showdown). Espectadores (viewerId nulo ou desconhecido) so veem o publico.
   */
  snapshot(viewerId = null) {
    const viewer = viewerId ? this.getPlayer(viewerId) : null;
    const dealer = this.players.find((p) => p.seat === this.dealerSeat && this.dealerSeat !== null);
    const players = this.players
      .slice()
      .sort((a, b) => a.seat - b.seat)
      .map((p) => {
        const visible = p.id === viewerId || p.shown;
        return {
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          isBot: p.isBot,
          difficulty: p.difficulty,
          seat: p.seat,
          chips: p.chips,
          bet: p.bet,
          totalBet: p.totalBet,
          folded: p.folded,
          allIn: p.allIn,
          inHand: p.inHand,
          sittingOut: p.sittingOut,
          busted: p.busted,
          shown: p.shown,
          lastAction: p.lastAction,
          isDealer: Boolean(dealer && dealer.id === p.id),
          isTurn: this.toActId === p.id,
          cardCount: p.hole.length,
          cards: p.inHand && p.hole.length ? (visible ? p.hole.slice() : p.hole.map(() => null)) : [],
        };
      });

    let me = null;
    if (viewer && viewer.hole.length) {
      const cards = [...viewer.hole, ...this.community];
      const ev = evaluate(cards);
      me = { cards: viewer.hole.slice(), handLabel: ev.label, bestCards: ev.made };
    }

    return {
      phase: this.phase,
      handNumber: this.handNumber,
      community: this.community.slice(),
      pot: this._potTotal(),
      pots: this._potAmounts(),
      currentBet: this.currentBet,
      minRaise: this.minRaise,
      toActId: this.toActId,
      turnDeadline: this.turnDeadline,
      turnTime: this.settings.turnTime,
      dealerId: dealer ? dealer.id : null,
      sbId: this.sbId,
      bbId: this.bbId,
      blinds: { ...this.blinds, level: this.blindLevel },
      players,
      me,
      legal: viewerId && this.toActId === viewerId ? this.getLegalActions(viewerId) : null,
      pendingRevealIds: this.pendingReveal.slice(),
      result: this.result,
      gameResult: this.gameResult,
    };
  }
}

module.exports = { PokerGame, GameError, DEFAULT_SETTINGS, MAX_SEATS, BETTING_PHASES };
