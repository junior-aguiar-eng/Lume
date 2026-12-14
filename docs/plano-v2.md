# Lume · Plano complementar de evolução (v2)

**Versão 1.0 · 6 de dezembro de 2026 · Plano complementar pós-estrutura original**

| Campo                    | Delimitação                                                                                                                                                                                                             |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Responsável pelo produto | Boni                                                                                                                                                                                                                    |
| Base canônica preservada | [`docs/implementacao.md`](implementacao.md) (`F00–F19`, normas `N01–N13` e decisões `D01–D22`) e [`docs/governanca.md`](governanca.md)                                                                                  |
| Finalidade deste plano   | Organizar a evolução do Lume em 5 ondas: **Estabilização**, **Microecossistema 2.0**, **Ferramentas da Lei Seca/FSRS**, **Escala** e **Estudo por capítulo, casos e laboratórios** (esta, executada antes de `E09–E12`) |
| Regra de convivência     | Não duplica nem revoga o histórico da v1; novas decisões (`D23–D38`) complementam a v1 e cada fase exige evidência verificável antes de integrar                                                                        |
| Situação                 | **Ondas 1 e 2 concluídas:** `E01–E06` registradas. A estabilização pós-auditoria antecede a `E07`. A Onda 5 (`E13–E19`) antecede `E09–E12`.                                                                             |

---

## 1. Diretrizes e decisões complementares (`D23–D38`)

Todas as normas permanentes (`N01–N13`) e decisões estruturais (`D01–D22`) de [`docs/implementacao.md`](implementacao.md) continuam válidas. As decisões `D23–D29` governam o ciclo v2; as decisões `D30–D38`, em 1.1, acrescentam o estudo por capítulo:

| ID  | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Motivo                                                                                                                                              |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| D23 | **Plano complementar em documento próprio (`docs/plano-v2.md`).** A v1 (`F00–F19`) permanece intacta em `docs/implementacao.md`; a evolução pós-estrutura segue em 4 ondas (`E01–E12`).                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Evita sobrecarregar ou fragmentar a coerência do plano original da v1                                                                               |
| D24 | **Cláusula visual estrita (continuidade do padrão v2.2 em `src/interface/base.css`).** Manter fundo quente (`#f7f5f3`), cartões brancos (`#ffffff`), `--suave` (`#fbf1ed`), `Inter` na interface e `Source Serif 4` apenas no texto legal; tema escuro quente (`#141211`), nem super colorido nem gótico/morto. **Zero emojis na interface** (usar apenas tipografia, pontos de estado discretos ou SVG linear fino em `currentColor`). **Coral (`--principal`)** permanece como única cor de ação/destaque ativo; cores de diploma ficam restritas a marcadores pequenos (2–3 px ou etiquetas compactas).                                    | Garante profissionalismo editorial, legibilidade prolongada e unidade visual em todas as ondas                                                      |
| D25 | **Curadoria jurídica antes do código.** Todo microecossistema nasce de uma Ficha de Curadoria (etapas, diplomas, fontes oficiais, teste de pertinência, fronteiras de contraste, casos integrados e riscos) antes de alterar contratos ou criar JSONs.                                                                                                                                                                                                                                                                                                                                                                                        | Impede modelar o código apenas para `CC + CPC` e previne retrabalho ao incluir CF, leis especiais, decretos-leis e atos correlatos                  |
| D26 | **Microecossistema multi-diploma orientado a dados.** Evoluir o Mapa de 2 lados fixos (`cc`/`cpc`) para _N_ camadas declaradas no JSON, com ID canônico imutável de diploma (`urnLex` opcional), `localizacao` opcional para leis sem capítulos, suporte ao `ADCT`, relações normativas tipadas e **Contraste** persistido e agendável no FSRS.                                                                                                                                                                                                                                                                                               | Permite representar qualquer instituto jurídico real (2 a 5 diplomas) sem condicionais por disciplina no código                                     |
| D27 | **Cérebro conceitual e modernização visual de conexões e grafos.** Substituir os diagramas SVG rígidos por um **Mapa Conceitual do Instituto** (nós liderados pelo conceito jurídico didático, arestas com verbos curtos de relação e chips compactos dos artigos multi-diploma na base) com **área abaixo do mapa exibindo os artigos completos** do conceito selecionado em `Source Serif 4`, além de fluxo tipado no painel da `Lei` e leitura espelhada. Alteração estritamente isolada na lente `Instituto` e no painel de conexões, sem regressão nas demais áreas do site, com alternativa textual completa e aderência total a `D24`. | Transforma o grafo em ferramenta didática de compreensão sistêmica (conceito primeiro, lei completa logo abaixo) sem afetar o restante da aplicação |
| D28 | **Pipeline legislativo híbrido (exclusivamente CLI local).** O app do aluno consome apenas JSON estático versionado no Git (SHA-256 + curadoria humana, captura via Câmara/Planalto), garantindo funcionamento 100% offline. A API de Dados Abertos do Senado (`legis.senado.leg.br`) e o `normas.leg.br` entram apenas nos scripts locais de auditoria (`conferir-lei.mjs`) para URN LexML, histórico de alterações, ADIs do STF e contraprova estruturada.                                                                                                                                                                                  | Evita dependência de API em tempo real (rate limits, indisponibilidade, quebra silenciosa de grifos) e automatiza o radar de mudanças               |
| D29 | **Escala comercial sem trair o método.** Preservar o armazenamento `lume.progresso.2` (com migração idempotente e testada para novos campos opcionais), manter o núcleo estático/local-first e continuar excluindo chat/IA generativa em runtime, gamificação punitiva, rankings e redes sociais.                                                                                                                                                                                                                                                                                                                                             | Mantém o foco em estudo jurídico de alto desempenho e baixo custo estrutural                                                                        |

### 1.1 Estudo por capítulo, casos e laboratórios (`D30–D38`)

Registradas em 8 de dezembro de 2026, a partir da ordem de serviço do responsável (Boni). Em conflito com a v1, vale a decisão mais recente (`implementacao.md`, seção 12).

| ID  | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Motivo                                                                                                | Alternativa rejeitada                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| D30 | O Lume se organiza em **ecossistemas temáticos**: um código como tronco, ligado às normas processuais e especiais que mudam a solução. O sentido é da lei para o caso e o estudo da lei seca é o centro. `D07` permanece: o produto não é específico do ENAM.                                                                                                                                                                                                                                                                                                                                                                                       | O foco é ler a lei; caso, revisão e laboratório servem para fixá-la                                   | Partir do caso ou da questão e só depois chegar à lei       |
| D31 | A entrada na Lei pode ser feita por **área do direito e instituto**. Sucessões é o único piloto até dar certo.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Validar o desenho em um instituto antes de multiplicá-lo                                              | Cadastrar vários institutos antes de o piloto funcionar     |
| D32 | A unidade de leitura na tela é o **capítulo** do código. O artigo em foco é um zoom, e “Entendi” avança para o artigo seguinte. A sessão guiada por seções (`D10`) não muda.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | O capítulo dá o contexto de cada dispositivo, e o avanço automático poupa cliques                     | Ler o artigo isolado, sem o capítulo ao redor               |
| D33 | Toda conexão mostra, discretamente acima do número, o nome da lei e, para lei especial ou resolução, o assunto.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Distingue o CPC do CC e identifica a lei especial pelo tema                                           | Mostrar só o número do artigo                               |
| D34 | O caso pertence aos artigos que seus quesitos citam. Pode ficar dentro de um capítulo ou cruzar capítulos, sem trava (coerente com `D19`). O caso que cruza aparece como sugestão, com os artigos ainda não estudados.                                                                                                                                                                                                                                                                                                                                                                                                                              | Casos reais juntam normas de capítulos diferentes                                                     | Bloquear o caso até estudar todos os capítulos              |
| D35 | **Laboratórios** são calculadoras de possibilidades, com inclusão e retirada de familiares e valores digitados. São modo da Lei. O cálculo fica em `src/dominio/laboratorios/`; textos, premissas e fundamentos ficam no acervo. A interface escolhe o motor pelo campo `modelo` do JSON, nunca pelo nome do instituto.                                                                                                                                                                                                                                                                                                                             | Fixar a lei variando os fatos, sem condicionar a interface ao instituto (`D22`)                       | Tela própria na navegação; cálculo embutido na interface    |
| D36 | Os demais institutos seguem o mesmo padrão, inclusive com laboratório e esquemas visuais de treino (por exemplo, a linha do tempo da prescrição penal).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Replicar o desenho com dados e modelos reutilizáveis                                                  | Laboratório sob medida, com código por instituto            |
| D37 | O Progresso ganha mais métricas de estudo, em tela apenas de leitura.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Mostrar onde se estuda e por que se erra, sem pontos nem metas punitivas (`D29`)                      | Pontuação, medalhas ou metas                                |
| D38 | O protótipo `Lume · fluxo de estudo da lei seca` é a referência das telas de estudo por capítulo, em versão para o site: o responsável exigiu (E16) que capítulo, artigo e caso sigam o HTML do protótipo, adaptados à tela larga (colunas no computador, `N13`) e com menu no alto, no cabeçalho, nunca em barra inferior. Não substitui identidade visual, navegação de quatro itens, tipos de item nem ordem da fila FSRS.                                                                                                                                                                                                                       | Aproveitar o fluxo aprovado sem importar decisões próprias de uma tela de celular                     | Copiar o protótipo, CSS e barra inferior inclusive          |
| D39 | O **microecossistema** (instituto ou tema) é a unidade de estudo completa: tronco e pontes, mapa, perguntas, casos e instrumentos (partilha, linha do tempo, enquadramento, limites), para entender o instituto de ponta a ponta sem ler o código inteiro. O capítulo segue como unidade de leitura (`D32`) e a Lei por diploma continua como leitura isolada. A unidade curada deixa de ser trilha paralela: perguntas e casos passam a pertencer ao microecossistema. Mapa-alvo do CC em [`curadoria/catalogo-codigo-civil.md`](curadoria/catalogo-codigo-civil.md).                                                                              | Duas trilhas para o mesmo objetivo aumentam a complexidade sem ganho de estudo                        | Manter “Por unidade” e “Por instituto” como modos paralelos |
| D40 | **Revisão 3.0: fluxo único e regra da subtração.** A referência de fluxo e de visual passa a ser o protótipo Stitch “Lume — Design System” (9 de dezembro de 2026, fora do repositório): fundo branco-gelo `#F8FAFC`, cartões brancos com borda fina e sem sombra, carmim `#C9281C` como única cor de ação, índigo `#3D4F8F` só nas citações de artigo, `Inter` na interface e `Source Serif 4` no texto da lei, menu inferior no celular. Substitui a parte visual de `D24` e a identidade 2.2. O que aparece na tela é governado por [`docs/superficies.md`](superficies.md) e pela regra “uma camada por função” da [governança](governanca.md). | O projeto acumulou modos, lentes, barras e abas que repetiam funções e esconderam o caminho do estudo | Continuar acrescentando camadas sobre a identidade 2.2      |

