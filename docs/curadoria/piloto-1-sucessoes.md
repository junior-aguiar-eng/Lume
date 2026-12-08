# Ficha de Curadoria · Piloto 1 — Direito Civil: Sucessões (Expandido)

- **ID do mapa:** `civil.sucessoes.mapa` (evolução direta de [`acervo/mapas/civil.sucessoes.mapa.json`](../../acervo/mapas/civil.sucessoes.mapa.json))
- **Situação editorial:** `rascunho-curatorial` (os dispositivos `cc.*` e `cpc.*` já presentes em `acervo/dispositivos/` seguem com sua situação atual; todos os novos dispositivos de `CF`, `LINDB`, `Lei 6.858/80`, `CTN` e `LRP` estão **pendentes de conferência humana com a fonte oficial**)
- **Camadas do microecossistema (4 camadas):**
  1. `Constitucional e Regras Gerais` (`CF`, `LINDB`)
  2. `Direito Material` (`CC`)
  3. `Procedimento` (`CPC`)
  4. `Satélites Especiais` (`Lei 6.858/80`, `CTN`, `LRP`)
- **Objetivo didático:** percorrer a sucessão do óbito à partilha e ao registro, articulando garantias constitucionais, lei aplicável, regras materiais do Código Civil, rito do CPC, dispensa de inventário por alvará, quitação fiscal e formalização registral.

---

## 1. Jornada em etapas e nós conceituais (Cérebro do Instituto)

O mapa preserva integralmente os 8 IDs de etapa da v1 e os agrupa em **6 nós conceituais didáticos** para o Cérebro Conceitual (`E05`), mantendo abertura completa dos artigos abaixo do canvas ao clicar em cada conceito:

| #   | Nó conceitual (Cérebro)                         | Etapas v1 vinculadas                                                 | Função         | Camadas mobilizadas           | Aresta didática (verbo → destino)                                                         |
| --- | ----------------------------------------------- | -------------------------------------------------------------------- | -------------- | ----------------------------- | ----------------------------------------------------------------------------------------- |
| 1   | **Abertura da sucessão e foro**                 | `civil.sucessoes.mapa.foro`                                          | `foro`         | `CF` · `LINDB` · `CC` · `CPC` | _exige_ → `Via e prazo do inventário` · _dispensa (em verbas)_ → `Alvará sem inventário`  |
| 2   | **Administração provisória e inventariante**    | `administracao`, `inventariante`                                     | `quem-age`     | `CC` · `CPC`                  | _representa o espólio em_ → `Aceitação, renúncia e credores` e `Dívidas e tributo`        |
| 3   | **Via, prazo e legitimados do inventário**      | `abertura-inventario`                                                | `prazo`        | `CC` · `CPC` · `Lei 6.858/80` | _tensiona (`superado-por`)_ `CC 1.796 → CPC 611` · _excepciona_ → `Alvará sem inventário` |
| 4   | **Aceitação, renúncia, indignidade e credores** | `aceitacao-credores` (ligada a `aceitacao-renuncia` e `indignidade`) | `legitimidade` | `CC` · `CPC`                  | _delimita quinhões para_ → `Colação, dívidas e tributo`                                   |
| 5   | **Colação, sonegados, dívidas e tributo**       | `sonegados-colacao`, `dividas`                                       | `procedimento` | `CC` · `CPC` · `CTN`          | _condiciona (`complementa`)_ → `Partilha, registro e anulação`                            |
| 6   | **Partilha, registro e anulação**               | `partilha`                                                           | `prazo`        | `CC` · `CPC` · `CTN` · `LRP`  | _formaliza transferência de domínio_ (fim do ciclo)                                       |

---

## 2. Inventário de diplomas e Matriz de Pertinência

### 2.1 Entram no microecossistema

