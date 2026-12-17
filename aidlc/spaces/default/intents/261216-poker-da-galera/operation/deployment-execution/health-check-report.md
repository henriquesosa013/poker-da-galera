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
