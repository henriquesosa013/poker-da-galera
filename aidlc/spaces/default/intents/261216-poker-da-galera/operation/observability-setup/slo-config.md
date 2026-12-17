# Metas de funcionamento — Poker da Galera

Escolha da pessoa (Q3): **meta leve, sem vigia externo**. Um vigia chamando o site a cada poucos minutos
impediria o plano Free de dormir e gastaria horas gratuitas.

## Metas

| Meta | Medida | Alvo | Janela |
|---|---|---|---|
| Disponível ao jogar | `/health` responde `ok: true` quando conferido antes de jogar | 99% das conferências | 30 dias corridos |
| Contas e Ranqueada | `/health` com `db: "up"` nessas mesmas conferências | 99% | 30 dias corridos |
| Jogada rápida | ação confirmada em menos de 500 ms (NFR4) | 95% das jogadas | medido em teste, não em produção |

O tempo de acordar do plano Free (cerca de 1 minuto) não conta como falha: é o comportamento escolhido do plano.

## Como medir sem ferramenta paga

Anotar cada conferência do ritual de `dashboards.md` (data, `ok`, `db`). Com poucas partidas por mês, cada falha
pesa muito: uma falha em 30 conferências já é 97%. Por isso a meta serve para decidir, não para punir.

## Quando a meta não for cumprida

| Situação | Decisão |
|---|---|
| Caiu uma vez | registrar a causa e seguir |
| Caiu duas vezes no mês pelo mesmo motivo | corrigir esse motivo antes de qualquer novidade |
| O site dormindo atrapalha demais | considerar o plano pago do Render (não dorme) |

O alerta (o e-mail de falha do Render) chega antes da meta estourar: cada queda avisa na hora.
