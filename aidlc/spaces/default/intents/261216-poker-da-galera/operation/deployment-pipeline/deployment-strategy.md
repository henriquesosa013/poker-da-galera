# Estratégia de deploy — Poker da Galera

## Estratégia escolhida: troca simples com checagem de saúde (rolling de uma instância)

O Render sobe a versão nova ao lado da antiga, espera `GET /health` responder 200 e só então passa o tráfego
para ela e desliga a antiga. Não há blue/green nem canary: com um só serviço no plano gratuito e poucos
jogadores, isso seria mais complexidade do que o projeto pede.

### Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Blue/green com dois serviços | dobra o custo e a manutenção; as salas em memória não migrariam de um serviço para o outro de qualquer jeito |
| Canary | exige tráfego e métricas que o projeto não tem |
| Deploy manual | você escolheu o automático (Q1 = A) |

## O que acontece com quem está jogando

| Situação | Efeito |
|---|---|
| Deploy termina com sucesso | o servidor antigo é desligado e **todas as salas e mãos em andamento são perdidas** (ficam só em memória) |
| Cliente aberto durante o deploy | o Socket.IO reconecta sozinho; como a sala não existe mais, o jogador vê uma mensagem de sala não encontrada e volta à tela inicial |
| Build falha | nada muda: o serviço antigo continua no ar |
| `/health` não responde na versão nova | o Render não troca o tráfego e mantém a versão antiga |

## Ambientes e promoção

Um ambiente só: produção (Q2 = A). Cada push na `main` vai direto para produção.

## Verificação depois de publicar (smoke test)

1. Abrir `https://<seu-serviço>.onrender.com/health`: deve mostrar `{"ok":true,"rooms":0}`.
2. Abrir a página inicial, criar uma sala, adicionar um bot e começar uma mão.
3. Abrir o link da sala em outra aba e entrar como outro jogador.

Se algum passo falhar, siga o `rollback-runbook.md`.

## Condições para abortar

- Build falhou no Render (a versão antiga segue no ar, não há o que desfazer; corrigir e dar novo push).
- `/health` fora do ar depois de publicado, ou qualquer passo do smoke test falhando: fazer o rollback.

## Observações

- Primeiro acesso depois de um período parado no plano gratuito demora alguns segundos (o serviço "acorda").
- Nenhum banco de dados: não há migração de dados a coordenar em um deploy.
