# Rastreamento — Poker da Galera

**Não se aplica neste projeto.** Rastreamento distribuído segue um pedido passando por vários serviços. Aqui há
um processo só (Express e Socket.IO juntos) falando com um banco.

O que cumpre esse papel:

- O código da sala (`room`) em cada linha de log liga tudo o que aconteceu numa mesa.
- `hand` liga os acontecimentos de uma mão.
- Erros vêm com o pedido que falhou (`request` para o Socket.IO, `path` para a API).

Reavaliar se o jogo for dividido em mais de um serviço.
