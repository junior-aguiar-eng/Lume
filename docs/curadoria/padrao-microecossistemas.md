# Lume · Padrão Editorial e Curadoria de Microecossistemas (v2)

**Fase:** `E03` (Onda 2 · pré-código) · **Complementa:** [`docs/governanca.md`](../governanca.md) e [`docs/plano-v2.md`](../plano-v2.md) (`D23`, `D25`, `D26`)

Este documento fixa o modelo jurídico-editorial que precede a alteração do contrato de dados (`E04`) e o redesign visual (`E05`). Ele define como diplomas entram no acervo, onde termina a letra da lei e começa a nota editorial, quais dispositivos passam no filtro de pertinência e qual é a estrutura padrão de uma Ficha de Curadoria.

> **Regra de veracidade:** nenhum dispositivo, vínculo ou nota mencionado nas fichas curatoriais desta pasta é classificado como `conferido`. A conferência humana contra a publicação oficial continua obrigatória antes de promover qualquer item para `acervo/` (`docs/governanca.md`).

---

## 1. Taxonomia canônica de diplomas

### 1.1 Regra de identificadores imutáveis

Cada diploma recebe um identificador técnico curto, minúsculo e permanente (`idDiploma`), usado como prefixo canônico de todos os seus dispositivos (`<idDiploma>.<artigo>.v1`):

- **Constituição e códigos estruturais:** sigla consagrada em minúsculas (`cf`, `adct`, `cc`, `cpc`, `cp`, `cpp`, `cdc`, `ctn`, `clt`, `eca`, `lindb`).
- **Leis especiais e estatutos sem sigla universal:** padrão `<especie>-<numero>-<ano>`:
  - Lei ordinária: `lei-<num>-<ano>` (ex.: `lei-6858-1980`, `lei-6015-1973`, `lei-7960-1989`, `lei-8072-1990`, `lei-9099-1995`, `lei-13869-2019`, `lei-14133-2021`);
  - Lei complementar: `lc-<num>-<ano>` (ex.: `lc-101-2000`, `lc-123-2006`);
  - Decreto-lei: `dl-<num>-<ano>` (ex.: `dl-3365-1941`, salvo os códigos/leis estruturais já fixados por sigla própria como `cp`, `cpp`, `clt`, `lindb`).
- **Retrocompatibilidade absoluta:** IDs já publicados (`cc.*` e `cpc.*`) permanecem inalterados. O `ADCT` usa prefixo próprio `adct` (ex.: `adct.10.v1`) para evitar colisão numérica com `cf.<artigo>.v1`.

### 1.2 Política de dois níveis de ingestão

Para evitar explosão de bundle e manutenção desnecessária, o acervo adota duas modalidades de ingresso de diplomas:

1. **`lei-integral` (códigos estruturais):** importados na íntegra em `acervo/lei-integral/<sigla>.json` com `situacao: "importado"` (carregamento sob demanda via chunk dinâmico). Dispositivos curados em `acervo/dispositivos/` prevalecem sobre o importado com o mesmo ID.
2. **`artigos-pontuais` (leis satélites e normas complementares):** apenas os artigos aprovados na Matriz de Pertinência de ao menos um microecossistema entram em `acervo/dispositivos/`. Não exigem arquivo em `acervo/lei-integral/`, nem estrutura hierárquica de capítulos quando a lei não a possui (`localizacao: []`, a ser suportado em `E04`).

### 1.3 Tabela canônica de diplomas (catálogo inicial v2)

