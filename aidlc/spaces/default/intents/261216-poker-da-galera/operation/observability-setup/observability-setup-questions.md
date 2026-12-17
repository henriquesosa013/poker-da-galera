# Perguntas — Monitoramento (Poker da Galera)

Já conferido antes de perguntar:

- O Render mostra gráficos de CPU, memória e acessos, e guarda logs e gráficos por **7 dias** no plano Hobby
  (https://render.com/docs/logging e https://render.com/docs/service-metrics).
- O servidor hoje só escreve no log quando sobe e quando acontece um erro inesperado.
- O serviço dorme depois de **15 minutos** sem tráfego e leva cerca de 1 minuto para acordar
  (https://render.com/docs/free).
- É um processo só, sem banco nem outros serviços, então não há o que rastrear entre serviços.

## Q1. [Operações] O que acompanhar?
Com mais registros no log, dá para saber depois se uma sala caiu, quantas pessoas jogavam ou se o servidor
reiniciou. Isso exige mudar um pouco o código e publicar de novo.

A. Só o que o Render já mostra, sem mudar o código
B. O que o Render mostra, mais registros no servidor: sala criada e encerrada, entradas e quedas, mãos jogadas e erros, sem nomes nem cartas
X. Other (please specify)

[Answer]:

## Q2. [Operações] Como você quer ser avisado de problemas?
O Render pode mandar e-mail quando uma publicação falha ou quando o serviço para de responder. A opção fica no
painel da sua conta.

A. E-mail só quando algo falhar
B. Sem avisos: eu olho o painel quando precisar
X. Other (please specify)

[Answer]: A. E-mail só quando algo falhar

## Q3. [Operações] Qual meta de funcionamento faz sentido?
Vigiar o site o tempo todo exige um serviço externo chamando o jogo a cada poucos minutos, o que também impede
que ele durma. O tempo de acordar não conta como falha em nenhuma das opções.

A. Meta leve: 99% das checagens que você fizer antes de jogar funcionam, em 30 dias, sem vigia externo
B. Vigia externo gratuito checando o site a cada 5 minutos, com meta de 99% em 30 dias (precisa de uma conta nova, criada por você)
X. Other (please specify)

[Answer]: A. Meta leve, sem vigia externo
