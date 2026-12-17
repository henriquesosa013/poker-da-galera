'use strict';

/** O banco nao respondeu (ou nao foi configurado). O jogo Casual segue funcionando. */
class UnavailableError extends Error {
  constructor(message = 'As contas estão fora do ar agora. Dá para jogar no modo Casual; tente entrar de novo daqui a pouco.') {
    super(message);
    this.name = 'UnavailableError';
    this.code = 'DB_DOWN';
    this.status = 503;
  }
}

/** Ja existe um registro com essa chave unica (nome de usuario ou codigo de sala). */
class DuplicateError extends Error {
  constructor() {
    super('Registro repetido');
    this.name = 'DuplicateError';
    this.code = 'DUPLICATE';
  }
}

module.exports = { UnavailableError, DuplicateError };
