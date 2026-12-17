# Configuração de CD — Poker da Galera

## Resumo

- Plataforma: Render, um único serviço web (`poker-da-galera`), descrito em `render.yaml`.
- Disparo: **automático a cada push na branch `main`** (resposta Q1 = A).
- Ambientes: **só produção** (resposta Q2 = A).
- Não há pipeline de CI neste plano (a etapa foi pulada): a verificação antes de publicar é feita por você, na sua máquina, com os comandos abaixo.

## Fluxo

```
seu computador                         GitHub                     Render
--------------                         ------                     ------
npm test        (tem que passar)
npm run build   (tem que compilar)
git push origin main  ----------->  branch main  --------->  build: npm install --include=dev && npm run build
                                                              start: npm start
                                                              checagem: GET /health  (200 = servico no ar)
                                                              troca o servico antigo pelo novo
```

## Arquivo de configuração (`render.yaml`)

| Campo | Valor | Por quê |
|---|---|---|
| `type` / `runtime` | `web` / `node` | um processo serve o front compilado e o Socket.IO |
| `plan` | `free` | projeto pessoal; o serviço "dorme" depois de um tempo parado e o primeiro acesso demora alguns segundos |
| `branch` | `main` | única branch publicada |
| `autoDeploy` | `true` | publica a cada push na `main` |
| `buildCommand` | `npm install --include=dev && npm run build` | o Vite fica em `devDependencies` e é necessário para compilar |
| `startCommand` | `npm start` | `node server/index.js`, usa a variável `PORT` do Render |
| `healthCheckPath` | `/health` | o Render só passa o tráfego para a versão nova quando `/health` responde 200 |
| `NODE_VERSION` | `24` | versão em que o projeto foi testado; os pacotes exigem 22.18 ou mais nova |

## Portões antes de publicar (feitos por você, a mão)

| Portão | Comando | Passa quando |
|---|---|---|
| Testes | `npm test` | todos passam (hoje: 94) |
| Build | `npm run build` | termina sem erro |
| Partida de fumaça local | `npm start` e abrir `http://localhost:3001` | criar sala, adicionar bot e começar uma mão funciona |

Como não há CI, nada impede um push com teste quebrado: o Render só barra a publicação se o **build** falhar
ou se `/health` não responder. Os testes não rodam lá.

## Aprovação de produção

Você é o único aprovador. Não há portão adicional: o push na `main` é a aprovação.

## Promoção entre ambientes

| Ambiente | Existe? | Gatilho |
|---|---|---|
| desenvolvimento | só na sua máquina (`npm run dev`) | manual |
| teste (staging) | não | — |
| produção | sim, um serviço no Render | push na `main` |

## Feature flags

Não há. O projeto é pequeno e tem um único ambiente; funcionalidade incompleta fica fora da `main` até
estar pronta. (Pressuposto: o escopo não pediu flags.)

## Cuidado importante: publicar derruba as partidas em andamento

As salas ficam só em memória. Cada publicação reinicia o servidor, então **todas as salas e mãos em andamento
somem** e quem está jogando volta à tela inicial. Com deploy automático, isso acontece a cada push na `main`.

Formas de evitar surpresa:

- Não dê push na `main` quando houver partida em andamento.
- Para guardar mudanças sem publicar, trabalhe em outra branch e junte na `main` só quando for publicar.
- Para pausar as publicações automáticas, desligue "Auto-Deploy" no painel do Render (Settings do serviço);
  para voltar ao modo manual de vez, mude `autoDeploy` para `false` no `render.yaml`.