| `idDiploma`      | Sigla (exibição) | Nome completo                                                        | Nível              | `urnLex` (pendente de validação no CLI `E10`)                                     | Estrutura hierárquica                 |
| ---------------- | ---------------- | -------------------------------------------------------------------- | ------------------ | --------------------------------------------------------------------------------- | ------------------------------------- |
| `cf`             | `CF`             | Constituição Federal de 1988                                         | `lei-integral`     | `urn:lex:br:federal:constituicao:1988-10-05;1988`                                 | Títulos / Capítulos / Seções          |
| `adct`           | `ADCT`           | Ato das Disposições Constitucionais Transitórias                     | `artigos-pontuais` | `urn:lex:br:federal:ato.disposicoes.constitucionais.transitorias:1988-10-05;1988` | Sem capítulos (`localizacao: []`)     |
| `cc`             | `CC`             | Código Civil (Lei nº 10.406/2002)                                    | `lei-integral`     | `urn:lex:br:federal:lei:2002-01-10;10406`                                         | Partes / Livros / Títulos / Capítulos |
| `cpc`            | `CPC`            | Código de Processo Civil (Lei nº 13.105/2015)                        | `lei-integral`     | `urn:lex:br:federal:lei:2015-03-16;13105`                                         | Partes / Livros / Títulos / Capítulos |
| `cp`             | `CP`             | Código Penal (Decreto-Lei nº 2.848/1940)                             | `lei-integral`     | `urn:lex:br:federal:decreto.lei:1940-12-07;2848`                                  | Partes / Títulos / Capítulos          |
| `cpp`            | `CPP`            | Código de Processo Penal (Decreto-Lei nº 3.689/1941)                 | `lei-integral`     | `urn:lex:br:federal:decreto.lei:1941-10-03;3689`                                  | Livros / Títulos / Capítulos          |
| `cdc`            | `CDC`            | Código de Defesa do Consumidor (Lei nº 8.078/1990)                   | `lei-integral`     | `urn:lex:br:federal:lei:1990-09-11;8078`                                          | Títulos / Capítulos / Seções          |
| `ctn`            | `CTN`            | Código Tributário Nacional (Lei nº 5.172/1966)                       | `lei-integral`     | `urn:lex:br:federal:lei:1966-10-25;5172`                                          | Livros / Títulos / Capítulos          |
| `clt`            | `CLT`            | Consolidação das Leis do Trabalho (DL nº 5.452/1943)                 | `lei-integral`     | `urn:lex:br:federal:decreto.lei:1943-05-01;5452`                                  | Títulos / Capítulos / Seções          |
| `eca`            | `ECA`            | Estatuto da Criança e do Adolescente (Lei nº 8.069/1990)             | `lei-integral`     | `urn:lex:br:federal:lei:1990-07-13;8069`                                          | Livros / Títulos / Capítulos          |
| `lindb`          | `LINDB`          | Lei de Introdução às Normas do Direito Brasileiro (DL nº 4.657/1942) | `artigos-pontuais` | `urn:lex:br:federal:decreto.lei:1942-09-04;4657`                                  | Sem capítulos (`localizacao: []`)     |
| `lei-5478-1968`  | `Lei 5.478/68`   | Lei de Alimentos                                                     | `artigos-pontuais` | `urn:lex:br:federal:lei:1968-07-25;5478`                                          | Sem capítulos (`localizacao: []`)     |
| `lei-6015-1973`  | `LRP`            | Lei de Registros Públicos (Lei nº 6.015/1973)                        | `artigos-pontuais` | `urn:lex:br:federal:lei:1973-12-31;6015`                                          | Títulos / Capítulos                   |
| `lei-6858-1980`  | `Lei 6.858/80`   | Valores não recebidos em vida                                        | `artigos-pontuais` | `urn:lex:br:federal:lei:1980-11-24;6858`                                          | Sem capítulos (`localizacao: []`)     |
| `lei-7960-1989`  | `Lei 7.960/89`   | Lei da Prisão Temporária                                             | `artigos-pontuais` | `urn:lex:br:federal:lei:1989-12-21;7960`                                          | Sem capítulos (`localizacao: []`)     |
| `lei-8009-1990`  | `Lei 8.009/90`   | Lei da Impenhorabilidade do Bem de Família                           | `artigos-pontuais` | `urn:lex:br:federal:lei:1990-03-29;8009`                                          | Sem capítulos (`localizacao: []`)     |
| `lei-8072-1990`  | `Lei 8.072/90`   | Lei dos Crimes Hediondos                                             | `artigos-pontuais` | `urn:lex:br:federal:lei:1990-07-25;8072`                                          | Sem capítulos (`localizacao: []`)     |
| `lei-8429-1992`  | `LIA`            | Lei de Improbidade Administrativa                                    | `artigos-pontuais` | `urn:lex:br:federal:lei:1992-06-02;8429`                                          | Capítulos                             |
| `lei-9099-1995`  | `Lei 9.099/95`   | Lei dos Juizados Especiais                                           | `artigos-pontuais` | `urn:lex:br:federal:lei:1995-09-26;9099`                                          | Capítulos / Seções                    |
| `lei-13869-2019` | `Lei 13.869/19`  | Lei de Abuso de Autoridade                                           | `artigos-pontuais` | `urn:lex:br:federal:lei:2019-09-05;13869`                                         | Capítulos                             |
| `lei-14133-2021` | `Lei 14.133/21`  | Nova Lei de Licitações e Contratos Administrativos                   | `lei-integral`     | `urn:lex:br:federal:lei:2021-04-01;14133`                                         | Títulos / Capítulos                   |

