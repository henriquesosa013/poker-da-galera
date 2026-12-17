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
