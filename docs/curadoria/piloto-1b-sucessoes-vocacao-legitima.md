# Ficha de Curadoria · Piloto 1b — Direito Civil: Sucessões (vocação hereditária e legítima)

- **ID previsto dos laboratórios:** `civil.sucessoes.laboratorio.partilha` (modelo `partilha-conjugal`) e `civil.sucessoes.laboratorio.legitima` (modelo `legitima`, nome proposto)
- **Situação editorial:** `rascunho-curatorial` (**pendente de conferência humana** com a fonte oficial). Os laboratórios correspondentes estão em `acervo/laboratorios/` com `situacao: "amostra"` e só aparecem na demonstração. Nenhum dispositivo, regra ou julgado desta ficha é classificado como `conferido`.
- **Camadas:** 1. `Direito Material` (`CC`). Julgados e enunciados entram só como `notas`.
- **Relação com a ficha 1:** a [ficha 1](piloto-1-sucessoes.md) (§2.2) exclui `CC, arts. 1.829–1.990` do ciclo do inventário e não muda de escopo. Esta ficha cobre só o que os laboratórios usam (`D25`: ficha antes do código; `D35`).
- **Objetivo didático:** fazer o estudante variar os fatos (regime de bens, filhos, ascendentes, valores) e ver como o Código Civil distribui a herança, qual parte é indisponível e quando o testamento é reduzido.

---

## 1. Modelos de laboratório

| #   | Modelo              | Entradas                                                                                                                                                                                                                                                            | Saídas                                                                            | Dispositivos                          |
| --- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------- |
| 1   | `partilha-conjugal` | Regime (comunhão parcial, comunhão universal, separação convencional, sem cônjuge); bens comuns; bens particulares; filhos comuns; filhos só do falecido; pais vivos (0 a 2). A comunhão universal mostra só bens comuns; a separação convencional, só particulares | Meação (separada da herança), quinhão de cada herdeiro, regras aplicadas e avisos | `CC 1.829, 1.830, 1.832, 1.836–1.839` |
| 2   | `legitima`          | Bens do falecido (sem a meação); dívidas e funeral; doações sujeitas a colação; valor deixado em testamento a terceiro                                                                                                                                              | Herança líquida, legítima, parte disponível e excesso a reduzir                   | `CC 1.789, 1.845–1.847, 1.967, 2.002` |

Valores digitados, em centavos inteiros. Sobra de divisão: regra determinística, com aviso. Nada é gravado.

---

## 2. Inventário de dispositivos e premissas

### 2.1 Entram

| Dispositivo                       | Papel no laboratório                                                                                                                                                           | Conferência |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| `CC, art. 1.789`                  | Havendo herdeiros necessários, o testador só dispõe da metade da herança                                                                                                       | `pendente`  |
| `CC, art. 1.829`                  | Ordem da vocação; inciso I define quando o cônjuge concorre com os descendentes; inciso II, com os ascendentes                                                                 | `pendente`  |
| `CC, art. 1.830`                  | Premissa: casamento sem separação de fato (a conferir a redação vigente e a exceção da culpa)                                                                                  | `pendente`  |
| `CC, art. 1.832`                  | Quinhão do cônjuge igual ao dos descendentes, com mínimo de um quarto da herança se for ascendente de todos os herdeiros com que concorrer                                     | `pendente`  |
| `CC, arts. 1.836 e 1.837`         | Ascendentes na falta de descendentes; com os dois pais, um terço ao cônjuge; com um só, metade                                                                                 | `pendente`  |
| `CC, art. 1.838`                  | Sem descendentes nem ascendentes, a herança é toda do cônjuge                                                                                                                  | `pendente`  |
| `CC, art. 1.839`                  | Sem cônjuge, colaterais até o 4º grau. **Fora do cálculo**: o laboratório avisa e não calcula                                                                                  | `pendente`  |
| `CC, arts. 1.844 a 1.847`         | 1.844 (Município, fora do cálculo); 1.845 (herdeiros necessários); 1.846 (metade indisponível); 1.847 (cálculo da legítima: abater dívidas e funeral e depois somar a colação) | `pendente`  |
| `CC, art. 1.967`                  | A disposição que exceder a parte disponível é reduzida                                                                                                                         | `pendente`  |
| `CC, art. 2.002, parágrafo único` | A colação integra a parte indisponível, sem aumentar a disponível                                                                                                              | `pendente`  |