| Diploma (`idDiploma`) | Nível              | Artigos selecionados                                         | Papel / Relação tipada                                                                                                                                                                                                                        | Critério de pertinência                                                    | Conferência                           |
| --------------------- | ------------------ | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------- |
| `cf`                  | `lei-integral`     | `art. 5º, XXX` e `XXXI`                                      | `fundamenta`: garante o direito de herança e fixa a regra de sucessão de bens de estrangeiros situados no Brasil em favor de cônjuge/filhos brasileiros                                                                                       | Critério 3 (garantia constitucional) e Critério 4 (sucessão internacional) | `pendente`                            |
| `cf`                  | `lei-integral`     | `art. 155, I` e `§ 1º`                                       | `complementa`: atribui competência estadual para o ITCMD (bens imóveis no Estado da situação; móveis no domicílio do de cujus — redação pós-EC 132/2023)                                                                                      | Critério 1 (competência fiscal no inventário)                              | `pendente`                            |
| `lindb`               | `artigos-pontuais` | `art. 10` (`caput`, `§§ 1º e 2º`)                            | `fundamenta` / `complementa`: fixa a lei do domicílio do defunto para a sucessão, repete a proteção a cônjuge/filhos brasileiros e define a lei da capacidade para suceder                                                                    | Critério 1 (lei aplicável) e Critério 4 (conflito espacial)                | `pendente`                            |
| `cc`                  | `lei-integral`     | `arts. 1.784, 1.785, 1.796, 1.797, 1.804–1.818, 1.991–2.027` | Núcleo de direito material (`cc.1784` a `cc.1818` já cadastrados na v1; `1.797` e `1.991–2.027` permanecem pendentes de cadastro/conferência)                                                                                                 | Núcleo do instituto                                                        | Parcial (`v1` existente + `pendente`) |
| `cpc`                 | `lei-integral`     | `arts. 48, 610–658`                                          | `procedimento`: foro do inventário, via judicial/extrajudicial, prazo (`superado-por` sobre `CC 1.796`), legitimados, inventariante, colação, dívidas e partilha (`48, 610, 611, 615, 616, 642` já na v1)                                     | Critério 1 (foro, prazo, via e legitimidade)                               | Parcial (`v1` existente + `pendente`) |
| `lei-6858-1980`       | `artigos-pontuais` | `arts. 1º` e `2º`                                            | `excecao`: dispensa inventário e arrolamento para valores residuais (FGTS, PIS/PASEP, saldos bancários de pequeno valor e restituições tributárias), levantáveis via dependentes habilitados na Previdência ou alvará judicial                | Critério 1 e 2 (via simplificada que excepciona o inventário)              | `pendente`                            |
| `ctn`                 | `lei-integral`     | `art. 131, II e III`; `art. 192`                             | `complementa`: responsabilidade tributária pessoal do sucessor/cônjuge e do espólio (`art. 131`) e vedação de sentença de julgamento de partilha ou adjudicação sem prova de quitação dos tributos relativos aos bens do espólio (`art. 192`) | Critério 2 (condição de eficácia da partilha)                              | `pendente`                            |
| `lei-6015-1973`       | `artigos-pontuais` | `art. 167, I, itens 24 e 25`; `art. 221`                     | `complementa`: exige registro imobiliário dos julgados e atos entre vivos/causa mortis (formal de partilha, carta de adjudicação, escritura pública de inventário) para transmissão registral do domínio                                      | Critério 2 (condição de eficácia registral pós-partilha)                   | `pendente`                            |

### 2.2 Excluídos propositalmente (controle de escopo)

- **`CC, arts. 1.829–1.990` (ordem de vocação hereditária completa e testamentos detalhados):** pertencem a unidades/microecossistemas próprios (_Vocação Hereditária e Cônjuge/Companheiro_; _Testamentos e Legados_), para não transformar o mapa do ciclo do inventário em um código inteiro.
- **`CPC, arts. 659–673` (arrolamento sumário/comum e sobrepartilha detalhada):** entram apenas como ressalva/etapa futura após fechar as 8 etapas nucleares.
- **Vocação hereditária e legítima para laboratórios (`CC, arts. 1.789, 1.829, 1.830, 1.832, 1.836–1.839, 1.844–1.847, 1.967 e 2.002`):** a [ficha 1b](piloto-1b-sucessoes-vocacao-legitima.md) trata deles. O escopo desta ficha não muda.
- **`Decreto nº 85.845/1981` (regulamento da Lei 6.858/80):** ato infralegal; se citado, entra exclusivamente como `nota` (Seção 2 do padrão).
- **Legislação estadual de ITCMD:** varia por ente federativo; o mapa fixa apenas a moldura constitucional (`CF, art. 155, I e § 1º`) e a regra nacional do `CTN`.

---

## 3. Fronteiras de Contraste

Além do contraste já existente na v1 (`civil.sucessoes.mapa.contraste-renuncia-indignidade` — **Renúncia × Indignidade**), a expansão define **3 novos contrastes de alta incidência**:

1. **Credor do herdeiro × Credor do espólio (`civil.sucessoes.mapa.contraste-credores`)**
   - _Cenário:_ falecido deixa dívida própria e herdeiro endividado que renuncia à herança.
   - _Variável:_ natureza do crédito (dívida pessoal do herdeiro renunciante vs. dívida do próprio falecido/espólio).
   - _Confronto:_ `CC, art. 1.813` + `CPC, art. 616, VI` (credor do herdeiro aceita em nome do renunciante em 30 dias após ciência, só até o limite do crédito) **×** `CPC, art. 642` + `CC, art. 1.997` (credor do espólio habilita crédito no inventário antes da partilha para reserva/pagamento pelas forças da herança).
