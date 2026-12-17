# Painéis — Poker da Galera

Não há painel próprio: o projeto usa o que o Render e o MongoDB Atlas já mostram, de graça. Cada sinal abaixo
tem onde olhar.

## Sinais principais

| Sinal | O que mostra | Onde olhar | Guardado por |
|---|---|---|---|
| No ar | o site responde | `https://poker-da-galera.onrender.com/health`: `ok: true` | na hora |
| Banco | contas e Ranqueada funcionando | `/health`, campo `db`: `up`, `down` ou `off` | na hora |
| Movimento | pessoas jogando agora | `/health`, campos `online` e `rooms` | na hora |
| Erros | falhas do servidor | Render, serviço, **Logs**, filtro `"level":"error"` | 7 dias |
| Lentidão | tempo de resposta | Render, serviço, **Metrics**, HTTP requests | 7 dias |
| Saturação | CPU e memória | Render, serviço, **Metrics** (o plano Free tem 512 MB) | 7 dias |
| Banco por dentro | conexões, espaço usado (limite de 512 MB) | Atlas, projeto "Poker da Galera", cluster `poker`, **Metrics** | conforme o Atlas |

## Como ler o `/health`

```json
{ "ok": true, "rooms": 2, "online": 5, "db": "up", "uptimeS": 3120 }
```

- `ok` falso ou página fora do ar: o servidor caiu ou está acordando (leva cerca de 1 minuto no plano Free).
- `db: "down"`: o Casual segue funcionando; contas e Ranqueada não. Ver `alarms.md`.
- `uptimeS` pequeno sem publicação recente: o servidor reiniciou sozinho; procure `server.started` nos logs.

## Ritual antes de jogar com a galera

1. Abrir o site (acorda o servidor se ele estiver dormindo).
2. Abrir `/health` e conferir `ok: true` e `db: "up"`.
3. Se algo estiver errado, seguir `alarms.md`.
