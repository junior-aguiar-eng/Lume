# Ficha de Curadoria · Piloto 2 (Stress-test 1) — Contratos, Vícios e Tutela do Consumidor

- **ID previsto do mapa:** `civil.contratos-consumidor.mapa`
- **Finalidade do stress-test (`E03`):** validar o modelo de microecossistema quando **dois diplomas materiais concorrem diretamente sobre o mesmo fato** (`CC` paritário × `CDC` protetivo), articulados a um código processual (`CPC`) e a uma lei especial procedimental (`Lei 9.099/95`), sem ainda criar JSONs no acervo.
- **Situação editorial:** `rascunho-curatorial` (pré-código; todos os dispositivos **pendentes de conferência humana com a fonte oficial**).
- **Camadas do microecossistema (4 camadas):**
  1. `Direito Civil (Paritário)` (`CC`)
  2. `Tutela do Consumidor` (`CDC`, `CF`)
  3. `Procedimento e Prova` (`CPC`)
  4. `Via Especial` (`Lei 9.099/95`)
- **Objetivo didático:** diagnosticar se a relação é civil paritária ou de consumo e, a partir dessa qualificação, aplicar corretamente a teoria da revisão contratual, o regime de vícios/defeitos, os prazos de reclamação, o ônus da prova e o foro/rito cabível.

---

## 1. Jornada em etapas e nós conceituais (Cérebro do Instituto)

| #   | Nó conceitual (Cérebro)                                 | Função                  | Camadas mobilizadas            | Aresta didática (verbo → destino)                                                         |
| --- | ------------------------------------------------------- | ----------------------- | ------------------------------ | ----------------------------------------------------------------------------------------- |
| 1   | **Qualificação da relação (Civil × Consumo)**           | `legitimidade`          | `CF` · `CC` · `CDC`            | _define o regime de_ → `Formação e revisão do contrato` e `Vício × Fato (defeito)`        |
| 2   | **Formação, boa-fé e revisão contratual**               | `regra`                 | `CC` · `CDC`                   | _confronta (`excecao`)_ `CC 478` × `CDC 6º, V` · _desdobra em_ → `Vício × Fato (defeito)` |
| 3   | **Vício redibitório × Vício e fato do produto/serviço** | `excecao`               | `CC` · `CDC`                   | _abre contagem em_ → `Prazos decadenciais e prescricionais`                               |
| 4   | **Prazos: decadência e prescrição**                     | `prazo`                 | `CC` · `CDC`                   | _condiciona pretensão em_ → `Foro, rito e ônus da prova`                                  |
| 5   | **Foro, rito (CPC × JEC) e ônus da prova**              | `foro` / `procedimento` | `CDC` · `CPC` · `Lei 9.099/95` | _fecha o ciclo processual da tutela contratual_                                           |

---

## 2. Inventário de diplomas e Matriz de Pertinência

### 2.1 Entram no microecossistema

