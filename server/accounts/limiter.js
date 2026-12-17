'use strict';

/** Conta ocorrencias por chave dentro de uma janela de tempo (senhas erradas, contas criadas). */
class Limiter {
  constructor({ max, windowMs, now = Date.now }) {
    this.max = max;
    this.windowMs = windowMs;
    this.now = now;
    this.entries = new Map(); // chave -> { count, resetAt }
  }

  _entry(key) {
    const entry = this.entries.get(key);
    if (entry && entry.resetAt <= this.now()) {
      this.entries.delete(key);
      return null;
    }
    return entry || null;
  }

  blocked(key) {
    const entry = this._entry(key);
    return Boolean(entry) && entry.count >= this.max;
  }

  hit(key) {
    const entry = this._entry(key);
    if (entry) {
      entry.count += 1;
      return;
    }
    if (this.entries.size >= 5000) for (const k of [...this.entries.keys()]) this._entry(k); // limpa as vencidas
    this.entries.set(key, { count: 1, resetAt: this.now() + this.windowMs });
  }

  clear(key) {
    this.entries.delete(key);
  }
}

module.exports = { Limiter };
