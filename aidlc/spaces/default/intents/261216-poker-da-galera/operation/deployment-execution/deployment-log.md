# Registro do deploy — Poker da Galera

## Resumo

| Item | Valor |
|---|---|
| Resultado | **no ar** |
| Endereço | https://poker-da-galera.onrender.com |
| Data | 2026-12-16 |
| Versão publicada | commit `9db39e5`, branch `main` |
| Repositório | `henriquesosa013/poker-da-galera` (GitHub, privado) |
| Plataforma | Render, plano Free, serviço `srv-dchko6s0916s73dkcdkg` |
| Duração do deploy | 31,2 s |
| Banco de dados | não existe; nenhuma migração |

## Antes de publicar

| Verificação | Resultado |
|---|---|
| Testes (`npm test`) | 94 de 94 passaram |
| Build (`npm run build`) | concluído; só o aviso de arquivo JS grande (590 kB) |
| Cópia limpa do repositório, em modo de produção | instalou, compilou, abriu e criou sala |
| Busca por segredos e dados pessoais nos arquivos | nada encontrado |
| `referencias-poker/` | fora do repositório, como decidido (Q2) |

## O que foi feito

1. Commit do jogo na `main`.
2. Repositório privado criado no GitHub e código enviado.
3. Blueprint criado no Render a partir do `render.yaml`, com plano Free confirmado.
4. Build, início e checagem de saúde concluídos; serviço marcado como "Live".
5. Teste de fumaça no endereço publicado (`smoke-test-results.md`).

## Como desfazer

Este é o primeiro deploy, então ainda **não existe versão anterior** para a qual voltar. Se algo grave
aparecer, corrija e dê novo push, ou suspenda o serviço no painel do Render. A partir do segundo deploy,
vale o `rollback-runbook.md`.

## Daqui para a frente

- Todo push na `main` publica sozinho e **derruba as partidas em andamento**.
- No plano Free o serviço dorme quando fica parado. O Render avisa que o primeiro acesso depois disso pode
  demorar 50 segundos ou mais.

## Segunda publicação — 2026-12-17

| Item | Valor |
|---|---|
| Resultado | **no ar** |
| Versão | commit `6daf2a7` (contas, Ranqueada, reserva por sala, salas guardadas, foto) |
| Duração | 31,5 s, publicação automática pelo push |
| Banco | MongoDB Atlas, projeto "Poker da Galera", cluster gratuito `poker` (Oregon), banco `poker_da_galera` |
| Como voltar | Render, Events: Rollback para `9db39e5`. Os dados do banco ficam intactos |

Antes do push:

1. Projeto e cluster gratuito criados no Atlas, a pedido da pessoa; o cluster PROJETOS não foi tocado.
2. Lista de IPs do Atlas: o IP da pessoa e as duas faixas de saída do Render (74.220.48.0/24 e 74.220.56.0/24),
   sem `0.0.0.0/0`. Conferido na página depois da mudança.
3. Usuário do banco trocado de administrador para leitura e escrita em qualquer banco do cluster.
4. `MONGODB_URI` posta no painel do Render pela própria pessoa.
5. 133 testes, build e 2 testes no banco real passando; nenhum segredo nos arquivos enviados.

Incidente de segurança, sem dano conhecido: a senha que o Atlas gerou sozinho para o usuário do banco apareceu na
conversa por uma falha do filtro de tela, com o cluster ainda vazio. Foi pedido à pessoa que gerasse uma senha nova; isso não foi conferido aqui.
## Terceira publicação — 2026-12-17

| Item | Valor |
|---|---|
| Resultado | **no ar** |
| Versão | commit `9ac9588` (borracha, guaxinim, troféu, avisos do lobby) e, antes dela, `416681b` (registros e `/health`) |
| Conferência | site serviu o código novo cerca de 40 s depois do push |
| Como voltar | Render, Events: Rollback para `416681b` |