---

## 2. Visão geral das 5 ondas

| Onda | Fases     | Objetivo central                                                                                                                                                 | Pré-requisito                                    |
| ---- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 1    | `E01–E02` | **Estabilização:** corrigir bugs da auditoria, performance, SW e acessibilidade                                                                                  | Base v1 (`F00–F17d`)                             |
| 2    | `E03–E06` | **Microecossistema 2.0:** curadoria pré-código, multi-diploma e novos grafos                                                                                     | Onda 1 concluída                                 |
| 3    | `E07–E09` | **Lei Seca & FSRS:** oclusão, notas marginais, redline, áudio e FSRS avançado                                                                                    | Onda 2 concluída                                 |
| 4    | `E10–E12` | **Escala comercial:** fábrica editorial CLI, catálogo multi-ramo, WASM e sync                                                                                    | Ondas 2 e 3 estabilizadas                        |
| 5    | `E13–E19` | **Estudo por capítulo, casos e laboratórios:** área → instituto → capítulo → artigo, caso por capítulo, laboratórios de partilha e legítima e Progresso ampliado | `E01–E08` concluídas; executa antes de `E09–E12` |

---

## 3. Onda 1 · Estabilização e blindagem (`E01–E02`)

**Finalidade.** Corrigir integralmente os defeitos reais identificados na auditoria pós-F17d antes de introduzir mudanças de contrato ou de apresentação. Cada correção exige teste de regressão dedicado.

### E01 · Correções críticas de domínio, FSRS, fluxo e offline

- [x] **Domínio FSRS (`src/dominio/lei.js`):** exigir cartão graduado (`scheduleStatus === "review"`) em `situacaoDoArtigo` para classificar como `"dominada"`, impedindo que erros consecutivos em `learning`/`relearning` promovam artigos com 0% de acerto.
- [x] **Deadlock em `Revisar` (`src/interface/tela-revisar.js`, `src/dominio/sessao.js`):** tratar perguntas sem cartão ou com `dueAt > now` com saída segura (`pular-indisponivel`) equivalente à de artigos e casos integrados.
- [x] **Cabeçalho e timers com lei integral (`src/app/agenda.js`, `src/app.js`):** ler `catalogo.dispositivos.values()` dinamicamente em `atualizarCabecalho` (removendo o snapshot congelado na abertura) e chamar `agenda.atualizarVencimento(new Date())` dentro de `aoIncorporar()`.
- [x] **Botão `"Ver no mapa do instituto"` (`src/interface/tela-lei.js`, `src/interface/mapa-instituto.js`):** resolver o mapa também a partir de `data-mapa` / `pontesDoArtigo` para artigos presentes apenas no mapa (sem unidade vinculada, como `cc.1785`, `cpc.48`, `cc.1796`, `cpc.610`, `cpc.611`).
- [x] **Perguntas multi-fonte em `Revisar` (`src/interface/itens.js`):** exibir o dispositivo principal com trecho destacado e todos os demais artigos citados em `p.fontes` (sem omitir dispositivos como `cc.1815` e `cc.1815-a` em `condenacao-definitiva`).
- [x] **Casos integrados na conclusão (`src/dominio/revisao-casos.js`, `src/dominio/sessao.js`, `src/interface/telas.js`):** vincular `sessaoId` na avaliação em rodada de revisão e exibir os casos integrados no resumo final.
- [x] **Parser de remissões e grafo (`src/dominio/remissoes.js`, `src/dominio/conexoes.js`):** exigir fronteira numérica `(?!\d)` para não truncar artigos de 4 dígitos sem ponto (`art. 1597` → `art. 159`) e passar `apos` em `conexoes.js` para não criar autorremissão falsa a partir do cabeçalho (`Art. 1337` → `133`).
- [x] **Unificação de contagens (`src/dominio/indicadores.js`, `src/interface/progresso.js`, `src/interface/entrada.js`, `src/interface/telas.js`):** alinhar `Progresso`, `Hoje`, `Conclusão` e cabeçalho à fila unificada (perguntas + artigos + casos integrados), corrigindo subtítulos quando houver apenas casos/artigos vencidos.
- [x] **Resiliência de navegação e DOM (`src/app.js`, `src/app/regioes.js`, `src/interface/estudo.js`):**
  - Proteger `destino` contra `null` ao acionar `artigo/...` fora da lente `texto` ou com busca vazia;
  - Limpar `consulta` e focar `<h2 tabindex="-1">` em `instalarContexto` (`Ver artigo completo`);
  - Drenar `retornoPendente` nos `finally` de `importar-copia`, `selecionar/` e `artigo/` para evitar travamento com `popstate`;
  - Sincronizar atributos de nós folha (`hidden`, `aria-selected`, `tabindex`) em `atualizarPorPartes`.
- [x] **Service Worker pós-deploy (`src/sw.js`):** garantir consistência entre versão do `index.html` servido e cache de chunks dinâmicos (`CC`/`CPC`) quando uma versão nova estiver em `waiting`, sem perder o funcionamento offline.

**Saída da E01.** Todos os achados de severidade alta cobertos por testes unitários e Playwright, com `npm run verify` verde.

### E02 · Correções moderadas, performance da lei integral, acessibilidade e CSS