| Diploma (`idDiploma`) | Nível              | Artigos selecionados                             | Papel / Relação tipada                                                                                                                                                                                         | Critério de pertinência                                               | Conferência |
| --------------------- | ------------------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------- |
| `cf`                  | `lei-integral`     | `art. 5º, XXXII`; `art. 170, V`                  | `fundamenta`: erige a defesa do consumidor a direito fundamental e princípio da ordem econômica                                                                                                                | Critério 3 (garantia constitucional)                                  | `pendente`  |
| `cc`                  | `lei-integral`     | `arts. 421, 421-A, 422, 423, 424`                | `fundamenta`: função social, presunção de paridade/simetria (Lei da Liberdade Econômica), boa-fé objetiva e contratos de adesão civis                                                                          | Critério 4 (concorrência com `CDC`)                                   | `pendente`  |
| `cc`                  | `lei-integral`     | `arts. 441–446`                                  | `regra`: vícios redibitórios no regime civil (rejeição da coisa ou abatimento do preço; prazos decadenciais de 30 dias para móveis e 1 ano para imóveis)                                                       | Critério 1 (prazo) e Critério 4 (confronto com `CDC`)                 | `pendente`  |
| `cc`                  | `lei-integral`     | `arts. 478–480`                                  | `regra`: resolução/revisão por onerosidade excessiva exigindo acontecimento extraordinário e imprevisível                                                                                                      | Critério 4 (teoria da imprevisão × base objetiva do `CDC`)            | `pendente`  |
| `cc`                  | `lei-integral`     | `art. 206, § 3º, V`                              | `prazo`: prazo prescricional trienal para pretensão de reparação civil no regime comum                                                                                                                         | Critério 1 (prazo) e Critério 4 (× `CDC, art. 27`)                    | `pendente`  |
| `cdc`                 | `lei-integral`     | `arts. 2º, 3º, 6º (V e VIII)`                    | `excecao`: define consumidor/fornecedor, admite revisão contratual por fato superveniente sem exigir imprevisibilidade (`art. 6º, V`) e prevê inversão do ônus da prova (`art. 6º, VIII`)                      | Critério 2 e 4 (afasta requisitos mais rígidos do `CC`)               | `pendente`  |
| `cdc`                 | `lei-integral`     | `arts. 12, 14, 18, 20, 26, 27`                   | `excecao`: distingue fato/defeito do produto ou serviço (acidente de consumo, prescrição em 5 anos, `art. 27`) de vício de adequação (saneamento em 30 dias + decadência de 30/90 dias, `arts. 18 e 26`)       | Critério 1, 2 e 4 (regime próprio de responsabilidade e prazos)       | `pendente`  |
| `cdc`                 | `lei-integral`     | `arts. 51` e `101, I`                            | `excecao` / `procedimento`: nulidade de pleno direito de cláusulas abusivas e foro privilegiado do domicílio do consumidor (`art. 101, I`)                                                                     | Critério 1 (foro) e Critério 2 (nulidade material)                    | `pendente`  |
| `cpc`                 | `lei-integral`     | `arts. 53, III, "d"`, `63`, `373` (`§§ 1º e 2º`) | `procedimento`: foro do lugar de cumprimento da obrigação, cláusula de eleição de foro (com limite de abusividade) e distribuição dinâmica do ônus da prova (`art. 373, § 1º`)                                 | Critério 1 (foro) e Critério 4 (ônus dinâmico `CPC` × inversão `CDC`) | `pendente`  |
| `lei-9099-1995`       | `artigos-pontuais` | `arts. 3º, I`, `4º`, `9º` e `51, II`             | `procedimento` / `excecao`: competência por valor (até 40 salários mínimos), facultatividade de advogado até 20 salários mínimos e extinção por complexidade probatória (ex.: necessidade de perícia complexa) | Critério 1 e 2 (escolha de via e limite probatório)                   | `pendente`  |

### 2.2 Excluídos propositalmente (controle de escopo)

- **`CDC, arts. 61–80` (infrações penais de consumo) e `arts. 81–100` (ações coletivas):** pertencem a microecossistemas próprios (_Tutela Coletiva_; _Direito Penal Econômico_).
- **`CC, arts. 481–853` (contratos em espécie — compra e venda, locação, empreitada, mandato):** ficam para módulos específicos de contratos em espécie, mantendo o piloto focado na teoria geral de revisão, vícios e tutela processual.

---

## 3. Fronteiras de Contraste

1. **Revisão contratual: `CC, art. 478` × `CDC, art. 6º, V`**
   - _Cenário:_ forte alta cambial torna prestações de contrato de longo prazo excessivamente onerosas para o devedor.
   - _Variável:_ contrato empresarial paritário (exige acontecimento **extraordinário e imprevisível** + extrema vantagem para a outra parte — `CC, art. 478`, com revisão excepcional do `CC, art. 421-A`) vs. contrato de consumo (basta **fato superveniente** que torne as prestações excessivamente onerosas, dispensada a imprevisibilidade — `CDC, art. 6º, V`).
