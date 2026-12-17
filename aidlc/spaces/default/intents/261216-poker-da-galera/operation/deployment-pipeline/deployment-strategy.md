# Estratégia de deploy — Poker da Galera

## Estratégia escolhida: troca simples com checagem de saúde (rolling de uma instância)

O Render sobe a versão nova ao lado da antiga, espera `GET /health` responder 200 e só então passa o tráfego
para ela e desliga a antiga. Não há blue/green nem canary: com um só serviço no plano gratuito e poucos
jogadores, isso seria mais complexidade do que o projeto pede.

### Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Blue/green com dois serviços | dobra o custo e a manutenção; as partidas em andamento não migrariam de um serviço para o outro de qualquer jeito |
| Canary | exige tráfego e métricas que o projeto não tem |
| Deploy manual | você escolheu o automático (Q1 = A) |

## O que acontece com quem está jogando

| Situação | Efeito |
|---|---|
| Deploy termina com sucesso | o servidor antigo é desligado; **salas Casuais e mãos em andamento são perdidas**. Salas Ranqueadas ficam, com as reservas do fim da última mão |
| Cliente aberto durante o deploy | o Socket.IO reconecta sozinho; na Casual, vê uma mensagem de sala não encontrada; na Ranqueada, entra de novo pelo mesmo link |
| Servidor antigo e novo juntos por instantes | o novo assume a sala guardada e o antigo não consegue mais gravar nela |
| Build falha | nada muda: o serviço antigo continua no ar |
| `/health` não responde na versão nova | o Render não troca o tráfego e mantém a versão antiga |

## Ambientes e promoção

Um ambiente só: produção (Q2 = A). Cada push na `main` vai direto para produção.

## Verificação depois de publicar (smoke test)

1. Abrir `https://<seu-serviço>.onrender.com/health`: deve mostrar `{"ok":true,"rooms":0}`.
2. Abrir a página inicial, criar uma sala, adicionar um bot e começar uma mão.
3. Abrir o link da sala em outra aba e entrar como outro jogador.
4. Criar uma conta, sair e entrar de novo.
5. Com duas contas, jogar uma mão Ranqueada e conferir a reserva e o ranking.

Se algum passo falhar, siga o `rollback-runbook.md`.

## Condições para abortar

- Build falhou no Render (a versão antiga segue no ar, não há o que desfazer; corrigir e dar novo push).
- `/health` fora do ar depois de publicado, ou qualquer passo do smoke test falhando: fazer o rollback.

## Observações

- Primeiro acesso depois de um período parado no plano gratuito demora alguns segundos (o serviço "acorda").
- Banco: coleções e índices são criados sozinhos na primeira conexão. Não há dados antigos a migrar nesta publicação.
- `/health` não depende do banco, de propósito: com o banco fora do ar, o Casual continua no ar.

## Atualização — 2026-12-17

A estratégia não muda para os ajustes do Step 43 (troféu, borracha, avisos do lobby, guaxinim). Na conferência depois
de publicar, `/health` agora mostra também `db`, `online` e `uptimeS`: confira `db: "up"`.

A borracha como a do Paint (Step 44) também não muda a estratégia.

O showdown um de cada vez (Step 45) e a correção do START GAME (Step 46) também não mudam a estratégia.