- [x] **Cópia de segurança e migração (`src/app/copia.js`, `src/dados/migracao.js`):** rodar `ajustarAgenda` e `dependeDaLeiIntegral` ao confirmar importação; rejeitar sessões de revisão inválidas (`conclusão` sem `ids`, `revisao: true` em `leitura`/`aplicação`, chaves `caso:` malformadas).
- [x] **Consistência de indicadores (`src/dominio/painel.js`):** filtrar dispositivos obsoletos/inativos em `cargaUnificada`; deduplicar perguntas e restringi-las à própria unidade em `unidadesDoAcervo`.
- [x] **Performance com lei integral (3.100+ artigos):** paginar/limitar resultados renderizados na busca em `src/interface/tela-lei.js` (com botão `"Mostrar mais"`), cachear `ordemNoCatalogo` em `src/dominio/conexoes.js` e trocar a deduplicação $O(N^2)$ de diplomas em `src/interface/entrada.js` por `Set` ($O(N)$).
- [x] **Estabilidade de eventos e scripts:** limpar listeners de pré-carga em `app.js`/`leis.js` (evitando loop offline), guardar `#resultados` nulo quando catálogo estiver vazio, repassar `acao` a `falhas.mostrar` em abas e casos do mapa, remover `<iframe>` de impressão com fallback de timeout/ocultação de foco, corrigir ordenação de sufixos duplos (`-AA`) em `importacao-lei.js`/`catalogo.js`, e corrigir `scripts/conferir-lei.mjs` (comparar curados contra fonte recém-lida e incluir `recorte`) e `scripts/importar-lei.mjs` (validar com `validarLeiIntegral`).
- [x] **Grifos, Revisar e Caso do Mapa:** priorizar seleção ativa do teclado sobre seleção residual do mouse (`src/interface/grifos.js`), corrigir projeção em recortes/amostras e texto de aviso em artigos importados, sincronizar aba/item ao encerrar grupo em `Revisar`, corrigir texto `"Venceu hoje"` para vencimentos futuros e manter confirmação/foco ao avaliar caso no Mapa.
- [x] **Acessibilidade e responsividade:** eliminar `id="titulo-unidade"` duplicado na lente `Unidades`, restaurar foco ao usar ações da Paleta (`Ctrl/Cmd+K`), impedir foco em nós `aria-hidden` do Mapa, ajustar `.vm-no` para alvo acessível (`>= 24 px`), corrigir `.estudo-indice` sob `.cabecalho` sticky, alinhar cor de `.legenda-futuro` às barras reais e corrigir overflow em `320–360 px` (`.desempenho li`, `.carga-barras`, `.acervo-previa`, `.lista-disciplinas`).

**Saída da E02.** Busca e navegação na lei integral fluidas, zero regressões WCAG 2.2 AA e base pronta para evoluir o microecossistema.

---

## 4. Onda 2 · Microecossistema normativo 2.0 (`E03–E06`)

**Finalidade.** Potencializar o principal diferencial comercial do Lume — a compreensão sistêmica de institutos jurídicos através de múltiplos diplomas conectados — começando pela modelagem jurídica antes do código e culminando em uma linguagem visual moderna e sóbria.

### E03 · Curadoria jurídica e padrão editorial de microecossistemas (pré-código)

- [x] **Taxonomia canônica de diplomas ([`docs/curadoria/padrao-microecossistemas.md`](curadoria/padrao-microecossistemas.md)):** fixar a tabela de identificadores imutáveis de diplomas (`cc`, `cpc`, `cf`, `adct`, `cp`, `cpp`, `cdc`, `ctn`, `clt`, `eca`, `dl-<num>-<ano>`, `lc-<num>-<ano>`, `lei-<num>-<ano>`), nomes curtos de exibição, `urnLex` e política de dois níveis (`lei-integral` para códigos estruturais × `artigos-pontuais` para leis satélites).
- [x] **Fronteira normativa ([`docs/curadoria/padrao-microecossistemas.md`](curadoria/padrao-microecossistemas.md)):** registrar formalmente o que entra como dispositivo literal (Constituição, Códigos, Leis Complementares/Ordinárias, Decretos-Leis, MPs vigentes) vs. o que entra exclusivamente como `nota` com fonte oficial (Resoluções do CNJ, jurisprudência STJ/STF, súmulas).
- [x] **Template de Ficha de Curadoria de Microecossistema ([`docs/curadoria/padrao-microecossistemas.md`](curadoria/padrao-microecossistemas.md)):** modelo enxuto de 1 página contendo jornada em etapas, inventário de diplomas/camadas, matriz de pertinência, fronteiras de contraste, casos integrados e mapa de risco legislativo.
- [x] **Piloto 1 expandido ([`docs/curadoria/piloto-1-sucessoes.md`](curadoria/piloto-1-sucessoes.md)):** preencher a Ficha Curatorial definindo quais artigos de `CF/88`, `LINDB`, `Lei 6.858/1980`, `CTN` e `Lei 6.015/1973` (além de `CC` e `CPC`) passam no teste de pertinência, mais a lista de novos Contrastes (ex.: _Credor do herdeiro × Credor do espólio_; _Via judicial × extrajudicial_; _Inventário × Alvará_).
- [x] **Stress-test em 2 pilotos futuros (apenas Ficha Curatorial, sem JSON ainda):**
  - [_Contratos, Vícios e Tutela do Consumidor_](curadoria/piloto-2-contratos-consumidor.md) (testa concorrência de 2 diplomas materiais: `CC` × `CDC` + `CPC` + `Lei 9.099/95`);
  - [_Prisão, Liberdade e Medidas Cautelares_](curadoria/piloto-3-prisao-cautelares.md) (testa eixo processual fora do Civil: `CF` + `CPP` + `CP` + `Lei 7.960/89` + `Lei 8.072/90` + `Lei 13.869/19`).

**Saída da E03.** Modelo jurídico validado contra 3 ramos distintos antes de alterar uma linha do contrato de dados.

### E04 · Contrato multi-diploma, tensões normativas e Contraste no FSRS

- [x] **Cadastro central de diplomas e flexibilidade para leis especiais (`src/dados/diplomas.js`, `src/dados/contrato.js`):**
  - Suportar `localizacao` vazia/opcional para leis especiais sem títulos ou capítulos (ex.: `LINDB`, `Lei 6.858/80`, `Lei 8.009/90`) e suporte explícito ao `ADCT`;
  - Aceitar `urnLex` opcional e cadastro de metadados do diploma sem quebrar IDs antigos (`cc.*`, `cpc.*`).
- [x] **Mapa multi-camada e nós conceituais (retrocompatível com v1):** suportar `camadas: [{ id, rotulo, sigla? }]`, referências agrupadas por camada em cada etapa e lista opcional `conceitos: [{ id, titulo, resumo, dispositivos, unidadeLigadaId?, conexoes: [{ para, rotulo, tipo }] }]` em `acervo/mapas/<id>.json`, mantendo leitura automática do formato v1 (`cc`/`cpc`). Atualizar a regra de caso integrado para exigir **ao menos 2 diplomas ou camadas distintas** do mapa.
- [x] **Relações normativas tipadas e tensões:** adicionar campo opcional `relacao` (`fundamenta`, `procedimento`, `excecao`, `superado-por`, `complementa`) nas conexões do mapa, exibindo marcador sóbrio de tensão na margem da `Lei` (ex.: `Superado na prática · CPC 611`).
- [x] **Remissões interdiploma no grafo (`src/dominio/remissoes.js`, `src/dominio/conexoes.js`):** resolver remissões explícitas entre diplomas presentes no acervo e fundir as pontes do Mapa dentro de `conexoesDoArtigo`.
- [x] **Contraste persistido e integrado ao FSRS (`src/dominio/revisao-contrastes.js`, `src/dominio/mapa-instituto.js`, `src/dados/migracao.js`):** persistir conclusões e resultados de Contrastes em `lume.progresso.2` (campo opcional `revisoesContrastes`, com hash do conteúdo e migração testada) e permitir agendar Contrastes na fila de `Revisar`.

**Saída da E04.** Motor de microecossistema pronto para qualquer quantidade de diplomas, nós conceituais orientados a dados e Contrastes no ciclo de memória ativa.

### E05 · Redesign visual: Cérebro Conceitual, grafos e Leitura Espelhada

- [x] **Escopo estritamente isolado (zero regressão):** restringir as mudanças de UI à lente `Instituto`, à lente `Mapa` e ao painel de conexões/leitura espelhada na `Lei`, sem alterar cabeçalho, `Hoje`, sessão guiada, `Revisar`, `Progresso` ou qualquer outro fluxo validado na v1.
- [x] **Lente `Instituto` — Mapa Conceitual ("Cérebro do instituto") + leitura completa abaixo:**
  - Exibir o canvas de largura total com nós liderados pelo **conceito didático** (`Inter`), arestas suaves em curva Bézier com verbos curtos de relação e **chips compactos dos artigos multi-diploma** na base de cada nó (com barra fina de domínio FSRS);
  - Ao clicar em um card conceitual (ex.: _Abertura da sucessão_), abrir **logo abaixo do mapa** (fora do canvas) todos os **artigos completos** ancorados naquele conceito em `Source Serif 4` (grid limpo, papel de cada dispositivo, nota de divergência e atalho `"Abrir na Lei"` / `"Estudar unidade"`), cumprindo `N11`; clicar em um chip específico destaca e leva diretamente ao respectivo artigo na área abaixo;
  - Manter seletor limpo integrando `Mapa conceitual` | `Por etapas` (raias por camada) | `Contraste` | `Caso integrado`, com alternativa textual completa para teclado/leitor de tela.
