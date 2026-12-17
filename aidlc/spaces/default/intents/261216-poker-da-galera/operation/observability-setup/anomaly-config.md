# Detecção de anomalias — Poker da Galera

Sem detecção automática: com poucas partidas por semana não há volume para separar o normal do estranho. Os sinais
abaixo são conferidos à mão, quando algo parecer errado.

| Sinal estranho | Onde ver | Possível causa |
|---|---|---|
| Muitos `login.refused` seguidos | logs | alguém tentando adivinhar senhas; o bloqueio já age sozinho |
| Muitos `account.created` em pouco tempo | logs | criação automática de contas; o limite de 20 por hora por endereço já age |
| Memória subindo sem parar entre publicações | Render, Metrics | algo não está sendo liberado; reiniciar e investigar |
| Ranking com valores enormes | ranking da sala | combinação entre amigos ou defeito; a soma das reservas da sala deve ser 0 |
| Espaço do banco perto de 512 MB | Atlas, Metrics | fotos acumuladas; cada foto tem no máximo 400 kB |
| `room.taken_over` fora de uma publicação | logs | dois servidores ao mesmo tempo, o que não deveria acontecer no plano Free |
