# Ficha de Curadoria · Piloto 3 (Stress-test 2) — Prisão, Liberdade e Medidas Cautelares

- **ID previsto do mapa:** `penal.prisao-cautelares.mapa`
- **Finalidade do stress-test (`E03`):** validar o modelo de microecossistema fora do Direito Civil, em um **eixo primariamente processual-constitucional** (`CF` + `CPP`) com interface material pontual (`CP`) e **três leis especiais satélites sem estrutura de capítulos** (`Lei 7.960/89`, `Lei 8.072/90` e `Lei 13.869/19`), sem ainda criar JSONs no acervo.
- **Situação editorial:** `rascunho-curatorial` (pré-código; todos os dispositivos **pendentes de conferência humana com a fonte oficial**).
- **Camadas do microecossistema (4 camadas):**
  1. `Garantias Constitucionais` (`CF`)
  2. `Procedimento Penal` (`CPP`)
  3. `Leis Especiais` (`Lei 7.960/89`, `Lei 8.072/90`)
  4. `Direito Material e Responsabilização` (`CP`, `Lei 13.869/19`)
- **Objetivo didático:** percorrer a cadeia que vai da captura em flagrante ou decreto cautelar à audiência de custódia, substituição por cautelares diversas, relaxamento/revogação e responsabilização por abuso, articulando garantias constitucionais, CPP e legislação especial.

---

## 1. Jornada em etapas e nós conceituais (Cérebro do Instituto)

| #   | Nó conceitual (Cérebro)                                        | Função              | Camadas mobilizadas                    | Aresta didática (verbo → destino)                                                               |
| --- | -------------------------------------------------------------- | ------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1   | **Cláusula de reserva de jurisdição e garantias**              | `regra`             | `CF` · `CPP`                           | _condiciona_ → `Prisão em flagrante e custódia` e `Prisão preventiva × temporária`              |
| 2   | **Prisão em flagrante e audiência de custódia**                | `momento` / `prazo` | `CF` · `CPP` · `Lei 13.869/19`         | _em 24h leva à decisão de_ → `Relaxamento, liberdade ou cautelares`                             |
| 3   | **Prisão preventiva × Medidas cautelares diversas**            | `excecao`           | `CPP` · `CP`                           | _ultima ratio frente a_ `CPP 319` · _exige revisão nonagesimal_ → `Controle, prazo e revogação` |
| 4   | **Prisão temporária e crimes hediondos**                       | `prazo`             | `Lei 7.960/89` · `Lei 8.072/90` · `CF` | _estende prazo (5 → 30 dias) sob_ → `Controle, prazo e revogação`                               |
| 5   | **Controle judicial, prisão domiciliar e abuso de autoridade** | `procedimento`      | `CF` · `CPP` · `Lei 13.869/19`         | _sanciona ilegalidade e assegura liberdade (HC / relaxamento / revogação)_                      |

---

## 2. Inventário de diplomas e Matriz de Pertinência

### 2.1 Entram no microecossistema

