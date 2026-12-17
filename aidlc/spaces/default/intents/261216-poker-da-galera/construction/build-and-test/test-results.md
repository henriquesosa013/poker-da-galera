# Resultados de build e testes — Poker da Galera

Terceira execução, em 2026-12-17, depois de contas, modo Ranqueada, reserva por sala, sala guardada e foto de
perfil. Os resultados da versão publicada antes estão no histórico do Git (commit `9db39e5`).

## Build

- Comando: `npm run build`. Sucesso em menos de 1 s: CSS 32 kB, JS 606 kB (198 kB com gzip).
- Aviso de arquivo JS acima de 500 kB. Não é falha.
- `npm ci --dry-run`: dependências e `package-lock.json` coerentes.

## Testes unitários e de integração

Comando de `unit-test-instructions.md`, rodado da raiz do projeto. Código de saída 0.

**Total 133, passaram 133, falharam 0, ignorados 0.**

| Arquivo | Testes |
|---|---|
| accounts.test.js | 9 |
| ledger.test.js | 5 |
| ranked.test.js | 18 |
| accounts.integration.test.js | 4 |
| reserve.test.js | 3 |
| cards.test.js | 6 |
| handEvaluator.test.js | 22 |
| pots.test.js | 7 |
| pokerGame.test.js | 19 |
| bots.test.js | 5 |
| room.test.js | 19 |
| socket.integration.test.js | 4 |
| betting.test.js | 9 |
| felt.test.js | 3 |

Cobertura de linhas: não medida. O plano express não define piso.

## MongoDB de verdade

- `npm run test:banco`: 2 de 2 passaram no MongoDB Atlas (conta, sessão, senha, foto, sala guardada, troca de
  servidor, vencimento e índice de expiração).
- Partida completa ligada ao Atlas, por script: duas contas, Ranqueada, uma mão, reinício do servidor e volta à
  mesma sala. Reservas 10 e -10, soma 0.
- Os dois usaram bancos temporários, apagados no fim.

## Carga na Ranqueada (NFR4, NFR6, NFR11)

Script sem arquivo no repositório: servidor real, banco em memória, 5 salas com 8 contas cada, 20 segundos.

| Medida | Resultado |
|---|---|
| Jogadas | 3849, nenhuma recusada |
| Jogada até a confirmação | p50 2,3 ms, p95 7,1 ms, máximo 43 ms |
| Gravações de sala | 898, todas com soma 0 |
| Memória do processo (servidor e clientes juntos) | 102 MB |

## Segurança das contas (NFR10, NFR13)

| Verificação | Resultado |
|---|---|
| Senha e token nunca guardados em texto legível | passou (teste automatizado) |
| Cookie `HttpOnly`, `SameSite=Lax` e `Secure` atrás do https do Render | passou |
| Rotas de perfil, senha, foto e salas sem login | todas respondem 401 |
| 10 senhas erradas bloqueiam por 15 minutos, mesmo em pedidos simultâneos | passou (teste automatizado) |
| Usuário inexistente e senha errada dão a mesma resposta | passou (teste automatizado) |
| Arquivo que não é imagem enviado como foto | recusado (teste automatizado) |
| Endereço ou senha do banco em arquivos do projeto | nenhum; o `.env` é ignorado pelo Git |
| Pacotes de produção (`npm audit --omit=dev`) | 0 vulnerabilidades |

## Onde cada coisa foi testada

| Verificação | Onde rodou |
|---|---|
| Regras, contas, reserva, salas, rede | Node (Jest), sem navegador |
| Criar conta, recorte e envio de foto, troca de modo, entrada, recomeço, ranking, placa da reserva, lista de salas | Chrome real, à mão, com banco em memória |
| Lobby, partida e perfil no celular | Chrome real, quadro de 390 x 844; não em aparelho de verdade |
| Trocar senha e remover foto pela tela; aviso "você volta na próxima mão" | não vistos em tela |
| Edge, Firefox e Safari; sons; aparelho real | não verificado |

## Loop-Back Log

Nenhum loop-back foi necessário.

## Quarta execução — 2026-12-17, depois do monitoramento e dos ajustes (Step 43)

- `npm run build`: sucesso. JS 608 kB (199 kB com gzip).
- Comando de `unit-test-instructions.md` (agora com `log.test.js`): **15 arquivos, 138 de 138 passaram**, saída 0.
  Somados ao `mongoStore.test.js` (só com o banco), o total da suíte é 140.
- `npm run test:banco`: 2 de 2 no MongoDB Atlas, já com o usuário só de leitura e escrita.
- `npm audit --omit=dev`: 0 vulnerabilidades.
- Rastreabilidade: passou, nenhum requisito sem cobertura.
- No Chrome: troféu alinhado, avisos do lobby acima do assento, guaxinim no lugar do mascote e borracha apagando só o
  traço tocado, inclusive depois de recarregar. O arrasto com o botão direito foi simulado por script; não foi feito
  com um mouse de verdade.
