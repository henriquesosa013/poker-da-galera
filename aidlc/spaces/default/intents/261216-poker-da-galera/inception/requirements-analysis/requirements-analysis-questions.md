# Perguntas — Análise de Requisitos (Poker da Galera)

A especificação que você escreveu já cobre quase tudo. Estas poucas perguntas
fecham os pontos que mudam o que vai ser construído.

## Q1. [Produto] Imagens de referência
A pasta `referencias/` está vazia, então não consigo ver os números citados
na especificação (02a, 02b, 04, 05, 06, 08 a 14). O layout e as animações
estão descritos em texto, mas as imagens mostrariam o ritmo e o clima exatos.
Como seguimos?

A. Seguir só com a descrição em texto; você coloca as imagens depois e eu ajusto o visual
B. Esperar você colocar as imagens em `referencias/` antes de continuar
X. Other (please specify)

[Answer]: X. As imagens de referência estão em `referencias-poker/referencias/` (a pasta certa), não em `referencias/`. Usuário: "C:\Users\aedna\Desktop\Poker AI-DLC\referencias-poker\referencias essa e a pasta certa com as imagens de referencia"

## Q2. [Produto] Onde guardar XP e nível dos jogadores
A especificação pede XP, nível e a faixa "LEVEL UP!", mas não há contas de
usuário. O nível precisa sobreviver entre partidas para fazer sentido.

A. Guardar no navegador de cada jogador (localStorage), sem conta: simples, mas some se limpar os dados do navegador e dá para editar à mão
B. Valer só durante a sessão: o nível volta ao zero quando fechar a aba
C. Guardar no servidor, ligado ao nome do jogador, em arquivo ou banco (no Render gratuito o disco é apagado a cada deploy, então precisaria de um banco externo)
X. Other (please specify)

[Answer]: X. Usuário: "por enquanto essa parte vai ficar de fora" (XP, nível e a faixa "LEVEL UP!" ficam fora desta versão).

## Q3. [Desenvolvimento] Origem dos efeitos sonoros
A especificação aceita sons CC0 da Kenney ou sons gerados por Web Audio. A
música de fundo é opcional e fica fora da primeira versão, a não ser que você
diga o contrário.

A. Gerar tudo com Web Audio: sem arquivos, sem licença, soa sintético e "fofo", fácil de variar o tom
B. Usar pacotes CC0 da Kenney incluídos no repositório: soa mais natural, mas depende de baixar e escolher os arquivos
X. Other (please specify)

[Answer]: A. Web Audio

## Q4. [Desenvolvimento] Ordem de entrega
Suas prioridades são motor correto, depois multiplayer, depois visual,
animações e sons. Esse plano leve gera o código em uma única passada de
construção, e o projeto é grande.

A. Construir tudo nesta rodada, seguindo as prioridades (motor e testes primeiro, depois multiplayer, depois visual, animações e sons)
B. Duas rodadas: nesta, motor, testes, multiplayer e visual básico; animações e sons completos viram um novo trabalho depois
X. Other (please specify)

[Answer]: A. Tudo nesta rodada

---

# Segunda rodada: contas, reserva e foto de perfil

Pedido da pessoa, como escrito: "Quero começar a criar um sistema de Registro e login. adicionar um sistema de
reserva de dinheiro no estilo : criei uma sala > ganhei 2000 do meu amigo > quero sair do jogo > os 2000 vao pra
uma "reserva de dinheiro estilo ranking de quem tem mais dinheiro na reserva" > quero jogar dnv mas ai eu começo
sempre com 1000 e tira 1000 da reserva , caso eu perca os 1000 posso recomeçar com + 1000 mas tira tambem mais
1000 da reserva. tudo isso usando mongodb com moongose. e tanbem quero que o perfil possa adicionar uma foto de
perfil personalizada pra jogar"

## Q5. [Segurança] Como a pessoa entra na conta?
Sem e-mail, o jogo guarda menos dados pessoais, mas quem esquecer a senha não consegue recuperar sozinho.

A. Nome de usuário e senha, sem e-mail
B. E-mail e senha, com recuperação por e-mail (exige mais um serviço, para enviar os e-mails)
X. Other (please specify)

[Answer]: A. Nome de usuário e senha, sem e-mail

## Q6. [Produto] Dá para jogar sem conta?

A. Não: todo mundo precisa de conta para jogar
B. Sim, como convidado: joga com 1000, mas sem reserva, ranking nem foto
X. Other (please specify)

[Answer]: B. Sim, como convidado

## Q7. [Produto] E quando a reserva tem menos de 1000?
Toda conta nova começa sem nada na reserva, então isso acontece já na primeira partida.

A. Entra com 1000 do mesmo jeito: o jogo completa o que faltar e desconta esse empréstimo na saída (entrou com 1000 emprestados e saiu com 3000: 2000 vão para a reserva); quem perde tudo fica em zero, sem dívida
B. A reserva pode ficar negativa: a pessoa fica devendo e aparece assim no ranking
C. Não entra: cada conta recebe um bônus por dia para voltar a jogar
X. Other (please specify)

[Answer]: B. Reserva negativa

## Q8. [Produto] Dinheiro ganho de bots vai para a reserva?
Se valer, dá para subir no ranking jogando sozinho contra bots fáceis.

A. Não: com algum bot na mesa, a partida não mexe na reserva
B. Sim: vale igual
X. Other (please specify)

[Answer]: X. Usuário: "o modo da reserva so conta com a partida sendo Ranqueada. voce pode escolher mudar no inicio da sala quando tem "Casual mesa de amigos" ai voce clica nesse botão e pode escolher mudar pro modo ranqueado que ai nao pode colocar bots."

## Q9. [Produto] O que deve mudar nos requisitos?
Pergunta feita depois que você pediu mudanças na primeira versão.

A. Limite de dívida
B. Convidado na Ranqueada
C. Sair no meio da mão
D. Recuperar a senha
X. Other (please specify)

[Answer]: X. Usuário: "Detalhe quero que a reserva seja propria de cada sala. Porem as salas costumam sumir né? como podemos solucionar esse problema? da pra fazer a sala durar 15 dias se ninguem entrar ela sumir?" (Solução: a sala Ranqueada fica guardada no MongoDB e some depois de 15 dias sem ninguém entrar.)
