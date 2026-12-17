# Resumo de Build e Teste — Poker da Galera

## Status geral

- Build: sucesso (`npm run build`).
- Testes: 133 de 133 passando (14 arquivos), mais 2 de 2 contra o MongoDB Atlas.
- Pré-requisitos: Node.js 24 (ou 22.18 em diante). MongoDB só para contas e Ranqueada.

## Inventário dos tipos de teste

Estratégia Minimal: testes unitários e de integração vindos da construção, sem arquivos extras de instruções. Além
deles, esta etapa rodou carga, segurança das contas e uma partida no banco real, registradas em `test-results.md`.

## Expectativas de cobertura

- Não há piso de cobertura de linhas no plano express.
- Por requisito: os 112 itens rastreados têm arquivo-alvo em `cross-unit-traceability.md`.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-METHOD | Testing Contract, `code-generation-plan.md` (test-after, Minimal) | testes escritos e rodados depois de cada camada, todos passando | 133 de 133 passaram | `test-results.md`, saída 0 | build-and-test | Met |
| TC-SUITE | Testing Contract, scope floor (existing suite green) | os 94 testes anteriores continuam passando | 0 falhas, 0 ignorados | `test-results.md` | build-and-test | Met |
| TC-CI | Testing Contract, testes em CI antes do merge | n/a | n/a | o plano não roda CI Pipeline | build-and-test | N/A |
| TC-COVERAGE | Testing Contract, piso de cobertura de linhas | n/a | n/a | o plano express não define piso | build-and-test | N/A |

## Requisitos não funcionais do documento de requisitos (informativo)

| NFR | Alvo | Resultado | Situação |
|---|---|---|---|
| NFR1 | nenhuma carta fechada de outro jogador chega ao cliente | testado para jogadores, espectador e eventos | Atendido |
| NFR2 | 100% das embaralhadas por `crypto.randomInt` | confirmado por teste | Atendido |
| NFR3 | animações a 60 fps sem travar | sem medição confiável | **Não confirmado** |
| NFR4 | estado chega a todos em menos de 500 ms | p95 de 7 ms em rede local; cerca de 0,2 s no site publicado antes | Atendido |
| NFR5 | motor testável sem rede, suíte do motor abaixo de 30 s | suíte inteira em cerca de 10 s | Atendido |
| NFR6 | 5 salas de 8 jogadores | 5 Ranqueadas, 40 contas, nenhuma jogada recusada | Atendido |
| NFR7 | Chrome, Edge, Firefox e Safari; desktop e celular | visto só em Chrome, nos dois tamanhos | **Verificado em parte** |
| NFR8 | sem assets, nomes ou marca do Discord | 0 ocorrências | Atendido |
| NFR9 | contas, fotos e salas Ranqueadas sobrevivem a reinícios | sala voltou com as reservas no MongoDB real | Atendido |
| NFR10 | senhas e sessões protegidas, limite de tentativas | todos os pontos testados | Atendido |
| NFR11 | soma das reservas com as fichas sempre 0 | 4000 passos aleatórios e 898 gravações sob carga | Atendido |
| NFR12 | sem banco, o Casual funciona | testado pela rede | Atendido |
| NFR13 | segredos só em variáveis de ambiente | busca nos arquivos sem ocorrências | Atendido |

## Avaliação de prontidão

- Pronto para build e para teste: sim.
- Pronto para implantação: sim, depois de duas configurações que são da pessoa: `MONGODB_URI` no painel do Render e
  o acesso do Render liberado no Atlas. Sem elas, o site sobe só com o modo Casual.

## Limitações conhecidas e pendências

- O computador e o site vão usar o mesmo banco (`poker_da_galera`) enquanto usarem o mesmo endereço.
- O usuário do banco foi reduzido de administrador para leitura e escrita em 2026-12-17.
- Senha esquecida não tem recuperação, por escolha (sem e-mail).
- Sem medição de fluidez, sem teste em aparelho real nem em outros navegadores, e nenhum som foi ouvido.
- Não há testes automatizados em navegador.

## Atualização — 2026-12-17

Depois do monitoramento e dos ajustes do Step 43 (troféu, borracha, avisos do lobby, guaxinim): build ok, 138 de 138
testes no comando da construção e 2 de 2 no banco real. A matriz acima continua valendo (TC-METHOD e TC-SUITE: Met).

## Atualização — borracha como a do Paint

Build ok, 137 de 137 testes no comando da construção e 2 de 2 no banco real. TC-METHOD e TC-SUITE continuam Met.

## Atualização — showdown um de cada vez e correção da gravação no START GAME

140 de 140 testes, 2 de 2 no banco, carga sem nenhuma diferença na soma em 3 rodadas depois da correção. A carga
encontrou um defeito anterior (gravação no meio da mão quando START GAME era repetido), corrigido com teste; ver
`test-results.md`. TC-METHOD e TC-SUITE: Met.
