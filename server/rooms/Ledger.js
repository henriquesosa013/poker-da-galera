'use strict';

/**
 * Reserva de dinheiro de uma sala Ranqueada. Classe pura: nao conhece rede, banco nem relogio.
 *
 * Cada lugar ocupado na mesa e um "stake" aberto: abrir tira 1000 da reserva da conta, recomecar tira
 * mais 1000 e fechar devolve as fichas que sobraram. Um stake fechado nao existe mais, entao fechar de
 * novo nao credita nada: cada saida conta uma unica vez.
 * Regra que nunca muda: soma das reservas + fichas na mesa = 0.
 */
const BUY_IN = 1000;

class Ledger {
  /** players: [{ user, reserve, onTable }]. Fichas que ficaram na mesa voltam para a reserva. */
  constructor(players = []) {
    this.accounts = new Map(); // userId -> { user, reserve }
    this.stakes = new Map(); // lugar (id do membro) -> userId
    for (const p of players) this.accounts.set(p.user.id, { user: p.user, reserve: p.reserve + p.onTable });
  }

  reserveOf(userId) {
    const account = this.accounts.get(userId);
    return account ? account.reserve : 0;
  }

  isOpen(seatId) {
    return this.stakes.has(seatId);
  }

  /** Nome, avatar e foto mais novos de quem ja esta no ranking. */
  refreshUser(user) {
    const account = this.accounts.get(user.id);
    if (account) account.user = user;
  }

  open(seatId, user) {
    if (this.stakes.has(seatId)) return false;
    if (!this.accounts.has(user.id)) this.accounts.set(user.id, { user, reserve: 0 });
    this.accounts.get(user.id).reserve -= BUY_IN;
    this.stakes.set(seatId, user.id);
    return true;
  }

  rebuy(seatId) {
    const userId = this.stakes.get(seatId);
    if (!userId) return false;
    this.accounts.get(userId).reserve -= BUY_IN;
    return true;
  }

  close(seatId, chips) {
    const userId = this.stakes.get(seatId);
    if (!userId) return false;
    this.accounts.get(userId).reserve += chips;
    this.stakes.delete(seatId);
    return true;
  }

  /** Retrato para gravar. chipsOf(lugar) diz quantas fichas ha em cada lugar aberto. */
  snapshot(chipsOf) {
    const onTable = new Map();
    for (const [seatId, userId] of this.stakes) onTable.set(userId, (onTable.get(userId) || 0) + chipsOf(seatId));
    return [...this.accounts].map(([userId, a]) => ({ userId, reserve: a.reserve, onTable: onTable.get(userId) || 0 }));
  }

  /** Da maior para a menor reserva; empate em ordem alfabetica, com a mesma posicao. */
  ranking() {
    const seated = new Set(this.stakes.values());
    const rows = [...this.accounts.values()]
      .map(({ user, reserve }) => ({ userId: user.id, name: user.username, avatar: user.avatar, photo: user.photo || null, reserve, playing: seated.has(user.id) }))
      .sort((a, b) => b.reserve - a.reserve || a.name.localeCompare(b.name));
    rows.forEach((row, i) => {
      row.position = i > 0 && rows[i - 1].reserve === row.reserve ? rows[i - 1].position : i + 1;
    });
    return rows;
  }
}

module.exports = { Ledger, BUY_IN };
