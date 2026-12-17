# Checagem de saúde — Poker da Galera

Medido em 2026-12-16, logo depois do deploy, de um único computador. **Serviço saudável.**

## Resultado

| Medida | Valor |
|---|---|
| `GET /health` | 10 de 10 respostas 200 |
| Conteúdo | `{"ok":true,"rooms":0}` |
| Tempo de resposta do `/health` | 205 a 325 ms |
| Tempo para confirmar uma jogada | 184 a 197 ms (8 jogadas) |
| Salas abertas depois do teste por script | 0 |

Na máquina local, 95% das jogadas eram confirmadas em até 7 ms. A diferença no site publicado deve ser quase toda
distância até o servidor.

## Limites desta medição

- É uma amostra pequena, com o serviço acordado e quase sem uso. Não é medida de disponibilidade.
- O teste de carga (5 salas com 8 jogadores) foi feito só localmente, não no plano Free do Render.
- O Render usa o mesmo `/health` para decidir se uma versão nova pode receber tráfego.

## Segunda publicação — 2026-12-17

| Medida | Valor |
|---|---|
| `/health` | 10 de 10 respostas 200, de 201 a 751 ms |
| Jogada até a confirmação | 192 ms |
| Criar conta | 1,7 a 2,0 s |
| Entrar na conta | 1,4 s |
| Banco | conectado; contas, sessões e salas gravadas e lidas |

Criar conta e entrar são lentos de propósito: o servidor gratuito tem pouco processador, e o cálculo que protege a
senha é pesado. Não afeta o jogo, só esses dois momentos. `/health` não depende do banco, então ele fica no ar mesmo
com o banco fora.
## Terceira publicação — 2026-12-17

`/health` respondeu `{"ok":true,"rooms":0,"online":0,"db":"up","uptimeS":16}` logo depois da troca de versão.