2. **Via judicial × Via extrajudicial no inventário (`civil.sucessoes.mapa.contraste-via-inventario`)**
   - _Cenário:_ família pretende lavrar escritura pública de inventário em cartório.
   - _Variável:_ presença de interessado incapaz ou testamento vs. todos capazes e concordes sem testamento.
   - _Confronto:_ `CPC, art. 610, caput` (via judicial obrigatória pela letra da lei) **×** `CPC, art. 610, §§ 1º e 2º` (escritura pública com assistência de advogado, dispensada homologação judicial).
   - _Ressalva obrigatória (fronteira normativa):_ `nota` distinguindo a letra do `CPC, art. 610` da abertura jurisprudencial do STJ e da Resolução CNJ nº 35/2007 (alterada pela Resolução CNJ nº 571/2024).
3. **Inventário/Arrolamento × Alvará da Lei 6.858/80 (`civil.sucessoes.mapa.contraste-inventario-alvara`)**
   - _Cenário:_ falecido não deixou imóveis nem bens relevantes, apenas saldo de FGTS e pequeno saldo em conta bancária.
   - _Variável:_ existência de outros bens a inventariar vs. apenas verbas residuais previstas em lei.
   - _Confronto:_ `CPC, art. 610` (exige inventário) **×** `Lei 6.858/80, arts. 1º e 2º` (dispensa inventário e libera aos dependentes habilitados na Previdência Social ou, na falta, aos sucessores via alvará judicial).

---

## 4. Casos integrados

1. **Caso Ana (v1 preservado · `civil.sucessoes.mapa.caso-ana`):** óbito no exterior + último domicílio no Brasil + testamento + prazo de 2 meses × 30 dias (`CC 1.785`, `CC 1.796`, `CPC 48`, `CPC 610`, `CPC 611`). Na expansão, incorpora `LINDB, art. 10` para a lei material aplicável ao domicílio do de cujus.
2. **Caso Roberto (novo · 4 diplomas / 3 camadas · `civil.sucessoes.mapa.caso-roberto`):** cidadão estrangeiro domiciliado no exterior falece deixando imóvel em São Paulo, conta com saldo de FGTS de contrato anterior no Brasil, filhos brasileiros e débito de IPTU vencido sobre o imóvel.
   - _Quesito 1 (Lei aplicável e garantia):_ qual lei rege a sucessão do imóvel situado no Brasil se a lei estrangeira for menos favorável aos filhos brasileiros? (`CF, art. 5º, XXXI` + `LINDB, art. 10, § 1º`).
   - _Quesito 2 (Verba trabalhista residual):_ é obrigatório abrir inventário apenas para levantar o saldo de FGTS? (`Lei 6.858/80, art. 1º` × `CPC, art. 610`).
   - _Quesito 3 (Fechamento fiscal e registral):_ o juiz pode proferir sentença de partilha sem quitação do IPTU do imóvel e quando se transfere a propriedade registral? (`CTN, art. 192` + `LRP, art. 167, I, 24`).

---

## 5. Notas fora da letra da lei (fronteira normativa)

- `[interpretacao]` **Prazo de 30 dias (`CC 1.796`) × 2 meses (`CPC 611`):** prevalência do prazo do CPC de 2015 como lei posterior regulando integralmente a matéria processual. **Fonte a conferir:** doutrina consolidada e jurisprudência do STJ.
- `[jurisprudencia]` **Inventário extrajudicial com testamento ou interessado incapaz:** distinção entre a letra do `CPC, art. 610` e a flexibilização administrativa/jurisprudencial. **Fonte a conferir:** REsp 1.808.767/RJ (STJ) e Resolução CNJ nº 35/2007 com redação da Resolução CNJ nº 571/2024.
- `[jurisprudencia]` **Quitação do ITCMD no arrolamento sumário (Tema 1.074/STJ):** embora o `CTN, art. 192` exija prova de quitação tributária para julgamento da partilha no inventário tradicional, o STJ fixou distinção específica no arrolamento sumário (`CPC, art. 659, § 2º`). **Fonte a conferir:** REsp 1.896.526/DF (Tema 1.074/STJ).

---

## 6. Mapa de risco legislativo e achados para o contrato (`E04`)

- **Riscos de alteração legislativa:**
  - **Reforma do Código Civil (PL 4/2025 em tramitação no Senado):** pode alterar dispositivos do Livro V (sucessão do cônjuge, inventário, renúncia e indignidade). Monitorar via radar de `E10`.
  - **Regulamentação da Reforma Tributária (EC 132/2023):** alterou o `CF, art. 155, § 1º` quanto ao Estado competente para o ITCMD de bens móveis/títulos (domicílio do de cujus) e aguarda lei complementar para bens no exterior.
- **Achados validados para o contrato `E04`:**
  - `LINDB` e `Lei 6.858/80` não possuem títulos/capítulos → confirma necessidade de `localizacao: []` em `src/dados/contrato.js`.
  - A relação `superado-por` (`CC 1.796 → CPC 611`) precisa de campo tipado opcional no mapa para renderizar o marcador sóbrio de tensão na margem da `Lei`.
  - O mapa precisa suportar **4 camadas configuráveis** sem quebrar a leitura automática das chaves legadas `cc` e `cpc`.
