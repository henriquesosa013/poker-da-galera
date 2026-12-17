# Alarmes — Poker da Galera

Escolha da pessoa (Q2): **e-mail só quando algo falhar**. Já está assim na conta do Render (conferido em
2026-12-17): destino Email, padrão "Only failure notifications".

## O que chega por e-mail

| Evento do Render | Gravidade | O que fazer |
|---|---|---|
| Publicação ou build falhou | média: a versão anterior continua no ar | ver o log do build, corrigir e dar novo push |
| Serviço ficou sem resposta (`/health` falhando) | alta: o site caiu | `rollback-runbook.md`, opção 1 |
| Serviço suspenso por falhar ao iniciar várias vezes em 24 h | alta | ver os logs de início; `MONGODB_URI` errada não derruba o servidor, então procure outra causa |

Referência: https://render.com/docs/notifications

## O que não chega por e-mail (olhar quando jogar)

| Situação | Como perceber | O que fazer |
|---|---|---|
| Banco fora do ar | `/health` com `db: "down"`; logs `db.error` | Atlas: cluster pausado? IP da lista mudou? senha trocada sem atualizar o Render? |
| Muitos logins recusados | logs `login.refused` com `reason: "too_many"` | alguém tentando adivinhar senha; o bloqueio de 15 minutos já age sozinho |
| Gravação de sala falhando | logs `room.save_failed` | o servidor tenta de novo a cada 5 s; se continuar, ver o banco |
| Horas gratuitas acabando | Render, Billing | 750 horas por mês bastam para um serviço ligado o mês todo |

## Gravidade e responsável

Projeto pessoal: uma pessoa só responde por tudo, sem plantão. Ajuda da plataforma: https://status.render.com e
https://status.mongodb.com. Os avisos chegam no e-mail da conta do Render.

Não há alarme de desempenho: com poucos jogadores, avisos de lentidão gerariam mais ruído do que ajuda.