### 2.2 Fora do primeiro laboratório (`naoCobre`)

- União estável e companheiro. O `CC, art. 1.790` foi declarado inconstitucional pelo STF (RE 878.694, Tema 809). **Decisão do responsável:** incluir ou não em laboratório posterior.
- Direito de representação, colaterais, Município e herança insolvente (dívidas maiores que os bens).
- Sugestão do redator, fora da lista de dispositivos da ordem de serviço, a decidir na conferência: citar a separação obrigatória (`CC, art. 1.641`), em que o cônjuge não concorre, e os arts. 1.834 e 1.835 (igualdade entre os filhos), que sustentam a divisão por cabeça.

---

## 3. Regras do motor (a conferir contra o texto de cada fonte)

| ID da regra                       | Texto                                                                                                                     | Fontes                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `parcial-particulares`            | Na comunhão parcial, o cônjuge concorre com os descendentes só nos bens particulares; sem bens particulares, não concorre | `cc.1829.v1`                                             |
| `universal-sem-concorrencia`      | Na comunhão universal, o cônjuge não concorre com os descendentes                                                         | `cc.1829.v1`                                             |
| `separacao-convencional-concorre` | Na separação convencional, o cônjuge concorre com os descendentes                                                         | `cc.1829.v1`                                             |
| `quinhao-igual`                   | O cônjuge recebe quinhão igual ao de cada descendente                                                                     | `cc.1832.v1`                                             |
| `reserva-quarta-parte`            | Mínimo de um quarto da herança, apenas se todos os descendentes forem filhos comuns                                       | `cc.1832.v1`                                             |
| `filiacao-hibrida`                | Com filhos comuns e filhos só do falecido, não há reserva de um quarto                                                    | `cc.1832.v1` (julgado a identificar)                     |
| `ascendentes-um-terco-meio`       | Com os dois pais, um terço ao cônjuge; com um só, metade. A concorrência recai sobre toda a herança                       | `cc.1829.v1`, `cc.1836.v1`, `cc.1837.v1`                 |
| `conjuge-herdeiro-unico`          | Sem descendentes nem ascendentes, toda a herança ao cônjuge                                                               | `cc.1838.v1`                                             |
| `metade-indisponivel`             | Havendo herdeiros necessários, metade da herança é indisponível                                                           | `cc.1789.v1`, `cc.1846.v1`                               |
| `legitima-abate-e-soma`           | Abatem-se dívidas e funeral e depois soma-se a colação                                                                    | `cc.1847.v1`                                             |
| `colacao-na-indisponivel`         | A colação integra a indisponível, sem aumentar a disponível                                                               | `cc.2002.v1`                                             |
| `reducao-excesso`                 | A disposição que excede a disponível é reduzida                                                                           | `cc.1967.v1`                                             |
| `ordem-da-vocacao`                | Descendentes, ascendentes, cônjuge e colaterais, nesta ordem; descendentes e ascendentes concorrem com o cônjuge          | `cc.1829.v1`                                             |
| `meacao-regime`                   | A meação pertence ao cônjuge pelo regime de bens e não integra a herança                                                  | sem dispositivo cadastrado (CC, arts. 1.658 e seguintes) |

A meação não é herança e aparece separada. Os dispositivos `cc.*.v1` desta ficha foram cadastrados em `acervo/dispositivos/` em 8/12/2026 a partir da lei integral importada e permanecem não conferidos. As regras `ordem-da-vocacao` e `meacao-regime` foram acrescentadas na `E18` para dar fundamento às linhas do descendente sem cônjuge e da meação; a segunda declara o fundamento que falta cadastrar em vez de inventar uma fonte.

Escolhas do motor, a conferir: (1) a quarta parte do art. 1.832 é calculada sobre os bens em que o cônjuge concorre (os particulares, na comunhão parcial), e o arredondamento é para cima, para que o quinhão nunca fique abaixo dela; (2) sem pais vivos e sem descendentes, o cônjuge herda tudo e os ascendentes além dos pais não são considerados; (3) a divisão de centavos dá um centavo por vez aos primeiros da lista (cônjuge, pais, filhos comuns, filhos só do falecido), e o laboratório avisa; (4) na legítima, o centavo ímpar da metade fica com a parte indisponível.

---

## 4. Casos de teste obrigatórios (valores em R$)

