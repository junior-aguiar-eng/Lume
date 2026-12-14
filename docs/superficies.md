# Lume · Registro de superfícies da interface

Este é o registro único do que aparece na tela. Tudo o que o estudante vê e aciona está aqui, com um destes três estados. O que não estiver no registro não entra na interface. As regras estão em [governança](governanca.md#superfícies-da-interface-uma-camada-por-função).

- **Principal:** está no caminho do estudo e segue o protótipo de referência (revisão 3.0, `D40`).
- **Complementar:** continua disponível, mas só se chega a ela pela entrada “Ferramentas complementares” da tela, nunca pelo caminho principal.
- **Sai:** a superfície e o código dela são removidos na fase indicada. Dados, IDs, histórico e a chave `lume.progresso.2` ficam preservados, e os endereços antigos passam a redirecionar.

A coluna **Fase** indica a fase do plano (`R01–R10`, em [plano-v2](plano-v2.md), seção 7a) que faz a mudança. Enquanto a fase não é integrada, vale o estado atual.

## O caminho principal (protótipo 3.0)

Hoje → **Lei: índice** (área → instituto → capítulos) → **capítulo**, um artigo por vez → **artigo** (texto, “O que mexe neste artigo”, **Entendi, próximo**) → **fixar o capítulo** (caso e questão de prova) → **Revisar** → **Progresso**.

Cada tela tem uma ação principal. No celular, a navegação fica num menu inferior de quatro colunas (Hoje, Lei, Revisar, Progresso); na tela larga, num menu superior.

## Geral

| Superfície                                                                  | Estado                                                 | Destino no protótipo                                  | Fase |
| --------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------- | ---- |
| Navegação Hoje, Lei, Revisar, Progresso                                     | Principal                                              | Menu inferior (celular) e superior (tela larga)       | R01  |
| Trilha do método no cabeçalho (Ler, Recordar, Aplicar, Revisar com números) | Sai                                                    | Sem equivalente; o capítulo mostra o próprio “n de N” | R01  |
| Busca no cabeçalho (`/`)                                                    | Principal, dentro do índice da Lei e de Hoje           | Campo “Buscar instituto ou artigo”                    | R03  |
| Paleta de comandos (`Ctrl/Cmd+K`)                                           | Complementar (atalho, sem botão fixo)                  | —                                                     | R01  |
| “Revisar agora” no cabeçalho, com o selo de pendentes de Revisar            | Principal (atalho; some em Revisar e durante a rodada) | Começa a rodada com a mesma fila que o selo conta     | R10  |
| Tamanho da letra (`P/M/G`) e tema claro ou escuro                           | Complementar (Ajustes)                                 | —                                                     | R01  |
| Degustação de 60 s no primeiro acesso                                       | Complementar (só no primeiro acesso)                   | —                                                     | R02  |

## Hoje

| Superfície                                         | Estado       | Destino no protótipo                                               | Fase |
| -------------------------------------------------- | ------------ | ------------------------------------------------------------------ | ---- |
| Estudo a retomar                                   | Principal    | “Continuar lendo”: artigo, capítulo “n de N”, **Voltar ao artigo** | R02  |
| Revisão vencida                                    | Principal    | “Para revisar (n itens)”                                           | R02  |
| Escolher o que estudar                             | Principal    | “Escolher o que estudar: área do direito, depois instituto”        | R02  |
| Seu dia (ritmo e sequência de dias)                | Sai de Hoje  | Progresso, “Últimos 7 dias”                                        | R02  |
| Etapa para reforçar                                | Sai de Hoje  | Progresso, “Reler agora”                                           | R02  |
| Unidade concluída e próxima unidade                | Sai          | “Continuar lendo” aponta o próximo capítulo                        | R02  |
| Ferramenta em destaque (laboratório ou fluxograma) | Complementar | Um cartão de ferramenta                                            | R02  |

## Lei

| Superfície                                                                               | Estado                             | Destino no protótipo                                                                | Fase |
| ---------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------- | ---- |
| Por instituto: escolha de área e instituto                                               | Principal                          | Índice da lei seca, com filtro por área                                             | R03  |
| Hub do instituto (portas, colunas de títulos, sessões)                                   | Sai                                | Índice: grade de capítulos com “Caso pronto” ou “Caso em breve” e progresso         | R03  |
| Bloco “Para fixar o que leu” (laboratório, casos que cruzam capítulos, questão de prova) | Principal                          | Fim do índice                                                                       | R03  |
| Por diploma (lei seca completa, com painel)                                              | Complementar                       | “Lei seca completa”                                                                 | R03  |
| Por unidade e sessões guiadas (leitura, recuperação e aplicação por seção)               | Complementar                       | “Sessões guiadas”                                                                   | R03  |
| Percursos piloto e temas de estudo no instituto (`pilotoTematico`, PRs #73 e #75)        | Complementar                       | “Sessões guiadas”, com os percursos piloto primeiro                                 | R03  |
| Busca dentro do instituto, com “Voltar ao estudo” (PR #71)                               | Principal                          | Campo “Buscar instituto ou artigo” do índice                                        | R03  |
| Capítulo em cartões com todos os artigos                                                 | Sai                                | Capítulo com um artigo por vez, chips de artigo, Anterior e Próximo                 | R04  |
| Abas Ler, Recordar e Aplicar do capítulo                                                 | Sai                                | Ler é o próprio capítulo; Aplicar vira “Fixar este capítulo”                        | R04  |
| Recordar no capítulo (perguntas com nota)                                                | Sai do capítulo (aprovado em 9/12) | As perguntas do capítulo lido entram em Revisar, em “Depois, o que testa a leitura” | R04  |
| Fixar este capítulo (caso do capítulo e casos que cruzam)                                | Principal                          | Mesmo bloco, com o caso que cruza bloqueado até a leitura                           | R04  |
| Artigo em foco (Ocultar, Grifar, Anotar, O que mexe, Entendi próximo, Revisar depois)    | Principal                          | Artigo refinado; “Preciso revisar” vira **Revisar depois**                          | R05  |
| Selo da relação da norma ligada (altera, completa, nota) e aviso de prazo superado       | Principal                          | “O que mexe neste artigo” e aviso no cartão do artigo                               | R05  |
| Caso quesito a quesito (Responda de cabeça e confira, Acertei / Errei)                   | Principal                          | Caso quesito a quesito, **Responda de cabeça e confira**                            | R06  |
| Laboratórios (partilha, legítima, foro e via, prazos)                                    | Principal, pelo índice             | Seletor em blocos, contadores **− +**, “Ocultar valores para prever”, “Por quê?”    | R07  |
| Mapa do instituto (conceitos, etapas, contraste, caso) e caderno do mapa                 | Complementar                       | “Mapa do instituto”                                                                 | R03  |
| Meus grifos                                                                              | Complementar                       | “Meus grifos”                                                                       | R03  |
| Lentes Texto, Mapa da unidade, Unidades e Laboratório no texto                           | Sai                                | O laboratório já está no índice; o mapa da unidade repete o mapa do instituto       | R03  |
| Modo foco                                                                                | Sai                                | O artigo em foco já é a leitura sem distração                                       | R05  |
| Modo oclusão no texto contínuo                                                           | Sai                                | **Ocultar** no artigo                                                               | R05  |
| Painel do artigo: teste rápido                                                           | Sai                                | Perguntas em Revisar                                                                | R05  |
| Painel do artigo: desenho radial de conexões                                             | Sai                                | Lista “O que mexe neste artigo”                                                     | R05  |
| Painel do artigo: histórico do artigo                                                    | Sai da Lei                         | Progresso, “Domínio por artigo”                                                     | R09  |
| Leitura espelhada e diálogo de remissão                                                  | Complementar (Lei seca completa)   | —                                                                                   | R05  |
| Notas marginais e quadro de prazos                                                       | Complementar (Meus grifos)         | —                                                                                   | R05  |

## Revisar

| Superfície                               | Estado                   | Destino no protótipo                                                                      | Fase |
| ---------------------------------------- | ------------------------ | ----------------------------------------------------------------------------------------- | ---- |
| Fila do dia                              | Principal                | “Artigos para reler” primeiro, depois “o que testa a leitura” (pergunta, contraste, caso) | R08  |
| Abas Todos, Atrasadas, De hoje e Artigos | Sai                      | A ordem da fila já separa artigos e itens                                                 | R08  |
| Rodada com recordação antes da resposta  | Principal                | Mantida (`N` da revisão: começa pela tentativa de recordar)                               | R08  |
| Caderno de pontos críticos               | Complementar (Progresso) | —                                                                                         | R09  |

## Progresso

| Superfície                                        | Estado                 | Destino no protótipo                                                                | Fase |
| ------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------- | ---- |
| Cobertura por unidade                             | Sai                    | “Artigos lidos n de N”, por diploma                                                 | R09  |
| Primeira recordação, recordação em revisão, casos | Principal              | Quatro indicadores: artigos lidos, lembrou na revisão, casos certos, dias estudados | R09  |
| Etapa mais frágil e “Reforçar etapa”              | Principal              | “Reler agora · menor domínio”                                                       | R09  |
| Equilíbrio por camada (CC, CPC)                   | Principal              | “Domínio por artigo”, agrupado por diploma                                          | R09  |
| Motivo do erro                                    | Principal              | “Não sabia o artigo”, “Não liguei a outra norma”, “Apliquei errado” ou **Pular**    | E19  |
| Carga de revisões                                 | Principal              | “Revisões dos próximos 14 dias”                                                     | R09  |
| Próximas ações                                    | Sai                    | Hoje já diz o que fazer                                                             | R09  |
| Cópia de segurança e retenção-alvo                | Complementar (Ajustes) | —                                                                                   | R09  |
| Pontos críticos e o caderno offline               | Complementar           | Último bloco do Progresso, com o caderno para imprimir ou baixar                    | R10  |
| Mapa do vade-mécum                                | Sai                    | “Artigos lidos” e “Domínio por artigo”                                              | R10  |
| Desempenho por tipo                               | Sai                    | “Lembrou na revisão” e “Casos certos”                                               | R10  |
| Dificuldades recentes                             | Sai                    | “Pontos críticos” e “Reler agora”                                                   | R10  |
| Data da prova (projeção até a data-alvo)          | Sai                    | Fora do protótipo; a preferência local deixa de ser lida                            | R10  |
| Agendamento por pergunta                          | Sai                    | “Revisões dos próximos 14 dias”; o “hoje” e a coluna “Já” contam a fila do selo     | R10  |

## Fora desta revisão (fases próprias, depois de `R10`)

| Superfície                            | Estado | Observação                                                                   |
| ------------------------------------- | ------ | ---------------------------------------------------------------------------- |
| Questão de prova (cinco alternativas) | Nova   | Exige curadoria (padrão FGV) e um registro de resultado; não entra sem ficha |
| Fluxograma de penalidades             | Nova   | Pode reusar o modelo `enquadramento`; exige ficha e conferência              |
