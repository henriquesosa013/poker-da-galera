# Perguntas — Execução do Deploy (Poker da Galera)

Já conferido antes de perguntar: build e 94 testes passando; não há banco de dados nem migração; o único
serviço externo é o Render; não há partidas em andamento, porque este é o primeiro deploy.

## Q1. [Operações] Publicar agora ou deixar para depois?
Publicar exige um repositório no GitHub e uma conta no Render. Criar as contas, entrar nelas e conectar o
Render ao GitHub são passos que só você pode fazer. O commit e o push eu posso fazer.

A. Publicar agora: eu preparo o commit, você cria o repositório e me passa o endereço
B. Depois: só preparar o commit e deixar o passo a passo pronto
C. Não publicar: jogar só na minha rede por enquanto
X. Other (please specify)

[Answer]: A. Publicar agora

## Q2. [Desenvolvimento] O que entra no repositório?
A pasta `referencias-poker/` tem capturas de tela do Discord e não é usada pelo jogo. A pasta `aidlc/` guarda o
registro do projeto, com nomes de pastas do seu computador.

A. Deixar `referencias-poker/` de fora e enviar o resto
B. Enviar tudo, inclusive `referencias-poker/`
X. Other (please specify)

[Answer]: A. Deixar `referencias-poker/` de fora


## Q3. [Operações] Endereço do repositório
Qual é o endereço do repositório vazio que você criou no GitHub? (por exemplo `https://github.com/usuario/poker-da-galera.git`)

[Answer]: https://github.com/henriquesosa013/poker-da-galera.git (a pessoa informou que a conta do GitHub já estava conectada; repositório privado criado pelo navegador dela)

---

# Segunda publicação: contas, Ranqueada e fotos (2026-12-17)

Já conferido antes de perguntar: 133 testes e build passando, 2 testes no MongoDB de verdade, nenhum segredo nos
arquivos. O serviço no Render sai pelas faixas 74.220.48.0/24 e 74.220.56.0/24.

## Q4. [Operações] Publicar agora?
O push na `main` publica sozinho e derruba as partidas em andamento.

A. Sim: commit e push depois que `MONGODB_URI` estiver no Render
B. Só o commit, sem push
C. Ainda não
X. Other (please specify)

[Answer]: A. Sim: commit e push

## Q5. [Segurança] Posso ajustar o acesso no Atlas?
Liberar as duas faixas do Render na lista de IPs e trocar a permissão do usuário de administrador para leitura e
escrita. A permissão vale para os bancos desse cluster, que só tem o jogo, para o teste com banco temporário
continuar funcionando.

A. Sim, as duas mudanças
B. Só as faixas de IP
C. Eu mesmo faço
X. Other (please specify)

[Answer]: A. Sim, as duas mudanças (feitas e conferidas em 2026-12-17)

---

# Terceira publicação: ajustes do Step 43 (2026-12-17)

## Q6. [Operações] Publicar os ajustes agora?
Troféu alinhado, borracha no botão direito, avisos do lobby menores e o guaxinim. O push derruba as partidas em
andamento.

A. Sim: commit e push
B. Só o commit
C. Ainda não
X. Other (please specify)

[Answer]: A. Sim: commit e push

---

# Quarta publicação: borracha do Paint, showdown um de cada vez e correção do START GAME (2026-12-17)

## Q7. [Operações] Publicar agora?
O push derruba as partidas em andamento.

A. Sim: commit e push
B. Só o commit
C. Ainda não
X. Other (please specify)

[Answer]: A. Sim: commit e push
