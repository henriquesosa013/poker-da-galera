// Diretor das animacoes: recebe os eventos do servidor (game:event) numa fila e os executa um a
// um, na ordem, com a duracao de cada um. Todo mundo na sala ve a mesma sequencia porque ela
// nasce dos mesmos eventos. O estado real (room:state) continua sendo a fonte da verdade.
import { store } from '../state/store';
import * as fx from './fx';
import { play, playAction } from '../audio/sound';
import { drawing } from '../state/drawing';

class Director {
  constructor() {
    this.queue = [];
    this.running = false;
    this.lastHands = {};
    this.names = new Map();
    this.epoch = 0;
    this.needSync = false;
  }

  reset() {
    this.queue = [];
    this.lastHands = {};
    this.epoch += 1;
    fx.clearFx();
  }

  /** Guarda nomes dos membros para falar deles depois que saem. */
  noteView(view) {
    for (const m of view.members) this.names.set(m.id, m.name);
  }

  push(event) {
    this.queue.push(event);
    this.pump();
  }

  async pump() {
    if (this.running) return;
    this.running = true;
    const epoch = this.epoch;
    while (this.queue.length && epoch === this.epoch) {
      const event = this.queue.shift();
      try {
        await this.handle(event);
      } catch (error) {
        console.error('[animacao]', event.type, error);
      }
    }
    if (epoch === this.epoch) this.running = false;
    else this.running = false;
  }

  /** Mostra a mesa como esta (ao entrar no meio de uma mao ou reconectar), sem animar o passado. */
  syncFromView(view) {
    const t = view.table;
    const done = t.phase === 'showdown' || t.phase === 'handOver';
    const dealt = {};
    for (const p of t.players) if (p.inHand && p.cards.length) dealt[p.id] = p.cards.length;
    const display = {
      community: t.community.slice(),
      showdownVisible: done,
      dealt,
      potShown: done ? 0 : t.pot,
      stackHold: {},
      mascot: 'neutral',
      winners: [],
      winnerLabels: {},
      winBest: [],
      dim: false,
      medals: {},
    };
    if (done && t.result) {
      display.winners = t.result.winners || [];
      display.dim = !t.result.foldWin;
      for (const id of display.winners) {
        const info = t.result.hands && t.result.hands[id];
        display.winnerLabels[id] = info ? `WINNER: ${info.categoryLabel}` : 'WINNER';
        if (info) display.winBest.push(...info.best);
      }
    }
    store.setDisplay(display);
  }

  _myId() {
    const { session } = store.get();
    return session ? session.memberId : null;
  }

