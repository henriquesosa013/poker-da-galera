# Teste de fumaça — Poker da Galera

Feito em 2026-12-16 no endereço publicado, https://poker-da-galera.onrender.com. **Todos os passos passaram.**

## Dois jogadores conectados (por script)

| Passo | Resultado |
|---|---|
| Página inicial e link direto de sala abrem | passou |
| Arquivo JavaScript do jogo carrega | passou |
| Criar sala, entrar pelo código e começar | passou |
| Nenhum jogador recebe as cartas do outro antes do showdown | passou |
| Agir fora da vez é recusado (`NOT_YOUR_TURN`) | passou |
| Traço do lápis de um jogador chega ao outro | passou |
| Mão completa, 5 cartas na mesa, até o showdown | passou ("ONE PAIR") |
| Cair e voltar no mesmo lugar, com as mesmas cartas | passou |
| Sala some quando todos saem | passou |

## Na tela (Chrome no computador, 1 jogador e 3 bots)

| Passo | Resultado |
|---|---|
| Criar sala, adicionar bots fácil, médio e difícil e começar | passou |
| Mesa, cartas, pote, cronômetro e botões aparecem | passou |
| Jogar mãos seguidas até o vencedor | passou |
| Fichas somam $4.000 depois das mãos (4 jogadores × $1.000) | passou |
| Erros no console durante as mãos | nenhum |

## O que não foi testado

- Som: não dá para ouvir por aqui.
- Celular de verdade e desenho com o dedo; só o tamanho de tela de celular foi conferido, antes do deploy.
- Edge, Firefox e Safari.
- Duas pessoas em redes diferentes: os dois jogadores do teste saíram do mesmo computador.
- Primeiro acesso depois de o serviço dormir.

## Segunda publicação — 2026-12-17, commit `6daf2a7`

Feito no site publicado, com duas contas de teste apagadas no fim (contas, sessões e sala). **Todos os passos passaram.**

| Passo | Resultado |
|---|---|
| `/health` 10 vezes | 10 de 10 responderam 200 |
| `/api/me` diz que as contas estão ligadas | sim |
| Criar duas contas | passou; cookie `Secure` e `HttpOnly` |
| Senha errada / login com outra caixa de letras | 401 / 200 |
| Enviar foto e abrir o endereço dela | 200, `image/png` |
| Trocar para Ranqueada; bot recusado; convidado só assiste | passou (`NO_BOTS`, `NEED_ACCOUNT`) |
| Começar: cada conta com -$1,000 na reserva | passou |
| Cartas de um jogador não chegam ao outro | passou |
| Mão completa, todos saem e a sala continua guardada | passou; ranking 10 e -10, soma 0 |
| Casual com convidado e bot | passou |
| Página inicial no Chrome | abre com as abas Convidado, Entrar e Criar conta; nenhum erro no console |

Não testado: foto e partida em celular de verdade, outros navegadores, o site acordando depois de dormir.
## Terceira publicação — 2026-12-17, commit `9ac9588`

| Passo | Resultado |
|---|---|
| `/health` | `ok: true`, `db: "up"` |
| Página serve o código novo (botão do troféu e borracha) | passou |
| Dois convidados: um desenha, o outro apaga, e o primeiro recebe a remoção | passou |

Não testado no site: o arrasto com o botão direito de um mouse de verdade e o visual do guaxinim (visto só no computador
local, com o mesmo código).
