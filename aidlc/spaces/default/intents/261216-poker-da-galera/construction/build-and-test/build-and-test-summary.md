# Resumo de Build e Teste — Poker da Galera

## Status geral

- Build: sucesso (`npm run build`).
- Testes: 94 de 94 passando (9 arquivos).
- Pré-requisitos: Node.js 24 (ou 22.18 em diante). Sem banco nem serviços externos.

## Inventário dos tipos de teste

Estratégia Minimal: testes unitários e de integração vindos da etapa Code Generation, sem arquivos adicionais
de instruções. Além deles, esta etapa rodou verificações pontuais de capacidade, fluidez e tela, registradas em
`test-results.md`.

## Expectativas de cobertura

- Não há piso de cobertura de linhas no plano express e nenhum limite foi configurado.
- Por requisito: os 75 itens rastreados (66 sub-requisitos funcionais e 9 não funcionais) têm arquivo-alvo em
  `cross-unit-traceability.md`; os do motor (FR1 a FR3) têm testes diretos.

## Target Verification Matrix

Alvos mensuráveis das fontes desta etapa: `nfr-requirements/` e `nfr-design/` (não existem neste plano, porque
essas etapas foram puladas) e o Testing Contract do plano de código.

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-METHOD | Testing Contract, `code-generation-plan.md` (test-after, Minimal) | testes escritos e rodados depois de cada camada, todos passando | 94 de 94 passaram | `test-results.md`, saída 0 | build-and-test | Met |
| TC-SUITE | Testing Contract, scope floor (existing suite green) | suíte existente continua verde | 0 falhas, 0 ignorados | `test-results.md` | build-and-test | Met |
| TC-CI | Testing Contract, testes em CI antes do merge | n/a | n/a | o plano não roda CI Pipeline (etapa pulada) | build-and-test | N/A |
| TC-COVERAGE | Testing Contract, piso de cobertura de linhas | n/a | n/a | o plano express não define piso de cobertura | build-and-test | N/A |

## Requisitos não funcionais do documento de requisitos (informativo)

Não são alvos da matriz acima, mas o estado de cada um é dito aqui para a decisão da aprovação.

| NFR | Alvo | Resultado | Situação |
|---|---|---|---|
| NFR1 | nenhuma carta fechada de outro jogador chega ao cliente | testado para jogadores, espectador, estado e eventos | Atendido |
| NFR2 | 100% das embaralhadas por `crypto.randomInt` | confirmado no código e por teste | Atendido |
| NFR3 | animações a 60 fps sem travar | medição prejudicada: o Chrome limitou a aba encoberta | **Não confirmado na versão atual** |
| NFR4 | estado chega a todos em menos de 500 ms | ações em 3 a 11 ms com 40 clientes, em rede local | Atendido |
| NFR5 | motor testável sem rede, suíte abaixo de 30 s | suíte inteira em cerca de 4 s | Atendido |
| NFR6 | 5 salas de 8 jogadores no mesmo serviço | 5 salas, 40 clientes, 0 erros, com lápis em uso | Atendido |
| NFR7 | Chrome, Edge, Firefox e Safari; desktop e celular a partir de 360 px | visto em Chrome, em tamanho de desktop e de celular (390 px) | **Verificado em parte** |
| NFR8 | sem assets, nomes ou marca do Discord | 0 ocorrências no código e no pacote | Atendido |
| NFR9 | salas só em memória, documentado | descrito no README | Atendido |

## Avaliação de prontidão

- Pronto para build e para teste: sim.
- Pronto para implantação: sim para um primeiro deploy de teste no Render. Antes de convidar os amigos, vale ouvir
  os sons e abrir num celular de verdade.

## Limitações conhecidas e pendências

- Fluidez sem medição confiável nesta versão (NFR3).
- Edge, Firefox, Safari e aparelho real não foram testados (NFR7).
- Nenhum áudio foi ouvido.
- Rebuy, lápis com o dedo e traço começando sobre as cartas de um jogador não foram vistos em tela.
- Não há testes automatizados em navegador real nem de componentes React.
- Salas em memória: reiniciar o servidor encerra as partidas.
- `requirements.md` ainda descreve os nomes das mãos em português (FR1.8, FR9.9) e não cita o lápis. As duas
  mudanças foram pedidas depois e estão nos Steps 30 e 31 do plano de código.