- [x] **Painel do Artigo — Recorte conceitual / fluxo tipado (`src/interface/mapa.js`, `src/interface/mapa.css`):** substituir a elipse rígida de 340 px por um fluxo vertical limpo com curvas Bézier suaves mostrando o conceito onde o artigo se insere, sua base acima e seus desdobramentos/exceções abaixo; destaque em coral (`--principal`) e suavização dos demais nós ao focar/passar o mouse.
- [x] **Lente `Mapa` da unidade — Layout sem colisões:** substituir a grade de 4 colunas com setas atravessando retângulos por layout hierárquico/em raias sem sobreposição de linhas, preservando alternativa textual integral para acessibilidade.
- [x] **Popover contextual + Leitura Espelhada na `Lei`:** clicar em remissão ou ponte abre primeiro um cartão contextual compacto (trecho + papel da ponte + eventual tensão normativa) com ação **"Comparar lado a lado"**, fixando o artigo correlato no painel direito sem perder a posição da leitura.

**Saída da E05.** Cérebro conceitual integrado à leitura completa da lei abaixo do mapa, sem regressões fora do escopo e 100% fiel a `D24`.

### E06 · Diagnóstico sistêmico e Caderno do Microecossistema

- [x] **Equilíbrio do microecossistema em `Progresso` (`src/dominio/mapa-instituto.js`, `src/interface/progresso.js`):** exibir o domínio real separado por camada normativa (ex.: _Direito Material 88% · Procedimento 32%_), apontando a etapa mais frágil com ação direta para reforçá-la.
- [x] **Caderno do Microecossistema (`src/interface/caderno.js`, `scripts/caderno-revisao.mjs`):** gerar versão imprimível/HTML offline do mapa completo (linha do tempo de etapas, quadro comparativo entre diplomas, contrastes, casos integrados e notas de divergência).
- [x] **Degustação de 60 segundos enriquecida (`src/interface/degustacao.js`):** incorporar uma ponte interdiploma real ou mini-contraste na degustação do primeiro acesso (continuando 100% isolada do banco), demonstrando o diferencial do Lume no primeiro minuto.

**Saída da E06.** O diferencial de microecossistema fica evidente do primeiro acesso até o painel de Progresso e o material imprimível.

### Estabilização pós-E06 · Auditoria web

- **Grifos e cópias (E02, D29, V14).** A cópia v2 conserva os campos persistidos dos grifos, inclusive marcas antigas sem função. O HTML usa classes internas para grifo e trecho decisivo, inclusive ao abrir registros já gravados.
- **Estudo e demonstração na mesma origem (E01, D28, D29, V05).** Cada escopo usa seu próprio cache e só sua entrada recebe o fallback offline. Os nomes novos ficam fora do prefixo apagado pelos workers antigos. O banco de estudo e a chave `lume.progresso.2` permanecem disponíveis. As novas sessões de demonstração usam o banco `lume-demonstracao` com a mesma chave e o mesmo formato de cópia. O histórico preexistente permanece onde foi gravado, pois a origem de todos os eventos antigos não é identificável.
- **Grafo e degustação (D24, D27, V08).** O SVG mantém as conexões visuais e o clique por ponteiro. As ações navegáveis ficam na lista textual equivalente, com abertura e retorno de foco por teclado. A degustação usa títulos de artigo no nível seguinte ao título da seção.
- **Lei integral (E02, D28).** Links diretos carregam primeiro o diploma indicado no artigo. Busca e navegação geral ainda carregam o conjunto, e a instalação offline inclui todos os diplomas.

Em 7 de dezembro de 2026, `npm run verify` aprovou 209 testes unitários e 110 cenários Playwright em Linux com Node 24 e Chromium 156. As regressões incluem a convivência das duas edições no mesmo servidor, recarga offline nas duas ordens de visita e uma avaliação da demonstração sem alteração do registro de estudo. O axe-core conferiu hierarquia de títulos, controles aninhados e foco oculto em 1440 px (tema claro) e 320 px (tema escuro). No Lighthouse móvel com gzip, o acesso direto ao art. 1º do CC solicitou 511 KiB de tráfego da página e teve LCP mediano de 4,24 s em três rodadas. O ensaio anterior tinha registrado 737 KiB e 5,52 s em uma rodada. O LCP ainda supera a referência de 2,5 s. Os valores são de laboratório.

---

## 5. Onda 3 · Ferramentas da lei seca e motor FSRS (`E07–E09`)

**Finalidade.** Elevar a experiência cotidiana de leitura, marcação e retenção da lei seca com recursos de alto valor percebido, mantendo a aplicação 100% estática e sem servidor.

### E07 · Motor FSRS avançado (`ts-fsrs` v6) e Caderno de Pontos Críticos

- [x] **Políticas nativas do `ts-fsrs` v6 (`src/dominio/revisao.js`):**
  - Habilitar `Fuzzing` determinístico (evita "avalanches" de cartões estudados juntos vencendo no mesmo dia);
  - Detectar pontos críticos (`Leeches`, após _N_ lapsos) exibindo orientação sóbria em `Revisar` e `Progresso` para reler o artigo ou o contraste correspondente;
  - Adicionar ação temporária **"Desfazer"** (5 segundos após avaliar em `Revisar`, usando `rollback` sem corromper histórico ou revisão otimista).
- [x] **Caderno de Pontos Críticos (`src/interface/progresso.js`, `src/interface/caderno.js`):** gerar visão e caderno imprimível automático reunindo perguntas com mais lapsos, artigos de menor estabilidade e casos errados.
- [x] **Data-alvo opcional (`Progresso`):** permitir informar uma data de prova (salva em `localStorage`, fora do histórico) para projetar carga diária e listar cartões cuja retenção estimada cairá abaixo da meta até aquela data.

### E08 · Leitura ativa: Oclusão na Lei, grifos livres, notas marginais e Quadro de Prazos

- [x] **Modo Oclusão na Lei (`src/interface/tela-lei.js`):** controle discreto na lente `Texto` que oculta sob tarjas suaves os trechos marcados pelo estudante (filtráveis por função: _Prazo_, _Exceção_, _Quem age_ ou _Todos_) ou os `trecho` conferidos das perguntas, revelando ao clicar ou teclar.
- [x] **Grifos livres na `Lei` + Nota marginal curta (`src/dominio/grifos.js`, `src/dados/migracao.js`):**
  - Liberar o marca-texto de 4 funções diretamente na tela `Lei` (inclusive em artigos da lei integral, ancorados por `versaoTexto`);
  - Permitir 1 nota marginal curta opcional por dispositivo (salva em `lume.progresso.2`, ancorada a `versaoTexto`), visível no painel do artigo e incluída no Caderno de Revisão.
- [x] **Quadro automático de Prazos, Exceções e Legitimados (`src/interface/meus-grifos.js`, `src/interface/caderno.js`):** visão tabular derivada dos grifos funcionais e metadados conferidos, agrupada por diploma/unidade com link direto ao artigo e exportação para impressão.

### E09 · Rastreabilidade normativa (Redline), Áudio offline e Portabilidade

- [ ] **Redline legislativo ("O que mudou na redação"):**
  - Integrar diff por palavras no CLI (`scripts/conferir-lei.mjs`) gerando relatório legível de inserções e supressões;
  - Na interface (`Lei` / `Meus grifos`), quando um artigo com grifos, nota ou cartão mudar de `versaoTexto` entre edições do acervo, exibir aviso discreto com comparativo do texto anterior e do atual.
- [ ] **Leitura em Áudio Offline (`src/interface/tela-lei.js`):** controle opcional e sóbrio usando `window.speechSynthesis` (`pt-BR`, velocidade `1.0x–2.0x`, avanço por dispositivo e destaque visual discreto do artigo lido), com ocultação limpa quando o navegador não dispuser de síntese de voz.
- [ ] **Portabilidade sem lock-in (`Progresso` / `Meus grifos`):** exportação dos grifos e notas marginais em Markdown limpo e dos cartões estudados em formato interoperável (TSV/Anki), mantendo o backup integral `lume.copia` v2 intacto.

---

## 6. Onda 4 · Fábrica editorial e escala comercial (`E10–E12`)

**Finalidade.** Viabilizar o crescimento ordenado do acervo de 2 para dezenas de microecossistemas conferidos e eliminar o último atrito de uso em múltiplos aparelhos.

### E10 · Pipeline legislativo híbrido e fábrica editorial (CLI)

