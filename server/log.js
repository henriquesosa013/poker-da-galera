'use strict';

/**
 * Registro do servidor: uma linha JSON por acontecimento, que o painel de logs do Render consegue filtrar.
 * Nunca registra nome de jogador, senha, token, endereco do banco nem cartas: so codigos, contagens e motivos.
 */
let sink = (line) => process.stdout.write(`${line}\n`);

function write(level, event, fields = {}) {
  const entry = { t: new Date().toISOString(), level, event };
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) entry[key] = value;
  }
  try {
    sink(JSON.stringify(entry));
  } catch {
    // Registro nunca derruba o jogo.
  }
}

/** Texto de um erro sem endereco de banco (que leva a senha) e sem quebrar em varias linhas. */
function describe(error) {
  const text = error && (error.stack || error.message) ? String(error.stack || error.message) : String(error);
  return text.replace(/mongodb(\+srv)?:\/\/\S+/gi, '[endereco-do-banco]').split('\n').slice(0, 6).join(' | ');
}

const log = {
  info: (event, fields) => write('info', event, fields),
  warn: (event, fields) => write('warn', event, fields),
  error: (event, error, fields = {}) => write('error', event, { ...fields, error: describe(error) }),
  /** Para os testes: troca para onde as linhas vao e devolve a funcao anterior. */
  setSink(next) {
    const previous = sink;
    sink = next;
    return previous;
  },
};

module.exports = { log, describe };
