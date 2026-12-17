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