| #   | Entrada                                                              | Resultado                                                 |
| --- | -------------------------------------------------------------------- | --------------------------------------------------------- |
| P1  | Parcial; comuns 600.000; particulares 300.000; 2 filhos comuns       | Meação 300.000; cônjuge herda 100.000; cada filho 250.000 |
| P2  | Parcial; particulares 1.000.000; 4 filhos comuns                     | Cônjuge 250.000 (reserva); cada filho 187.500             |
| P3  | Parcial; particulares 1.000.000; 3 comuns e 1 só do falecido         | Cinco quinhões de 200.000                                 |
| P4  | Separação convencional; 900.000; 2 filhos                            | Três quinhões de 300.000                                  |
| P5  | Universal; comuns 1.000.000; 2 filhos                                | Meação 500.000; cada filho 250.000; cônjuge não herda     |
| P6  | Parcial; só comuns 800.000; 2 filhos                                 | Meação 400.000; cada filho 200.000; cônjuge não herda     |
| P7  | Parcial; comuns 600.000; particulares 300.000; 2 pais                | Meação 300.000; cônjuge, pai e mãe herdam 200.000 cada    |
| P8  | Igual a P7, com 1 pai                                                | Meação 300.000; cônjuge 300.000; pai ou mãe 300.000       |
| P9  | Igual a P7, sem pais nem filhos                                      | Meação 300.000; cônjuge herda 600.000                     |
| P10 | Sem cônjuge, descendentes ou ascendentes                             | Não calcula: avisa que colaterais não são cobertos        |
| L1  | Bens 1.000.000; dívidas 100.000; colação 200.000; testamento 600.000 | Legítima 650.000; disponível 450.000; excesso 150.000     |
| L2  | Bens 500.000; testamento 200.000                                     | Legítima 250.000; disponível 250.000; sem excesso         |
| L3  | Dívidas maiores que os bens                                          | Não calcula: avisa que herança insolvente não é coberta   |

Em L1, a herança líquida é 900.000 (`CC, art. 1.847`); a disponível é metade dela (450.000) e a colação se soma só à indisponível (`CC, art. 2.002, parágrafo único`), o que dá 450.000 + 200.000 = 650.000.

---

## 5. Notas fora da letra da lei (fronteira normativa)

Todas ficam como `notas` com `fonte`, marcadas como pendentes de conferência.

- `[jurisprudencia]` **Comunhão parcial: concorrência só nos bens particulares.** REsp 1.368.123/SP (STJ, 2ª Seção, j. 22/04/2015, Rel. p/ acórdão Min. Raul Araújo, DJe 08/06/2015). Localizado no índice do STJ em consulta de 8/12/2026, com a ementa lida; **conferir o inteiro teor**.
- `[jurisprudencia]` **Separação convencional: o cônjuge concorre.** REsp 1.382.170/SP (STJ, 2ª Seção, j. 22/04/2015, Rel. p/ acórdão Min. João Otávio de Noronha, DJe 26/05/2015). Na consulta de 8/12/2026 o acórdão em si não foi devolvido, mas é citado pelo REsp 1.830.753 (3ª Turma, 03/12/2019). **Conferir o inteiro teor.** A tese anterior em sentido contrário (REsp 992.749/MS, 3ª Turma, 2009) foi superada; a conferir também o REsp 1.472.945/RJ (3ª Turma, 2014).
- `[jurisprudencia]` **Filiação híbrida: sem reserva de um quarto.** A ordem de serviço aponta entendimento do STJ sem indicar o julgado, e a consulta de 8/12/2026 ao índice não o localizou. **Identificar o julgado** antes de publicar a regra `filiacao-hibrida`. Anotação do redator, de memória e sem verificação: o Enunciado 527 da V Jornada de Direito Civil (CJF) trata do tema.
- `[interpretacao]` **Colação e legítima (`CC, arts. 1.847 e 2.002, parágrafo único`).** O cálculo do laboratório (colação somada só à indisponível) segue a literalidade do parágrafo único do art. 2.002; **conferir** com doutrina e jurisprudência se há leitura diversa.

---

## 6. Mapa de risco legislativo

- **Reforma do Código Civil (PL 4/2025):** pode alterar a sucessão do cônjuge e a legítima. Ver o risco já registrado na [ficha 1](piloto-1-sucessoes.md) (§6) e monitorar pelo radar de `E10`.
- **Requisitos para a `E18`:** o motor devolve valores, IDs das regras aplicadas e avisos; os textos das regras e das notas vêm do acervo; nenhum teste de instituto no código (`D35`).
