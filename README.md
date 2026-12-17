# Poker da Galera

Texas Hold'em multiplayer no navegador, para jogar ao vivo com os amigos. Visual cartoon,
animações e sons próprios (nada do Discord). Toda a lógica do jogo roda no servidor.

- Backend: Node.js + Express + Socket.IO
- Frontend: Vite + React, Framer Motion (interface) + GSAP (sequências maiores), Howler.js (sons)
- Dados: MongoDB com Mongoose (contas, fotos e salas Ranqueadas); opcional, sem ele só o modo Casual funciona
- Testes: Jest
- Deploy: um único serviço no Render (serve o front compilado e o Socket.IO)

## Como rodar localmente

Requisitos: Node.js 24 (ou 22.18 em diante).

```bash
npm install
npm run dev
```

Abra http://localhost:5173. O `npm run dev` sobe o servidor (porta 3001) e o Vite (porta 5173) juntos;
o Vite repassa o Socket.IO para o servidor.

### Contas e modo Ranqueada

Precisam de um MongoDB. Copie `.env.example` para `.env` e preencha `MONGODB_URI` com o endereço do seu banco
(por exemplo, um cluster gratuito do MongoDB Atlas). O `.env` nunca vai para o GitHub.

Para só experimentar, sem banco, use a versão em memória (as contas somem quando o servidor para):

```bash
npm run build
MEMORY_DB=1 npm start                  # Git Bash, macOS, Linux
$env:MEMORY_DB='1'; npm start          # PowerShell
```

Para rodar como em produção (um único processo):

```bash
npm run build   # compila o front-end para dist/
npm start       # servidor em http://localhost:3001 (ou a porta de PORT)
```

## Como testar com várias abas

1. Abra http://localhost:5173 em uma aba, escolha nome e personagem e clique em **Criar sala**.
2. Clique em **INVITE** para copiar o link da sala (`/sala/ABC123`).
3. Abra o link em outras abas (de preferência uma janela anônima por jogador, porque o nome, o
   personagem e a sessão ficam no `localStorage` do navegador) e entre com outros nomes.
4. Com 2 ou mais jogadores sentados, o host clica em **START GAME**. **Add Bot** completa a mesa.
5. Para testar a reconexão, atualize uma aba no meio da mão: o jogador volta ao mesmo lugar com as
   mesmas cartas. Para testar espectador, entre com **Só assistir** e use **JOIN TABLE** para sentar.

## Testes

```bash
npm test
```

São 133 testes: contas, reserva, modo Ranqueada, sala guardada, baralho, avaliador de mãos, side pots, raise mínimo, fluxo de uma mão
completa, bots, salas (inclusive privacidade das cartas), integração por socket com dois clientes
reais e a matemática do painel de raise. Nenhum precisa de banco.

Com o `.env` preenchido, `npm run test:banco` confere o acesso ao MongoDB de verdade, num banco temporário que é
apagado no fim.

## Como fazer o deploy no Render

O repositório já traz o `render.yaml`.

1. Suba o código para um repositório no GitHub.
2. No Render, escolha **New > Blueprint** e aponte para o repositório (ou crie um **Web Service**
   manualmente com os comandos abaixo).
3. Comandos, caso crie à mão:
   - Build: `npm install --include=dev && npm run build`
   - Start: `npm start`
   - Health check: `/health`
4. O Render define a variável `PORT` sozinho. Para ter contas e modo Ranqueada, preencha `MONGODB_URI` em
   **Environment**, no painel do serviço. Sem ela, o jogo funciona só no modo Casual.

Avisos importantes:

- As partidas em andamento e as salas Casuais ficam **só em memória**. Se o servidor reiniciar (deploy novo, plano
  gratuito que "dorme" depois de um tempo parado), elas somem e quem está jogando volta à tela de entrada.
- A sala Ranqueada continua existindo, com o mesmo código: ela volta ao lobby e cada pessoa recupera as fichas que
  tinha no fim da última mão.
- No plano gratuito do Render o primeiro acesso depois de um período parado demora alguns segundos.

## Como o jogo funciona (resumo)

- **Segurança**: baralho (`crypto.randomInt`), embaralhar, distribuir, apostas, turnos, avaliação das
  mãos e vencedor ficam no servidor. Cada jogador recebe só as próprias cartas; as dos outros só
  chegam no showdown, e só as que foram mostradas. O servidor valida toda ação (vez, valor mínimo do
  raise, fichas).
- **Motor puro**: `server/engine/PokerGame.js` não depende de Socket.IO nem de relógio global.
- **Eventos**: o servidor envia o estado (`room:state`) e os eventos da mesa (`game:event`, como
  `handEnded` e `playerFolded`). As animações e os sons do cliente nascem desses eventos, então todos
  na sala veem a mesma coisa ao mesmo tempo.
- **Sons**: sintetizados por Web Audio (sem arquivos de terceiros) e tocados pelo Howler.js.

## Estrutura

```
server/
  engine/    cartas, avaliador de mãos, side pots, motor da partida e bots
  rooms/     salas, host, espectadores, bots, temporizadores, reconexão, reserva e sala guardada
  accounts/  contas, senhas, sessões e fotos
  db/        acesso ao MongoDB (Mongoose) e versão em memória
  net/       Socket.IO
  tests/     testes Jest
client/
  src/       telas, componentes, animações (GSAP/Framer Motion), sons e estado
```

## Contas, Ranqueada e reserva

- **Conta**: usuário e senha, sem e-mail, então não há como recuperar uma senha esquecida. Dá para trocar o personagem
  e enviar uma foto. Convidados jogam no modo Casual.
- **Ranqueada**: no lobby, o host clica em CASUAL, no centro da mesa, e escolhe RANQUEADA. Só contas, sem bots.
- **Reserva**: é própria de cada sala. Cada entrada ou recomeço tira $1,000 dela (pode ficar negativa) e, ao sair, as
  fichas voltam. O troféu no topo mostra o ranking da sala.
- **15 dias**: a sala Ranqueada é apagada, com as reservas, depois de 15 dias sem ninguém entrar.

## Monitoramento

- `/health` mostra se o site está no ar (`ok`), se o banco responde (`db`) e quantas pessoas estão jogando (`online`).
- O servidor escreve uma linha JSON por acontecimento (salas, mãos, contas, erros), sem nomes, senhas nem cartas. No
  Render, em **Logs**, busque por `"level":"error"` para ver só os erros.

## Lápis

Quem está sentado pode ligar o lápis (botão no topo, à direita) e desenhar em branco no feltro. Todos na sala
veem na hora, e a mesa é limpa quando a mão termina.

## Fora desta versão

XP, nível e a faixa "LEVEL UP!", música de fundo, ranking geral entre salas e recuperação de senha.
