# Runbook de rollback — Poker da Galera

Responsável e aprovador: você (projeto pessoal, uma pessoa só). Não há escalonamento nem plantão.
Contato em caso de problema da própria plataforma: painel de status do Render (https://status.render.com).

## Quando fazer rollback

- A versão publicada não abre, ou `/health` não responde.
- O smoke test depois do deploy falha (criar sala, bot, começar mão, entrar por outra aba).
- Um erro novo aparece nos logs do Render logo depois de uma publicação.

## Opção 1: voltar para o deploy anterior pelo painel do Render (mais rápido)

1. Abra o painel do Render e entre no serviço `poker-da-galera`.
2. Vá em **Events** (ou **Deploys**), escolha o último deploy que funcionava e use a ação de reverter
   ("Rollback" / "Redeploy" desse deploy). O Render publica de novo aquela versão já compilada.
3. **Desligue o Auto-Deploy** nas configurações do serviço antes de reverter. Se ele ficar ligado, o próximo
   push na `main` publica por cima da versão restaurada.
4. Espere o status do serviço ficar "Live" e faça o smoke test do `deployment-strategy.md`.

## Opção 2: desfazer o commit e publicar de novo

1. No seu computador, na branch `main`, identifique o commit ruim: `git log --oneline`.
2. Desfaça com um commit novo, sem reescrever a história: `git revert <commit>`.
3. Rode `npm test` e `npm run build`.
4. `git push origin main`. O Auto-Deploy publica a versão corrigida.
5. Faça o smoke test.

Use esta opção quando a correção deve ficar registrada no histórico, ou quando o deploy anterior no painel
também tinha o defeito.

## Efeito do rollback sobre quem joga

Reverter também reinicia o servidor: **todas as salas e mãos em andamento somem**. Avise os amigos antes,
se possível, e peça que criem uma sala nova.

## Como confirmar que deu certo

1. `GET /health` responde `{"ok":true,"rooms":0}`.
2. Smoke test completo (criar sala, bot, mão, segunda aba).
3. Logs do Render sem erros novos.

## Depois do rollback

- Anote o que deu errado e o commit responsável.
- Corrija em outra branch, rode `npm test` e `npm run build`, e só então junte na `main`.
- Religue o Auto-Deploy no painel (ou deixe como está, se preferir publicar à mão).

## Pontos que este runbook não cobre

- Banco de dados: não existe, então não há dados a restaurar.
- O rollback pelo painel não foi ensaiado ainda: faça um teste uma vez, com o jogo vazio, para conhecer os botões.
