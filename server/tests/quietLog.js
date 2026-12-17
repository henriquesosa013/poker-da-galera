'use strict';

// Nos testes, o registro do servidor nao vai para a tela; log.test.js liga a captura quando precisa.
require('../log').log.setSink(() => {});