| Diploma (`idDiploma`) | Nível              | Artigos selecionados                                 | Papel / Relação tipada                                                                                                                                                                                                                                                                                           | Critério de pertinência                                             | Conferência |
| --------------------- | ------------------ | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ----------- |
| `cf`                  | `lei-integral`     | `art. 5º, LXI, LXII, LXIII, LXIV, LXV, LXVI, LXVIII` | `fundamenta`: reserva de jurisdição (salvo flagrante), comunicação imediata ao juiz/família, direito ao silêncio, relaxamento imediato da prisão ilegal, liberdade provisória e habeas corpus                                                                                                                    | Critério 3 (espinha dorsal constitucional)                          | `pendente`  |
| `cpp`                 | `lei-integral`     | `arts. 282, 283`                                     | `regra`: princípios da necessidade e adequação, proibição de decretação de ofício na fase de investigação e exigência de fundamentação concreta                                                                                                                                                                  | Critério 1 e 2 (critérios gerais das cautelares)                    | `pendente`  |
| `cpp`                 | `lei-integral`     | `arts. 301, 302, 306, 310`                           | `procedimento` / `prazo`: hipóteses de flagrante, comunicação imediata, prazo de 24h para audiência de custódia e alternativas do juiz (relaxar, converter em preventiva ou conceder liberdade provisória)                                                                                                       | Critério 1 (prazo de 24h e vias decisórias)                         | `pendente`  |
| `cpp`                 | `lei-integral`     | `arts. 311–316, 318, 318-A, 319, 321, 322`           | `procedimento` / `excecao`: legitimados para requerer preventiva (vedação de ofício), requisitos do `art. 312`, cabimento do `art. 313`, fundamentação (`315`), revisão a cada 90 dias (`316, parágrafo único`), domiciliar (`318/318-A`), cautelares diversas (`319`) e fiança pelo delegado até 4 anos (`322`) | Critério 1, 2 e 4 (eixo da prisão preventiva vs. cautelares)        | `pendente`  |
| `cp`                  | `lei-integral`     | `art. 42`                                            | `complementa`: detração penal — computa na pena privativa de liberdade e na medida de segurança o tempo de prisão provisória                                                                                                                                                                                     | Critério 2 (efeito material direto da prisão cautelar)              | `pendente`  |
| `lei-7960-1989`       | `artigos-pontuais` | `arts. 1º, 2º`                                       | `excecao` / `prazo`: cabimento da prisão temporária exclusiva no inquérito policial, rol taxativo de crimes e prazo de 5 dias prorrogável por igual período                                                                                                                                                      | Critério 1, 2 e 4 (confronto com prisão preventiva)                 | `pendente`  |
| `lei-8072-1990`       | `artigos-pontuais` | `art. 2º, II` e `§ 4º`                               | `excecao` / `prazo`: inafiançabilidade (sem vedar liberdade provisória sem fiança) e ampliação do prazo da prisão temporária para 30 dias, prorrogável por igual período                                                                                                                                         | Critério 1 e 2 (dobra de prazo e restrição à fiança)                | `pendente`  |
| `lei-13869-2019`      | `artigos-pontuais` | `arts. 9º, 12, 13, 15`                               | `complementa`: tipifica como abuso de autoridade decretar prisão em manifesta desconformidade legal, deixar de comunicar prisão em flagrante, deixar de relaxar prisão manifestamente ilegal ou constranger preso                                                                                                | Critério 2 e 3 (sanção penal por violação das regras do `CPP`/`CF`) | `pendente`  |

### 2.2 Excluídos propositalmente (controle de escopo)

- **`CPP, arts. 323–350` (cálculo detalhado, quebramento e destinação de fiança):** ficam para aprofundamento futuro, preservando neste piloto apenas os limites de competência (`art. 322`) e a vedação legal em hediondos (`Lei 8.072/90, art. 2º, II`).
- **`LEP (Lei 7.210/1984)`:** regula execução penal definitiva/progressão de regime (outro microecossistema).
- **`Lei 11.340/2006` (Maria da Penha — medidas protetivas):** tem microecossistema próprio de violência doméstica, citado apenas pontualmente quando cruzar com `CPP, art. 313, III`.

---

## 3. Fronteiras de Contraste

1. **Prisão preventiva (`CPP, arts. 311–316`) × Prisão temporária (`Lei 7.960/89` + `Lei 8.072/90`)**
   - _Cenário:_ delegado representa pela prisão de investigado durante o inquérito policial.
   - _Variável:_ fase processual (inquérito vs. ação penal), rol taxativo de crimes e prazo fixo vs. indeterminado com revisão nonagesimal.
   - _Confronto:_ Temporária só cabe no inquérito, exige crime do rol taxativo da `Lei 7.960/89` (ou hediondo/equiparado) e tem prazo certo (5+5 dias; 30+30 dias em hediondos) **×** Preventiva cabe no inquérito ou na ação penal, não tem prazo final fixo (mas exige revisão fundamentada a cada 90 dias — `CPP, art. 316, parágrafo único`) e depende dos requisitos dos `arts. 312 e 313`.
2. **Relaxamento da prisão × Revogação da preventiva × Liberdade provisória**
   - _Cenário:_ defesa pleiteia soltura de pessoa recolhida ao cárcere.
   - _Variável:_ a prisão é **ilegal** (vício formal/material) vs. era **legal**, mas desapareceram os motivos da preventiva vs. flagrante **legal** sem requisitos da preventiva.
   - _Confronto:_ `CF, art. 5º, LXV` + `CPP, art. 310, I` (relaxamento — prisão ilegal) **×** `CPP, art. 316, caput` (revogação — cessação da necessidade cautelar) **×** `CF, art. 5º, LXVI` + `CPP, arts. 310, III e 321` (liberdade provisória, com ou sem fiança/cautelares do `art. 319`).