- [ ] **Importador multi-diploma (`scripts/diplomas.mjs`, `scripts/importar-lei.mjs`):** suportar `CF/88` (+ `ADCT`), `CP`, `CPP`, `CDC`, `CTN`, `LINDB` e leis especiais (com e sem estrutura de capítulos), preservando `validarLeiIntegral` antes de gravar.
- [ ] **Auditoria híbrida com API do Senado / `normas.leg.br` (`scripts/conferir-lei.mjs`):** comando manual que consulta metadados oficiais por diploma/URN LexML para listar novas leis alteradoras e ADIs do STF desde a última `conferencia.data`, além de cruzar o texto estruturado de `normas.leg.br` para CF/ADCT/CC/CPC/leis pós-2019.
- [ ] **Scaffold e raio-x editorial (`scripts/nova-unidade.mjs`):** a partir de um recorte de artigos da lei integral, gera o esqueleto validado de dispositivos/unidade, sugere conexões a partir das remissões reais do texto e lista incisos/parágrafos com termos críticos (`salvo`, `exceto`, `prazo`, `vedado`) ainda sem cobertura de perguntas.
- [ ] **Relatório de cobertura por código:** comando CLI que resume dispositivos conferidos vs. importados e etapas concluídas vs. pendentes em cada microecossistema.

### E11 · Expansão do catálogo de microecossistemas e otimizador FSRS local

- [ ] **Meta editorial priorizada por impacto interdiploma:**
  1. Fechar integralmente e conferir o piloto **Sucessões** (`CF + CC + CPC + LINDB + Lei 6.858/80 + CTN + LRP`);
  2. **Posse, Propriedade e Tutela Possessória** (`CF + CC + CPC + LRP`);
  3. **Prescrição, Decadência e Tutela do Crédito** (`CC + CPC + CDC + CTN`);
  4. **Contratos, Vícios e Responsabilidade Civil** (`CC + CDC + CPC`);
  5. **Família e Alimentos** (`CF + CC + CPC + Lei 5.478/68 + ECA`);
  6. **Prisão, Liberdade e Medidas Cautelares** (`CF + CPP + CP + Lei 7.960/89 + Lei 8.072/90 + Lei 13.869/19`);
  7. **Licitações, Contratos Administrativos e Improbidade** (`CF + Lei 14.133/21 + Lei 8.429/92 + LINDB + CPC`).
- [ ] **Otimizador FSRS local no navegador (WASM sob demanda):** carregar módulo opcional (ex.: `fsrs-browser`) somente quando o estudante acionar a calibração pessoal em `Progresso` após acumular histórico suficiente (ex.: 400+ revisões), mantendo os parâmetros salvos por evento em `motor.parametros`.

### E12 · Sincronização E2EE e empacotamento comercial (condicional · Pós-v2)

- [ ] **Sincronização local-first criptografada Desktop ↔ Celular (`D18`):** criptografia ponta a ponta no cliente (Web Crypto API / AES-GCM) sobre o contrato `lume.copia` v2, mantendo o app 100% funcional offline e sem conta obrigatória.
- [ ] **Empacotamento comercial de distribuição:** definição clara da camada aberta (Lei Integral + busca + 1 microecossistema completo demonstrativo) versus coleções curadas de microecossistemas, exibindo publicamente o selo de conferência normativa (fonte oficial + data + revisão editorial).

---

## 7. Onda 5 · Estudo por capítulo, casos e laboratórios (`E13–E19`)

**Finalidade.** Organizar o estudo da lei seca em ecossistemas temáticos (`D30`): da lei para o caso, com o capítulo como unidade de leitura (`D32`) e Sucessões como único piloto (`D31`). Executa antes de `E09–E12`, que seguem pendentes e sem renumeração.

**Regras de execução.** Uma fase, uma branch, um PR, sem merge: a `main` publica o site depois do fluxo `Qualidade`, e quem funde é o responsável. A fase seguinte parte da `main` com a anterior fundida. `npm run verify` verde antes do PR. Nenhum conteúdo é marcado como `conferido` (ato humano). Não alterar `lume.progresso.2`, IDs publicados nem histórico. A documentação que descreve comportamento só muda na fase que o entrega.

**Resoluções obrigatórias.**

- **Questão de prova de cinco alternativas:** não implementar. `D11` e o escopo (`implementacao.md`, seção 2) admitem só pergunta aberta, lacuna e certo ou errado; a decisão fica em aberto.
- **Caso que cruza capítulos:** sugestão sempre clicável, com os artigos ainda não estudados. Sem trava (`D19`, `D34`).
- **Capítulo e sessão:** capítulo é leitura livre na Lei. A sessão guiada por seções (`D10`) continua igual; não renomear `secao` nem migrar sessão.
- **Revisar:** mantém a ordem por vencimento (`implementacao.md`, 4.1). Rótulo canônico: “Preciso revisar”.
- **Identidade e telas:** vale a seção 6.3 da v1 (sem copiar CSS do protótipo). O capítulo (cartões por artigo), o artigo em foco e o caso aberto pelo capítulo têm tela própria dentro de `#/lei`, como no protótipo; a Lei por unidade e por diploma conserva o painel e o modo foco. No computador, três colunas (`N13`).
- **Laboratório:** a interface escolhe o motor pelo campo `modelo`; nunca testa nome de instituto, unidade ou ramo (`D22`, `D35`).
- **Menu:** fica no alto, no cabeçalho, em todas as larguras (`D38`). Superado pela `D40` na R01: no celular, o menu fica embaixo, em quatro colunas; na tela larga, no alto.

### E13 · Documentos e decisões

- [x] Registrar `D30–D38`, a Onda 5, `V15–V27` e o controle de andamento neste plano.
- [x] Alinhar `implementacao.md` (`N02`, escopo, seção 3.1, 6.2, 6.4 e 10) e `AGENTS.md` ao que já existe: laboratório como modo da Lei, nota marginal e “Meus grifos”, lente Instituto e publicação pelo Pages.
- [x] Criar a ficha `docs/curadoria/piloto-1b-sucessoes-vocacao-legitima.md` (`D25`) e a seção “Laboratórios” do padrão de microecossistemas.
- **Critério:** `npm run check` verde e nenhum documento anuncia função ainda inexistente.

### E14 · Tela truncada

- [x] Separar as classes: `.lei-barra` fica só para a barra de progresso (4 px, `overflow: hidden`) e a barra de ferramentas (lentes, oclusão, foco) passa a `.lei-ferramentas`, que hoje herda a altura de 4 px.
- [x] Na Lei e em Revisar, reduzir o cabeçalho grande a uma linha com caminho e estado, e compactar o cartão da unidade que precede o capítulo.
- [x] Mover a navegação do celular, hoje em barra fixa inferior, para o alto da página (`D38`).
- [x] Cenário Playwright nas três resoluções.
- **Critério (`V15`):** em 1440×780, 1093×614 e 390×750, na lente Texto e sem rolar, as ferramentas aparecem inteiras e o início do primeiro artigo está visível; em Revisar, o enunciado está visível; sem rolagem horizontal em 320 px.

### E15 · Importador do Código Civil

- [x] Em `src/dados/importacao-lei.js`, reconhecer cabeçalhos com e sem acento (`TITULO`, `CAPITULO`) e acrescentar o nível `Subtítulo` entre `Título` e `Capítulo` (também em `src/dados/contrato.js`). Hoje o cabeçalho não reconhecido é colado ao texto do artigo anterior, e a estrutura se perde (por exemplo, os arts. 1.857–1.859 caem no capítulo do Direito de Representação).
- [x] Rodar `scripts/conferir-lei.mjs` antes de reimportar e relatar divergências que não decorram do defeito. A situação do CC continua `importado`.
- [x] Migração idempotente, testada também na importação de cópia `lume.copia`, para os sete artigos cujo texto perde o cabeçalho colado (`cc.985`, `cc.996`, `cc.1590`, `cc.1688`, `cc.1693`, `cc.1710` e `cc.1856`, todos `.v1`): revisões, grifos e notas ancorados em `versaoTexto` passam ao novo hash. Se o hash esperado divergir, parar e relatar. Marca que alcance o trecho removido é descartada ou recortada, sem erro. Documentar em `governanca.md`.
- **Critério (`V16`, `V17`):** teste do importador com `TITULO`, `CAPITULO` e `SUBTÍTULO`; teste que reprova cabeçalho dentro do texto de artigo; art. 1.857 em “Título III, Capítulo I”; marca, nota e “Entendi” do art. 1.856 preservados.

### E16 · Área → instituto → capítulo → artigo