---

## 2. Fronteira normativa (Letra da Lei × Nota Editorial)

O Lume preserva uma fronteira estrita entre **texto normativo primário** e **camada interpretativa/administrativa**, de modo que o estudante nunca confunda a letra da lei com entendimento jurisprudencial ou ato infralegal.

| Categoria                                                                                                              | Onde entra                                                                                                     | Regra editorial                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Constituição Federal e ADCT**                                                                                        | `acervo/dispositivos/` (`tipo: "literal"` ou `"recorte"`)                                                      | Transcrição conferida da fonte oficial, com `notasRedacao` de emendas constitucionais.                                                                                                                                                                  |
| **Códigos, Leis Complementares, Leis Ordinárias, Decretos-Leis e MPs vigentes**                                        | `acervo/dispositivos/` (ou `acervo/lei-integral/` como `importado`)                                            | Entram como dispositivos primários. Artigos superados tacitamente por lei posterior (ex.: `CC, art. 1.796` × `CPC, art. 611`) **mantêm a transcrição literal fiel** e recebem relação `superado-por` + `nota` explicativa; nunca têm o texto reescrito. |
| **Atos infralegais e normativos administrativos** (Resoluções do CNJ, provimentos, decretos regulamentares, portarias) | Exclusivamente em `notas` (`natureza: "interpretacao"` ou `"regulamento"`), vinculadas à etapa ou ao contraste | Jamais entram como dispositivo literal nem geram perguntas autônomas de lei seca. Devem trazer número do ato, artigo citado e status de conferência explícito (ex.: `Resolução CNJ nº 35/2007` sobre inventário extrajudicial).                         |
| **Jurisprudência (STF / STJ), ADIs, Recursos Repetitivos e Súmulas**                                                   | Exclusivamente em `notas` (`natureza: "jurisprudencia"`) ou em `ressalva` de Contrastes/Gabaritos              | Sempre acompanhadas da distinção explícita: _"pela letra da lei [X]; segundo o STF/STJ [Y]"_. Exige número do precedente/súmula/ADI e revisão humana antes de retirar a marca `Pendente de conferência`.                                                |
| **Doutrina consolidada e Enunciados (CJF / FPPC)**                                                                     | Exclusivamente em `notas` (`natureza: "interpretacao"`)                                                        | Usados apenas quando indispensáveis para explicar antinomia ou silêncio legal real; nunca substituem a fonte primária.                                                                                                                                  |

### Regras invioláveis de integridade editorial

1. **Transcrição × Síntese:** transcrição (`literal`/`recorte`) reproduz a fonte oficial ipsis litteris; síntese (`sintese`) só é admitida em amostras demonstrativas (`situacao: "amostra"`), nunca em unidades `conferido`.
2. **Conferência humana:** nenhum script ou ficha marca `situacao: "conferido"`. Todo item novo nasce `amostra` ou `pendente` até conferência humana registrada em `conferencia { data, responsavel }`.
3. **Neutralidade de texto em tensão:** quando uma ADI do STF dá interpretação conforme ou suspende eficácia parcial sem revogação formal pelo Congresso (ex.: `Lei 7.960/89`, `CC, art. 1.790`), o dispositivo preserva a redação oficial publicada e exibe marcador sóbrio de tensão + nota com o número da ADI.

---

## 3. Critério de pertinência, camadas, relações e Cérebro Conceitual

### 3.1 Teste de Pertinência (4 perguntas)

Um dispositivo de diploma satélite ou secundário **só entra no microecossistema** se responder **SIM** a pelo menos uma das perguntas abaixo (e **NÃO** for mera repetição sem consequência prática):

1. **Altera competência, prazo, legitimidade ou via procedimental?** (ex.: `CPC, art. 48`, `CPC, art. 611`, `Lei 6.858/80, art. 1º`).
2. **Cria exceção direta ou condição de eficácia à regra central?** (ex.: `CTN, art. 192` condicionando a sentença de partilha à quitação tributária; `CDC, art. 26` afastando o prazo do `CC, art. 445`).
3. **Define garantia constitucional ou limite estrutural cobrado junto ao instituto?** (ex.: `CF, art. 5º, XXX` e `XXXI` em Sucessões; `CF, art. 5º, LXI–LXVI` em Prisão).
4. **Concorre diretamente com outro diploma no mesmo caso concreto (gerando erro clássico de prova/prática)?** (ex.: `CC, art. 478` × `CDC, art. 6º, V` na revisão contratual).