3. **Prisão preventiva × Medidas cautelares diversas (`CPP, art. 319`)**
   - _Cenário:_ investigado por crime com pena máxima superior a 4 anos ameaça testemunha, mas possui residência fixa e não descumpriu medida anterior.
   - _Variável:_ suficiência de medida alternativa (`CPP, art. 282, § 6º` — subsidiariedade da prisão) vs. descumprimento de cautelar imposta (`CPP, art. 282, § 4º` e `art. 312, § 1º`).

---

## 4. Casos integrados

- **Caso Eduardo (5 diplomas / 4 camadas):** Eduardo é preso em flagrante por tráfico ilícito de entorpecentes (equiparado a hediondo). A autoridade policial deixa de comunicar a prisão ao juiz por 48 horas e, ao ser apresentado na audiência de custódia, o juiz, sem requerimento do Ministério Público nem representação da autoridade policial, converte de ofício o flagrante em prisão preventiva e fixa prazo de 30 dias invocando a Lei dos Crimes Hediondos.
  - _Quesito 1 (Ilegalidade e consequência):_ qual medida cabe diante do atraso injustificado na comunicação/custódia e há tipificação específica na lei especial? (`CF, art. 5º, LXII e LXV` + `CPP, arts. 306 e 310` + `Lei 13.869/19, art. 12`).
  - _Quesito 2 (Conversão de ofício):_ o juiz podia converter o flagrante em preventiva sem requerimento do MP ou representação policial? (`CPP, arts. 282, § 2º`, `310, II` e `311`).
  - _Quesito 3 (Confusão de prazos e fiança):_ o prazo de 30 dias da `Lei 8.072/90, art. 2º, § 4º` aplica-se à prisão preventiva ou à temporária, e a inafiançabilidade impede liberdade provisória sem fiança? (`Lei 8.072/90, art. 2º, II e § 4º` + `Lei 7.960/89, art. 2º` + `CPP, art. 316, parágrafo único`).

---

## 5. Notas fora da letra da lei (fronteira normativa)

- `[jurisprudencia]` **Requisitos cumulativos da prisão temporária (ADIs 3.360 e 4.109 / STF):** o STF deu interpretação conforme à `Lei 7.960/89, art. 1º` para exigir contemporaneidade, imprescindibilidade às investigações, fundadas razões de autoria e inadequação das cautelares do `CPP, art. 319` (não basta a combinação mecânica dos incisos I e III). **Fonte a conferir:** acórdãos das ADIs 3.360 e 4.109 (STF).
- `[jurisprudencia]` **Revisão nonagesimal da preventiva (`CPP, art. 316, parágrafo único`):** entendimento do STF/STJ de que a extrapolação do prazo de 90 dias não gera soltura automática, impondo imediata reavaliação pelo juízo. **Fonte a conferir:** SL 1.395 / HC 191.836 (STF) e jurisprudência da 3ª Seção do STJ.
- `[jurisprudencia]` **Audiência de custódia e prazo de 24h (`CPP, art. 310, § 4º`):** análise do STF sobre a expressão _"ensejará o relaxamento da prisão"_ na ADI 6.298/6.299/6.300/6.305 (Juiz das Garantias). **Fonte a conferir:** acórdão conjunto das ADIs 6.298–6.305 (STF).

---

## 6. Mapa de risco legislativo e achados para o contrato (`E04`)

- **Riscos legislativos e jurisprudenciais:**
  - Alta incidência de controle concentrado no STF sobre dispositivos inseridos pelo Pacote Anticrime (`Lei 13.964/2019` — `CPP, arts. 282, 310, 311, 315, 316`). O radar de ADIs previsto em `E10` é essencial neste ramo.
- **Achados críticos validados para o contrato `E04`:**
  1. **Ausência de `CC` e `CPC` no mapa:** comprova que `src/dados/contrato.js` e `src/dominio/mapa-instituto.js` precisam abandonar qualquer pressuposto de que todo mapa tenha `cc` e `cpc`; o formato v2 baseado em `camadas` deve ser de primeira classe, com leitura retrocompatível de `cc`/`cpc` apenas como atalho da v1.
  2. **Três leis especiais sem capítulos (`Lei 7.960/89`, `Lei 8.072/90` e parte da `Lei 13.869/19`):** confirma que `localizacao: []` precisa ser válido tanto no contrato quanto na UI (`tela-lei.js` e `lei.js`, sem tentar ler `caminho.at(-1).titulo` como obrigatório).
  3. **Tensão entre texto literal e interpretação conforme do STF:** reforça a importância de manter a redação oficial literal intacta e exibir a nota de jurisprudência com marcador visual discreto e fonte oficial conferida, nunca misturando tese do STF dentro do campo `texto` do dispositivo.