- [x] Dado novo `acervo/institutos/civil.sucessoes.json` (`id`, `versaoFormato`, `ramo`, `titulo`, `tronco { sigla, de, ate }`), validado em `contrato.js`. Títulos e capítulos são derivados do código, não cadastrados. A ordenação por número de artigo passa a módulo utilizável no navegador, sem duplicar.
- [x] Telas dentro de `#/lei`: escolha (área e instituto, com “Continuar de onde parei”), instituto (títulos e capítulos com “n de N artigos estudados”, via `pedirTextoIntegral`), capítulo (lente Texto com a barra “n de N”) e artigo em foco, com “Entendi, próximo”, “Preciso revisar” e “anterior”. No último artigo, leva ao bloco “Fixar este capítulo” (E17) ou, antes dele, ao próximo capítulo.
- [x] “Artigo estudado” é o que tem registro em `revisoesArtigos` na versão atual do texto; rolar ou abrir não conta e não há campo novo de leitura.
- [x] Conexões nomeadas (`D33`): nome da lei acima do número, vindo de `diplomas.js`, com campo opcional `assunto` para lei especial.
- [x] Preservar a rota `#/lei/<unidade>?artigo=<id>`, o índice por diploma, a busca e `Ctrl+K`.
- **Critério (`V18`–`V20`):** percorrer por teclado e toque da escolha até o art. 1.813; links antigos funcionam; nenhum teste de instituto no código.

### E17 · Fixar o capítulo

- [x] Função pura em `src/dominio/casos-do-capitulo.js` que, para um capítulo, reúne os casos de unidade e os integrados cujos `quesitos[].fontes` tocam ao menos um artigo dele e os classifica em “Deste capítulo” e “Cruzam capítulos” (listando as fontes de fora, com o nome da lei e marcando as não estudadas). O artigo da fonte é o artigo inteiro, mesmo quando o acervo cita um trecho dele.
- [x] Ao abrir um caso pelo capítulo, a solução fica oculta até “Conferir solução” (o rótulo que a aplicação já usa, `D21`) e só então vêm “Acertei” e “Preciso rever”. O caso de unidade grava o mesmo evento da aplicação guiada (`eventoDeCaso`, em `sessao.js`) em `db.casos`, sem `sessaoId`: não conta como caso respondido de nenhuma sessão, não registra conclusão de unidade e não toca a sessão aberta. O caso integrado segue o caminho próprio (`avaliarCaso`, com cartão FSRS) e só é avaliado novo ou vencido. Capítulo sem caso diz isso em uma linha. O último artigo do capítulo leva ao bloco “Fixar este capítulo”, que traz o caminho para o capítulo seguinte.
- **Critério (`V21`, `V22`):** no build público atual, travado em teste:

| Capítulo                                     | Deste capítulo                                          | Cruzam                                                     |
| -------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------- |
| Aceitação e renúncia (1.804–1.813)           | `guarda-e-silencio`, `duas-sucessoes`, `duas-filhas`    | `duas-dividas` (CPC 615, 616, 642), `indignidade.caso-bia` |
| Excluídos da sucessão (1.814–1.818, 1.815-A) | `caso-alice`, `caso-luisa`, `caso-elisa`, `caso-otavio` | `caso-bia` (CC 1.811)                                      |

### E18 · Laboratórios de partilha e legítima

- [x] Dados em `acervo/laboratorios/<id>.json`, com o ciclo editorial dos mapas (`amostra` só na demonstração; `conferido` com data no build público; fontes vigentes e conferidas), filtro em `recortarAcervo` e validação em `contrato.js`. Os dois laboratórios do piloto (`civil.sucessoes.laboratorio.partilha` e `.legitima`) estão em `amostra`, e os 14 dispositivos do CC que citam foram cadastrados a partir da lei integral importada, pendentes de conferência.
- [x] Cálculo em funções puras `src/dominio/laboratorios/partilha.js` e `legitima.js`, que devolvem valores, IDs das regras aplicadas e avisos. Valores em centavos inteiros; sobra de divisão por regra determinística, com aviso.
- [x] Interface genérica por `modelo` (`src/interface/laboratorio.js` e `laboratorio.css`) e lente “Laboratório” na Lei, só quando houver laboratório disponível para o instituto. Nada é persistido: sem pontuação nem agenda.
- [x] A tela mostra sempre o que não foi considerado e o fundamento de cada linha, com a meação separada da herança. Antes de ver, o estudante pode arriscar o resultado (opcional, não gravado).
- [x] Os casos P1–P10 e L1–L3 estão na ficha `piloto-1b-sucessoes-vocacao-legitima.md`, que precisa existir antes do código (`D25`).
- **Critério (`V23`–`V25`).**

### E19 · Progresso e motivo do erro

- [x] Tela apenas de leitura, reaproveitando `painel.js`, `indicadores.js` e `progresso.js` (sem calcular a mesma coisa duas vezes): artigos lidos, lembrou na revisão, casos certos, dias estudados, reler agora, domínio por artigo, 7 e 14 dias e “Por que você erra” (`R09`). O desempenho por tipo de item e a data-alvo saíram na `R10`, por estarem fora do protótipo e do registro de superfícies.
- [x] Campo opcional `motivos` (lista, um por quesito errado) no evento de `db.casos` do caso aberto pelo capítulo, de unidade ou que cruza capítulos: `artigo`, `norma` (a ligação com a outra norma) ou `aplicacao`, perguntado em “Por quê?” depois de Errei, com **Pular**. Validado em `migracao.js` quando presente; registros antigos seguem válidos; a cópia leva o campo de ida e volta. A sessão guiada (complementar) e a revisão do caso integrado em Revisar não perguntam o motivo: Revisar segue a recordação, sem etapa a mais.
- [x] Sem dado, a frase de ausência, nunca 0%.
- **Critério (`V26`, `V27`).**

### E20 · Microecossistema de ponta a ponta (`D39`)

- [x] A Lei abre em “Por instituto”. O seletor fica com “Por instituto” e “Por diploma”; “Por unidade” sai. Os endereços `#/lei/<unidade>` continuam abrindo a unidade, e `#/lei?artigo=<id>` abre a leitura isolada.
- [x] O instituto reúne o microecossistema: além dos capítulos, mostra o mapa, os laboratórios e as sessões guiadas (as unidades), com o total de perguntas e casos. O mapa e o laboratório abrem dentro do instituto, com volta para ele. A ligação vem do dado: a unidade e o mapa pertencem ao instituto quando citam artigos do tronco; o laboratório, pelo `institutoId`. Nenhum teste de nome de instituto.
- [x] O capítulo tem três abas, abertas a qualquer momento (sem trava, `D19`): **Ler** (os cartões), **Recordar** (as perguntas cujas fontes tocam o capítulo) e **Aplicar** (os casos da `E17`). No Recordar, a resposta só aparece depois de “Mostrar resposta”. A primeira avaliação cria o cartão FSRS com o mesmo evento de histórico da sessão, sem `sessaoId`. A pergunta que já tem cartão fica para Revisar. O fim de Ler mantém “Fixar este capítulo”, e as abas ficam à vista no alto.
- [x] Os botões “Ver unidade na Lei” (Hoje, mapa, painel, Progresso e paleta) levam ao instituto da unidade, com a sessão guiada em destaque.
- **Critério (`V28`–`V30`).**

### E21 · Foro, via e prazo do inventário

- [x] A ficha `docs/curadoria/piloto-1c-sucessoes-inventario.md` (`D25`) traz os modelos, os dispositivos, as regras, as notas e os casos I1–I9 e T1–T5, todos pendentes de conferência.
- [x] Dois modelos **genéricos** em `src/dominio/laboratorios/`: `enquadramento` lê a tabela `decisoes` do laboratório (vence o primeiro caso que bate) e `linha-do-tempo` lê `marcos` e `verificacoes` (meses pelo `CC, art. 132, § 3º`). O motor recebe o laboratório e não conhece o instituto (`D22`, `D35`, `D36`). O contrato valida as tabelas e o novo tipo de entrada `data`.
- [x] Os laboratórios `civil.sucessoes.laboratorio.foro-via` e `.prazos` ficam em `amostra`. Os dispositivos novos (`CC 132`; `CPC 23, 659, 664, 665, 666`) foram cadastrados da lei integral e estão pendentes de conferência. Também ficam pendentes a Lei 6.858/1980 (como `fundamentoPendente`), a regulamentação do CNJ e o conflito entre o `CC, art. 1.796` e o `CPC, art. 611`, que ficam em notas.
- [x] A interface mostra resultados em texto e em data além de reais, e o campo de data.
- **Critério (`V31`–`V32`).**

### Curadoria humana e próximos institutos