2. **Vício redibitório (`CC`) × Vício de adequação (`CDC`) × Fato do produto (`CDC`)**
   - _Cenário:_ comprador adquire equipamento eletrônico que deixa de funcionar ou provoca descarga elétrica com lesão física.
   - _Variável:_ relação civil vs. consumo + dano restrito ao próprio bem (vício) vs. dano à segurança/integridade do adquirente (fato/acidente de consumo).
   - _Confronto:_ `CC, arts. 441 e 445` (30 dias móvel / 1 ano imóvel) **×** `CDC, arts. 18 e 26` (30 dias não durável / 90 dias durável, decadência; prazo de 30 dias para o fornecedor sanar) **×** `CDC, arts. 12 e 27` (prescrição de 5 anos).
3. **Ônus da prova: regra estática/dinâmica (`CPC, art. 373`) × inversão consumerista (`CDC, art. 6º, VIII`)**
   - _Cenário:_ parte alega defeito técnico de difícil comprovação unilateral.
   - _Variável:_ relação paritária (`CPC, art. 373, § 1º` exige decisão fundamentada diante de peculiaridades da causa/excessiva dificuldade) vs. relação de consumo (`CDC, art. 6º, VIII` exige verossimilhança da alegação **ou** hipossuficiência — requisitos alternativos).

---

## 4. Casos integrados

- **Caso Marina (4 diplomas / 4 camadas):** Marina compra um eletrodoméstico durável de R$ 8.000 por contrato de adesão com cláusula de eleição de foro em outro Estado. Após 50 dias, o aparelho apresenta defeito interno sem causar acidente físico; o fornecedor recusa o reparo alegando decurso do prazo de 30 dias do `CC, art. 445` e incompetência do Juizado Especial do domicílio da compradora.
  - _Quesito 1 (Regime material e prazo):_ aplica-se o prazo de 30 dias do `CC, art. 445` ou o de 90 dias do `CDC, art. 26, II`? (`CC 445` × `CDC 18 e 26, II`).
  - _Quesito 2 (Foro e cláusula de eleição):_ prevalece a cláusula de eleição de foro ou o domicílio da consumidora? (`CPC 63` × `CDC 51 e 101, I`).
  - _Quesito 3 (Rito e prova):_ Marina pode propor no Juizado Especial sem advogado, e o que ocorre se for indispensável perícia técnica complexa? (`Lei 9.099/95, arts. 3º, 9º e 51, II` + `CDC, art. 6º, VIII`).

---

## 5. Notas fora da letra da lei (fronteira normativa)

- `[jurisprudencia]` **Teoria finalista mitigada/aprofundada:** o STJ admite excepcionalmente a aplicação do `CDC` à pessoa jurídica adquirente de insumo quando comprovada vulnerabilidade técnica, jurídica ou econômica. **Fonte a conferir:** precedentes da 2ª Seção do STJ (a catalogar na conferência humana).
- `[jurisprudencia]` **Momento processual da inversão do ônus da prova:** orientação do STJ de que a inversão (`CDC, art. 6º, VIII`) é regra de instrução, devendo ser decidida preferencialmente no saneamento para não surpreender o fornecedor. **Fonte a conferir:** EREsp 422.778/SP (STJ).

---

## 6. Mapa de risco legislativo e achados para o contrato (`E04`)

- **Riscos legislativos:**
  - `CPC, art. 63` foi recentemente alterado pela **Lei nº 14.879/2024** (exigência de pertinência com o domicílio ou local da obrigação na eleição de foro, salvo relação de consumo quando favorável ao consumidor) — ponto de atenção obrigatório na conferência oficial.
  - Reforma do Código Civil (PL 4/2025) discute contratos digitais e revisão contratual.
- **Achados críticos validados para o contrato `E04`:**
  1. **Duas camadas materiais no mesmo mapa (`CC` e `CDC`) funcionam perfeitamente** desde que `camadas` seja uma lista livre `{ id, rotulo, sigla? }` em vez de chaves fixas `cc`/`cpc`.
  2. **Um mesmo nó conceitual precisa apontar contrastes de fronteira** (`CC 478` vs. `CDC 6º, V`): confirma que `relacao: "excecao"` entre dispositivos de diplomas distintos e o contraste persistido no FSRS (`revisoesContrastes`) são o coração didático desse tipo de instituto.
  3. **Dispositivos de `Lei 9.099/95` entram como `artigos-pontuais`**, sem precisar importar toda a lei dos Juizados Especiais nem criar arquivo em `acervo/lei-integral/`.
