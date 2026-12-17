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