Os itens abaixo dependem do responsável e não são tarefa de agente: conferir `acervo/mapas/civil.sucessoes.mapa.json` (enquanto em `amostra`, a lente Instituto, as pontes CC × CPC e o caso da Ana não aparecem no site público), conferir a ficha 1b (laboratórios só na demonstração até lá), conferir os capítulos além de Aceitação/renúncia e Excluídos (têm texto, “Entendi” e grifos, sem perguntas nem casos) e as lacunas e itens de certo ou errado, hoje pendentes. Na ficha 1b, decidir também sobre a união estável (STF, Tema 809), fora do primeiro laboratório.

Receita para o próximo instituto (`D36`): ficha de curadoria; arquivo em `acervo/institutos/`; dispositivos conferidos, unidades, casos e mapa; laboratório com um modelo existente. Se o problema for de outra natureza (linha do tempo, requisitos), cria-se o modelo uma vez, genérico, e reutiliza-se. Se isso exigir código por instituto, o desenho falhou. A prescrição penal usa o modelo `linha-do-tempo` (marcos interruptivos e suspensivos, prescrição intercorrente) e depende de importar o CP (`E10`).

---

## 7a. Onda 6 · Fluxo único, revisão 3.0 (`R01–R10`)

A onda refaz a interface por subtração, tela a tela, na ordem do caminho principal de [`docs/superficies.md`](superficies.md). Cada fase substitui superfícies e remove as antigas no mesmo PR, registra a mudança no registro e anexa capturas de tela comparadas ao protótipo (celular de 390 px, tela larga de 1440 px e 320 px). Nenhuma fase muda chave, esquema, IDs ou histórico; uma mudança de regra de estudo exige decisão própria.

| Fase | Entrega                                                                                                                                 | Sai no mesmo PR                                                                    |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| R01  | Tokens 3.0 em `base.css` (cores, tipos, raios, bordas, movimento), menu inferior no celular e superior na tela larga, entrada “Ajustes” | Trilha do método no cabeçalho; botões fixos de letra e tema                        |
| R02  | Hoje: Continuar lendo, Para revisar, Escolher o que estudar, uma ferramenta                                                             | Seu dia, Etapa para reforçar e Unidade concluída em Hoje                           |
| R03  | Lei · índice: área, instituto, grade de capítulos, Para fixar o que leu e Ferramentas complementares                                    | Hub do instituto; seletor de modos; lentes Mapa da unidade, Unidades e Laboratório |
| R04  | Capítulo: um artigo por vez, chips, Anterior e Próximo, Fixar este capítulo                                                             | Capítulo em cartões; abas Ler, Recordar e Aplicar                                  |
| R05  | Artigo: aviso de prazo superado, selo da relação (altera, completa, nota), Revisar depois                                               | Modo foco; oclusão do texto contínuo; teste rápido e desenho radial do painel      |
| R06  | Caso quesito a quesito                                                                                                                  | Caso com todos os quesitos de uma vez                                              |
| R07  | Laboratório no padrão do protótipo (blocos, contadores, Ocultar valores para prever, Por quê?)                                          | Seletor de laboratórios em fileira; “Arriscar antes de ver”                        |
| R08  | Revisar: artigos primeiro, depois o que testa a leitura                                                                                 | Abas da fila                                                                       |
| R09  | Progresso: quatro indicadores, Reler agora, Domínio por artigo, motivo do erro, 7 e 14 dias                                             | Cobertura por unidade; Próximas ações; histórico do artigo na Lei                  |
| R10  | Auditoria final: nenhuma superfície fora do registro, nenhum CSS ou `data-a` órfão, README só com o presente                            | O que a auditoria encontrar                                                        |

**Decisão do responsável (9 de dezembro de 2026).** O protótipo foi aprovado por inteiro, inclusive a modelagem e as métricas. O Recordar sai do capítulo; as perguntas do capítulo lido entram em Revisar, depois dos artigos. A `R04` documenta e testa essa mudança de quando acontece a primeira avaliação, sem mudar chave, esquema ou histórico.

**Depois da `R10`.** A questão de prova (cinco alternativas, padrão FGV) e o fluxograma de penalidades são fases próprias, com ficha de curadoria antes do código (`D25`).

## 8. Matriz de aceitação da v2 (`V01–V32`)

| ID  | Onda | Cenário de verificação                                                                            | Resultado exigido                                                                                                 |
| --- | ---- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| V01 | 1    | Errar um artigo duas vezes seguidas (`Again → Again`)                                             | Estado permanece `"em estudo"` / `"para revisar"`, nunca `"dominada"` antes de graduar para `review`              |
| V02 | 1    | Marcar artigo da lei integral como `"Preciso revisar"` e aguardar vencimento                      | Badge do cabeçalho, botão `"Revisar agora"`, `Hoje`, `Revisar` e `Progresso` mostram a mesma contagem             |
| V03 | 1    | Abrir `CC, art. 1.598` e `CC, art. 1.337` na `Lei`                                                | `art. 1597` liga ao art. 1.597 (nunca 159) e `Art. 1337` não cria conexão falsa para 133                          |
| V04 | 1    | Revisar pergunta multi-fonte, caso integrado e clicar `"Ver no mapa"` em `CPC, art. 48`           | Todas as fontes aparecem; caso entra no resumo final; botão abre diretamente o mapa na etapa correta              |
| V05 | 1    | Buscar termo amplo (`"cc"`) com lei integral carregada e testar offline pós-deploy no SW          | Busca permanece responsiva com lista limitada/paginada; chunks dinâmicos carregam sem erro no fluxo offline       |
| V06 | 2    | Validar mapa com 3+ diplomas e lei especial sem capítulos (ex.: `Lei 6.858/80`)                   | Build aceita `localizacao` vazia, preserva IDs canônicos e exige 2+ diplomas/camadas no caso integrado            |
| V07 | 2    | Completar e recarregar um exercício de Contraste; revisar Contraste vencido                       | Estado persiste em `lume.progresso.2`, entra na fila de `Revisar` via FSRS e preserva backups anteriores          |
| V08 | 2    | Auditar novos grafos, raias e Leitura Espelhada em desktop, mobile (`320/390 px`), claro e escuro | Zero emojis, contenção cromática (`D24`), zero setas sobre texto, dimming funcional e alternativa textual integra |
| V09 | 3    | Avaliar item em `Revisar` e acionar `"Desfazer"` dentro de 5 segundos                             | Cartão, evento e posição na rodada retornam exatamente ao estado anterior sem duplicação                          |
| V10 | 3    | Ativar Modo Oclusão na `Lei`, grifar artigo importado e salvar nota marginal                      | Trechos ocultam/revelam por teclado e clique; grifo e nota persistem ancorados em `versaoTexto`                   |
| V11 | 3    | Alterar redação de artigo grifado em edição de teste                                              | Aviso de redação atualizada exibe diff claro entre texto antigo e novo sem migrar grifo para trecho incorreto     |
| V12 | 3    | Testar leitura em áudio em navegador com e sem vozes `pt-BR`                                      | Reprodução acompanha artigo com controle de velocidade; ausência de API oculta o controle sem erro                |
| V13 | 4    | Rodar `conferir-lei.mjs` e `nova-unidade.mjs` sobre novo código (`CF` ou `CPP`)                   | Relatório lista alterações oficiais/ADIs e gera esqueleto válido sem marcar nada como conferido automaticamente   |
| V14 | 4    | Migrar cópia de segurança v1 (`F17d`) para build v2 completo                                      | 100% dos cartões, eventos, sessões, conclusões e grifos preservados sem perda nem alteração de vencimento         |
| V15 | 5    | Abrir Lei e Revisar em 1440×780, 1093×614 e 390×750                                               | Conteúdo visível sem rolar; sem rolagem horizontal em 320 px                                                      |
| V16 | 5    | Importar página com cabeçalhos sem acento e Subtítulos                                            | Estrutura correta e nenhum cabeçalho dentro de artigo                                                             |
| V17 | 5    | Atualizar com marcas nos sete artigos afetados                                                    | Marcas, notas e avaliações preservadas                                                                            |
| V18 | 5    | Ir da área ao artigo por teclado e toque                                                          | Caminho completo, com “n de N” correto                                                                            |
| V19 | 5    | “Entendi, próximo” até o fim do capítulo                                                          | Grava, avança e, no último artigo, leva à fixação                                                                 |
| V20 | 5    | Ver conexões de um artigo com CPC e lei especial                                                  | Nome e assunto acima do número                                                                                    |
| V21 | 5    | Abrir os dois capítulos do piloto                                                                 | Casos conforme a tabela da `E17`                                                                                  |
| V22 | 5    | Resolver caso pelo capítulo com sessão aberta                                                     | Registro igual ao da sessão, sessão preservada e sem conclusão falsa                                              |
| V23 | 5    | Rodar P1–P10 e L1–L3 (ficha 1b)                                                                   | Resultados exatos                                                                                                 |
| V24 | 5    | Build público com laboratório em `amostra`                                                        | Lente ausente                                                                                                     |
| V25 | 5    | Usar o laboratório em 320 px e por teclado                                                        | Sem rolagem horizontal; foco preservado ao recalcular                                                             |
| V26 | 5    | Errar caso, informar e pular o motivo                                                             | Contagem correta; pular é aceito                                                                                  |
| V27 | 5    | Importar cópia anterior à `E19`                                                                   | Nenhuma perda                                                                                                     |
| V28 | 5    | Abrir a Lei pelo menu e o instituto de Sucessões                                                  | Mapa, laboratórios e sessões guiadas no instituto; volta ao instituto sem perder o lugar                          |
| V29 | 5    | Recordar no capítulo Aceitação e renúncia, sem ler os artigos                                     | Resposta oculta até mostrar; a primeira nota cria o cartão e aparece em Revisar; a sessão aberta não muda         |
| V30 | 5    | Abrir endereços antigos `#/lei/<unidade>` e `#/lei?artigo=<id>`                                   | Continuam funcionando                                                                                             |
| V31 | 5    | Variar os fatos no laboratório de foro e via                                                      | Foro e via mudam pelo primeiro caso da tabela, com fundamento, nota pendente e o que não foi considerado          |
| V32 | 5    | Variar as datas na linha do tempo do inventário                                                   | Meses contados pelo CC, art. 132, § 3º; aviso de atraso; datas invertidas não calculam; 320 px sem rolagem        |