Artigos meramente organizacionais, definições genéricas de outro ramo ou detalhes de execução lateral **ficam de fora** (e são registrados na seção _"Excluídos propositalmente"_ da ficha para documentar o limite do escopo).

### 3.2 Camadas normativas (`camadas` em `E04`)

O mapa v1 suportava apenas duas colunas fixas (`cc` e `cpc`). Na v2, cada microecossistema declara explicitamente **2 a 4 camadas** adequadas ao instituto (mantendo compatibilidade total com `cc`/`cpc`):

- Exemplos de camadas em Direito Privado: `Constitucional e Regras Gerais` (`CF`/`LINDB`), `Direito Material` (`CC` ou `CC` + `CDC`), `Procedimento` (`CPC`/`Lei 9.099/95`), `Satélites Especiais` (`Lei 6.858/80`, `CTN`, `LRP`).
- Exemplos de camadas em Direito Penal/Processual Penal: `Garantias Constitucionais` (`CF`), `Procedimento Penal` (`CPP`), `Leis Especiais` (`Lei 7.960/89`, `Lei 8.072/90`), `Direito Material e Responsabilidade` (`CP`, `Lei 13.869/19`).
- **Regra do caso integrado (`E04`):** todo caso integrado deve mobilizar **ao menos 2 diplomas ou 2 camadas distintas** do mapa.

### 3.3 Relações tipadas (`relacao`)

| Tipo (`relacao`) | Uso jurídico                                                             | Exemplo                                                            |
| ---------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `fundamenta`     | Garantia constitucional ou regra-base que sustenta a etapa               | `CF, art. 5º, XXX` fundamenta `CC, art. 1.784`                     |
| `procedimento`   | Regra processual que operacionaliza o direito material                   | `CPC, art. 610` operacionaliza `CC, art. 1.796`                    |
| `excecao`        | Norma especial ou ressalva que afasta a regra geral                      | `Lei 6.858/80, art. 1º` excepciona o inventário do `CPC, art. 610` |
| `superado-por`   | Dispositivo formalmente vigente na letra, mas superado por lei posterior | `CC, art. 1.796` (30 dias) superado por `CPC, art. 611` (2 meses)  |
| `complementa`    | Norma que acrescenta requisito, efeito tributário, registral ou sanção   | `CTN, art. 192` complementa a partilha (`CPC, art. 654`)           |

### 3.4 Nós do Cérebro Conceitual (`conceitos` em `E04`/`E05`)

Cada microecossistema organiza seus artigos em **5 a 8 nós conceituais didáticos** (em vez de nós isolados "Lei X → Lei Y"):

- Cada nó carrega um **conceito jurídico claro** (ex.: _Abertura da sucessão_, _Via e prazo do inventário_), um resumo de 1 linha, **chips compactos** dos artigos multi-diploma ancorados nele e arestas tipadas com verbos curtos (_abre_, _exige_, _excepciona_, _limita_).
- Ao clicar no card do conceito na interface (`E05`), **abaixo do mapa** abrem-se integralmente todos os artigos completos daquele conceito em `Source Serif 4`, com papel de cada dispositivo, eventual marcador de tensão/nota e atalho para a `Lei` ou unidade de estudo.

---

## 4. Template de Ficha de Curadoria de Microecossistema (1 página)

