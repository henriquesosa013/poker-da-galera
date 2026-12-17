# Buscas nos logs — Poker da Galera

O servidor escreve uma linha JSON por acontecimento, sem nomes de jogadores, senhas, tokens ou cartas. Exemplo:

```json
{"t":"2026-12-17T13:55:09.707Z","level":"info","event":"hand.ended","room":"X6YNNL","mode":"RANKED","hand":12,"players":4}
```

No Render: serviço `poker-da-galera`, **Logs**, campo de busca. Os logs ficam guardados por 7 dias (plano Hobby).

## Buscas prontas

| Pergunta | Buscar |
|---|---|
| Tudo que deu errado | `"level":"error"` |
| Avisos (banco, gravação, tentativas) | `"level":"warn"` |
| O servidor reiniciou? | `server.started` (e `server.stopping` logo antes, se foi publicação) |
| O banco caiu? | `db.error` ou `db.unavailable` |
| O banco voltou? | `db.connected` |
| Quantas mãos foram jogadas | `hand.ended` |
| Partidas Ranqueadas | `"mode":"RANKED"` |
| Uma sala específica | o código dela, por exemplo `X6YNNL` |
| Quem entrou e saiu (só contagens) | `member.joined` ou `member.left` |
| Quedas de conexão | `member.disconnected` |
| Contas novas | `account.created` |
| Tentativas de senha erradas | `login.refused` |
| Gravação de sala com problema | `room.save_failed` ou `room.taken_over` |

## Acontecimentos registrados

| Evento | Quando | Campos |
|---|---|---|
| `server.started` / `server.stopping` | o servidor sobe / vai desligar | porta, banco configurado, salas e pessoas no momento |
| `db.connected` / `db.error` / `db.unavailable` | estado do banco | detalhe do erro, sem o endereço |
| `room.created` / `room.reopened` / `room.closed` | salas | código, modo, quantas salas abertas |
| `room.mode` / `room.save_failed` / `room.taken_over` | Ranqueada | código |
| `game.started` / `game.ended` / `hand.ended` | partidas | código, modo, mão, jogadores |
| `member.joined` / `member.left` / `member.disconnected` / `member.reconnected` | presença | código, papel, quantos online |
| `account.created` / `login.ok` / `login.refused` / `account.signup_limited` | contas | motivo da recusa |
| `http.error` / `socket.error` / `room.timer_error` / `server.unhandled_rejection` | erros inesperados | pedido e erro resumido |

Um teste automatizado (`server/tests/log.test.js`) confere que nomes, senhas, tokens e cartas não aparecem no registro.