---

## 9. Controle de andamento (`E01–E21`, `R01–R10`)

| Fase | Onda | Escopo resumido                                        | Situação  | Evidência / Commit                                                                                                                                      |
| ---- | ---- | ------------------------------------------------------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E01  | 1    | Bugs críticos (FSRS, agenda, remissões, mapa, SW, DOM) | Concluída | `fix/e01-estabilizacao-critica` · `npm run verify` verde (187 unitários + 99 Playwright)                                                                |
| E02  | 1    | Bugs moderados, performance lei integral, A11y e CSS   | Concluída | `fix/e02-estabilizacao-moderada` · `npm run verify` verde (193 unitários + 100 Playwright)                                                              |
| E03  | 2    | Curadoria pré-código: taxonomia + fichas de 3 pilotos  | Concluída | `docs/e03-curadoria-microecossistemas` · `docs/curadoria/` (padrão + 3 fichas) + `npm run check` verde                                                  |
| E04  | 2    | Contrato multi-diploma, tensões e Contraste no FSRS    | Concluída | `feat/e04-contrato-multidiploma-contraste` · `npm run verify` verde (199 unitários + 101 Playwright, V06–V07)                                           |
| E05  | 2    | Redesign de grafos, raias e Leitura Espelhada          | Concluída | `feat/e05-cerebro-conceitual-grafos-espelhada` · `npm run verify` verde (203 unitários + 104 Playwright, V08) + `/demo/` no Pages                       |
| E06  | 2    | Diagnóstico por camada, Caderno do Mapa e degustação   | Concluída | `feat/e06-diagnostico-caderno-degustacao` · `npm run verify` verde (206 unitários + 107 Playwright)                                                     |
| E07  | 3    | `ts-fsrs` v6 (`Fuzzing`, `Leeches`, `Desfazer`) + erro | Concluída | `feat/e07-fsrs-avancado-pontos-criticos` · `npm run verify` verde (213 unitários + 112 Playwright, V09)                                                 |
| E08  | 3    | Oclusão na Lei, grifos livres, nota marginal e prazos  | Concluída | `feat/e08-oclusao-grifos-notas-prazos` · `npm run verify` verde (217 unitários + 114 Playwright, V10)                                                   |
| E09  | 3    | Redline legislativo, áudio offline e portabilidade     | Pendente  | —                                                                                                                                                       |
| E10  | 4    | Pipeline híbrido (Câmara/Planalto + Senado) e CLIs     | Pendente  | —                                                                                                                                                       |
| E11  | 4    | Expansão do catálogo e otimizador FSRS em WASM         | Pendente  | —                                                                                                                                                       |
| E12  | 4    | Sync E2EE Desktop ↔ Celular e empacotamento comercial  | Pendente  | —                                                                                                                                                       |
| E13  | 5    | Documentos e decisões `D30–D38`                        | Concluída | PR #56 (fundido na `main`) · `npm run check` verde                                                                                                      |
| E14  | 5    | Corrigir a tela truncada                               | Concluída | PR #57 (fundido na `main`) · `npm run verify` verde (V15: 1440×780, 1093×614, 390×750 e 320 px)                                                         |
| E15  | 5    | Importador do CC (Subtítulo e acentos) com migração    | Concluída | PR #58 (fundido na `main`) · `npm run verify` verde (V16, V17)                                                                                          |
| E16  | 5    | Área → instituto → capítulo → artigo                   | Concluída | PR #59; apresentação refeita para tela larga (linhas em colunas, trilho do código, painel recolhido) · `npm run verify` verde (136 Playwright, V18–V20) |
| E17  | 5    | Fixar o capítulo com casos                             | Concluída | PR #65 · `npm run verify` verde (V21, V22 e 320 px; tabela da E17 travada no build público)                                                             |
| E18  | 5    | Laboratórios de partilha e legítima                    | Concluída | PR #66 · `npm run verify` verde (V23, V24, V25 e 320 px; laboratórios em `amostra`, só na demonstração)                                                 |
| E19  | 5    | Progresso ampliado e motivo do erro                    | Concluída | Entregue com a R09 e a R10; Pular no Por quê? (V26) e cópia com motivos de ida e volta (V27) · `npm run verify` verde                                   |
| E20  | 5    | Microecossistema de ponta a ponta (`D39`)              | Concluída | PR #68 · `npm run verify` verde (V28, V29, V30; 256 unitários e 148 Playwright)                                                                         |
| E21  | 5    | Foro, via e prazo do inventário                        | Concluída | PR #69 · `npm run verify` verde (V31, V32)                                                                                                              |
| R01  | 6    | Tokens 3.0 e navegação                                 | Concluída | Tokens 3.0, menu inferior no celular, Ajustes; trilha do método e botões fixos de letra e tema removidos · `npm run verify` verde                       |
| R02  | 6    | Hoje                                                   | Concluída | Continuar lendo, Para revisar, Escolher o que estudar e um laboratório; Seu dia e Reler agora em Progresso · `npm run verify` verde                     |
| R03  | 6    | Lei · índice                                           | Concluída | Índice com grade de capítulos, Para fixar o que leu e Ferramentas complementares; saem hub, seletor de modos e lentes · `npm run verify` verde          |
| R04  | 6    | Capítulo                                               | Concluída | Um artigo por vez com chips, Anterior e Próximo; caso que cruza trancado; perguntas em Revisar; saem cartões, abas e Recordar · `npm run verify` verde  |
| R05  | 6    | Artigo                                                 | Concluída | Aviso de tensão; selos altera, completa e nota; notas editoriais; Revisar depois; saem foco, oclusão, teste rápido e desenho · `npm run verify` verde   |
| R06  | 6    | Caso                                                   | Concluída | Um quesito por vez, Responda de cabeça e confira, Acertei ou Errei; o último grava o caso; sai o caso com todos os quesitos · `npm run verify` verde    |
| R07  | 6    | Laboratório                                            | Concluída | Seletor em blocos, contador − +, Ocultar valores para prever, Por quê?; saem a fileira, Arriscar antes de ver e o palpite · `npm run verify` verde      |
| R08  | 6    | Revisar                                                | Concluída | Fila com Artigos para reler primeiro e depois o que testa a leitura, tipo em cada item, contagem de pendentes; saem as abas · `npm run verify` verde    |
| R09  | 6    | Progresso                                              | Concluída | Quatro indicadores, Reler agora, Domínio por artigo, Por que você erra, 7 e 14 dias; cópia e retenção em Ajustes · `npm run verify` verde               |
| R10  | 6    | Auditoria do registro                                  | Concluída | Saem vade-mécum, desempenho, dificuldades, data da prova e agendamento; hoje = selo de Revisar; CSS e data-a sem órfãos · `npm run verify` verde        |

**Ordem de execução.** `E13 → E14` e `E15` (independentes entre si) `→ E16 → E17` e `E18` (esta também exige a ficha 1b) `→ E19`, antes de `E09–E12`. A branch de cada fase parte da `main` com a anterior fundida; se não estiver, avisar e declarar a dependência.