  async handle(e) {
    switch (e.type) {
      case 'handStarted': {
        store.resetDisplay();
        store.setDisplay({ potShown: e.blinds.sb + e.blinds.bb });
        this.lastHands = {};
        play('shuffle');
        await fx.wait(0.55);
        break;
      }

      case 'cardsDealt': {
        const mascot = fx.mascotAnchor();
        const flights = e.order.map((id, index) =>
          fx.flyCardBack({
            from: mascot,
            to: fx.seatAnchor(id),
            delay: index * 0.11,
            onLand: () => {
              store.setDisplay((d) => ({ dealt: { ...d.dealt, [id]: (d.dealt[id] || 0) + 1 } }));
              play('deal', { rate: 1 + index * 0.012 });
            },
          })
        );
        await Promise.all(flights);
        await fx.wait(0.15);
        break;
      }

      case 'turnStarted': {
        if (e.playerId === this._myId()) play('yourTurn');
        break;
      }

      case 'playerActed': {
        const at = fx.seatAnchor(e.playerId);
        const big = Boolean(e.allIn) || e.action === 'allin';
        fx.burst(at, { big });
        playAction(e.action, e.pot);
        if (['call', 'bet', 'raise', 'allin'].includes(e.action)) {
          fx.flyChips(at, fx.potAnchor(), { count: big ? 8 : e.amount > 200 ? 5 : 3 });
        }
        store.setDisplay({ potShown: e.pot });
        await fx.wait(big ? 0.7 : 0.45);
        break;
      }

      case 'playerFolded': {
        fx.puff(fx.seatAnchor(e.playerId));
        play('fold');
        await fx.wait(0.35);
        break;
      }

      case 'roundEnded': {
        store.setDisplay({ potShown: e.pot });
        break;
      }

      case 'communityDealt': {
        const total = e.community.length;
        const first = total - e.cards.length;
        for (let i = 0; i < e.cards.length; i += 1) {
          store.setDisplay({ community: e.community.slice(0, first + i + 1) });
          play('flip', { rate: 1 + i * 0.05 });
          await fx.wait(0.34);
        }
        await fx.wait(0.25);
        break;
      }

      case 'showdown': {
        this.lastHands = { ...this.lastHands, ...(e.hands || {}) };
        store.setDisplay({ showdownVisible: true });
        play('flip');
        await fx.wait(0.9);
        break;
      }

      case 'revealTurn': {
        // Showdown: a vez de escolher mostrar ou esconder passa para este jogador.
        const me = store.get().session;
        if (me && me.memberId === e.playerId) play('yourTurn');
        break;
      }

      case 'cardsMucked': {
        // Fold no showdown: a mesma fumacinha do fold durante a mao.
        fx.puff(fx.seatAnchor(e.playerId));
        play('fold');
        await fx.wait(0.45);
        break;
      }

      case 'cardsShown': {
        this.lastHands = { ...this.lastHands, ...(e.hands || {}) };
        store.setDisplay({ showdownVisible: true });
        play('flip');
        await fx.wait(e.winner ? 0.9 : 0.6); // um momento para todos verem as cartas antes do proximo
        break;
      }

      case 'potAwarded': {
        const view = store.get().view;
        const table = view && view.table;
        const paid = table && (table.phase === 'showdown' || table.phase === 'handOver');
        const hold = {};
        const totals = {};
        for (const a of e.awards) totals[a.playerId] = (totals[a.playerId] || 0) + a.amount;
        if (table) {
          for (const p of table.players) {
            if (totals[p.id] !== undefined) hold[p.id] = Math.max(0, p.chips - (paid ? totals[p.id] : 0));
          }
        }
        const labels = {};
        const best = [];
        for (const id of e.winners) {
          const info = this.lastHands[id];
          const fallback = e.pots && e.pots[0] && e.pots[0].handLabel;
          labels[id] = e.foldWin ? 'WINNER' : `WINNER: ${info ? info.categoryLabel : fallback || ''}`.trim();
          if (info) best.push(...info.best);
        }
        const medals = {};
        for (const id of e.winners) medals[id] = true;
        store.setDisplay({ winners: e.winners, winnerLabels: labels, winBest: best, dim: !e.foldWin, mascot: 'happy', stackHold: hold, medals });
        play('handWin');
        play('chipWin');
        const pot = fx.potAnchor();
        const flights = [];
        for (const award of e.awards) {
          const at = fx.seatAnchor(award.playerId);
          fx.burst(at, { big: true });
          flights.push(fx.flyChips(pot, at, { count: 8, duration: 0.9, height: 0.18 }));
        }
        await Promise.all(flights);
        store.setDisplay({ potShown: 0, stackHold: {} });
        await fx.wait(1.5);
        break;
      }

      case 'handEnded': {
        await fx.wait(0.8);
        if (e.drawRound) drawing.clearRound(e.drawRound);
        const cards = [...document.querySelectorAll('.community .pcard')].map((node) => {
          const r = node.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, html: node.outerHTML };
        });
        store.setDisplay({ community: [], dealt: {}, winners: [], winnerLabels: {}, winBest: [], dim: false, medals: {}, showdownVisible: false });
        if (cards.length) {
          play('sweep');
          await fx.explodeAndSuck(cards, fx.mascotAnchor());
        }
        store.setDisplay({ mascot: 'neutral', potShown: 0 });
        await fx.wait(1.0); // a mesa fica limpa por cerca de 1 segundo
        break;
      }

      case 'emoji': {
        fx.emojiRise(fx.seatAnchor(e.playerId), e.emoji);
        play('emoji');
        break;
      }

      case 'memberJoined': {
        store.toast(`${e.name} entrou na sala`);
        play('join');
        break;
      }
      case 'memberLeft': {
        store.toast(`${this.names.get(e.id) || 'Alguem'} saiu da sala`);
        play('leave');
        break;
      }
      case 'memberDisconnected': {
        store.toast(`${this.names.get(e.id) || 'Alguem'} perdeu a conexao`);
        break;
      }
      case 'memberReconnected': {
        store.toast(`${this.names.get(e.id) || 'Alguem'} voltou`);
        break;
      }
      case 'hostChanged': {
        store.toast(`${this.names.get(e.id) || 'Alguem'} agora e o host`);
        break;
      }
      case 'modeChanged': {
        store.toast(e.mode === 'RANKED' ? 'A sala agora é Ranqueada: vale a reserva!' : 'A sala voltou para Casual');
        break;
      }
      case 'gameStarted': {
        if (e.drawRound) drawing.clearRound(e.drawRound);
        play('shuffle');
        break;
      }
      case 'blindsIncreased': {
        store.toast(`Blinds subiram para ${e.blinds.sb}/${e.blinds.bb}`);
        break;
      }
      case 'gameEnded': {
        play('gameWin');
        break;
      }
      case 'backToLobby': {
        store.resetDisplay();
        break;
      }
      default:
        break;
    }
  }
}

export const director = new Director();
