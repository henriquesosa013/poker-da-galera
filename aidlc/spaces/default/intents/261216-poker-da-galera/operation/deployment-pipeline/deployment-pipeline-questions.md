# Perguntas — Pipeline de Deploy (Poker da Galera)

O deploy será no Render, em um único serviço (já descrito no `render.yaml`). Duas decisões mudam o
que escrevo nos documentos.

## Q1. [Operações] Como o deploy deve disparar?
O Render pode publicar sozinho a cada push na branch `main`, ou só quando você apertar "Deploy" no painel.
Para um jogo que você usa ao vivo com amigos, publicar sem querer no meio de uma partida derruba as salas
(elas ficam só em memória).

A. Automático a cada push na `main` (mais simples)
B. Manual: só quando eu apertar Deploy no painel do Render
X. Other (please specify)

[Answer]: A. Automático a cada push na `main`

## Q2. [Operações] Quantos ambientes?
Um segundo serviço serviria de ensaio antes de mexer no que os amigos usam, mas dobra a manutenção
(dois serviços para acompanhar, e no plano gratuito cada um "dorme" quando fica parado).

A. Só produção, um serviço
B. Teste (staging) e produção, dois serviços
X. Other (please specify)

[Answer]: A. Só produção, um serviço