```markdown
# Ficha de Curadoria · <Ramo> — <Instituto>

- **ID previsto do mapa:** `<ramo>.<instituto>.mapa`
- **Situação editorial:** `rascunho-curatorial` (pré-código; todos os dispositivos pendentes de conferência oficial)
- **Camadas do microecossistema:** 1. `<Camada A>` · 2. `<Camada B>` · 3. `<Camada C>`
- **Objetivo didático (1 frase):** <O que o estudante passa a articular entre diplomas ao concluir o mapa.>

## 1. Jornada em etapas e nós conceituais (Cérebro do Instituto)

| #   | Etapa / Conceito | Função | Camadas mobilizadas | Conexão didática (verbo → próximo conceito) |
| --- | ---------------- | ------ | ------------------- | ------------------------------------------- |
| 1   | <Conceito 1>     | <func> | <Diplomas>          | <verbo curto> → <Conceito 2>                |

## 2. Inventário de diplomas e Matriz de Pertinência

### Entram no microecossistema

| Diploma | Nível                               | Artigos selecionados | Papel / Relação tipada | Critério de pertinência (1–4) | Conferência |
| ------- | ----------------------------------- | -------------------- | ---------------------- | ----------------------------- | ----------- |
| `<id>`  | `lei-integral` / `artigos-pontuais` | `arts. ...`          | `<relacao>`: <papel>   | <Critério>                    | `pendente`  |

### Excluídos propositalmente (controle de escopo)

- `<Diploma, arts.>`: <motivo objetivo de exclusão>.

## 3. Fronteiras de Contraste (pares que geram erro recorrente)

- **<Contraste 1> (`A × B`):** cenário comum, variável que muda o resultado, artigos confrontados e ressalva.

## 4. Casos integrados (mínimo 2 diplomas/camadas)

- **<Caso 1>:** resumo factual, etapas cobertas e quesitos cruzando ao menos 2 camadas/diplomas.

## 5. Notas fora da letra da lei (fronteira normativa)

- `[jurisprudencia | interpretacao | regulamento]` <Tese / Súmula / Resolução CNJ> — **Fonte a conferir:** <referência oficial>.

## 6. Mapa de risco legislativo e achados para o contrato (`E04`)

- **Riscos de alteração / ADIs:** <artigos sensíveis a reforma ou controle concentrado>.
- **Requisitos validados para `E04`:** <o que esta ficha confirma ou tensiona no contrato de dados>.
```

---

## 5. Laboratórios

**Fase:** `E18` · **Decisões:** `D35`, `D36` e `D22` (`docs/plano-v2.md`)

O laboratório é uma calculadora de hipóteses ligada a um microecossistema: o estudante inclui e retira familiares ou digita valores e vê o resultado com o fundamento de cada linha. É modo da Lei, não guarda pontuação nem histórico e não agenda revisão. A ficha de curadoria vem antes do código (`D25`).

Cada laboratório declara em `acervo/laboratorios/<id>.json`, com `institutoId` (o instituto cujos artigos o oferecem como lente) e `ordem` (qual abre primeiro):

- **Modelo (`modelo`):** o tipo de problema (por exemplo, `partilha-conjugal`, `legitima`, e no futuro `linha-do-tempo`). A interface escolhe o motor por esse campo; o código nunca testa nome de instituto, unidade ou ramo. Um modelo novo só nasce quando o problema é de outra natureza, é genérico e é reutilizado por outros institutos.
- **Entradas (`entradas`):** os campos do formulário, do tipo `opcao`, `moeda` (reais) ou `inteiro` (com `min` e `max`), com `padrao` e, se for o caso, `visivelQuando`. Campo oculto não vai ao motor. O ID da entrada é a chave que o motor lê.
- **Premissas (`premissas`):** o que o cálculo supõe verdadeiro, com o dispositivo (por exemplo, casamento sem separação de fato).
- **Regras (`regras`):** cada regra aplicada tem `id`, `texto`, `fontes` (IDs de dispositivos vigentes e conferidos) e `notas` (jurisprudência e interpretação, no formato dos mapas, sempre marcadas até a conferência). Regra cuja base legal ainda não está no acervo traz `fundamentoPendente` no lugar das fontes.
- **Avisos (`avisos`) e saídas (`saidas`):** os textos dos avisos que o motor pode devolver e os grupos e linhas do resultado, com o rótulo de cada um. O motor devolve só IDs.
- **Palpite (`palpite`, opcional):** a linha do resultado que o estudante pode arriscar antes de ver; a comparação não é gravada.
- **O que não cobre (`naoCobre`):** hipóteses excluídas, mostradas ao estudante junto com o resultado.
- **Situação:** o mesmo ciclo dos mapas. `amostra` aparece só na demonstração; `conferido` exige data e todas as fontes conferidas.

O cálculo fica em funções puras de `src/dominio/laboratorios/`, que devolvem valores, IDs das regras aplicadas e avisos. A ficha lista os casos de teste com entrada e resultado exatos. Valores em centavos inteiros; quando a divisão deixa sobra, uma regra determinística a distribui e a tela avisa.

Primeira aplicação: [ficha 1b](piloto-1b-sucessoes-vocacao-legitima.md). Laboratórios de outros ramos seguem este padrão; a prescrição penal usaria o modelo `linha-do-tempo` e depende da importação do `CP` (`E10`).
