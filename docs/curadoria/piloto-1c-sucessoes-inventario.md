# Ficha de Curadoria · Piloto 1c — Direito Civil: Sucessões (foro, via e prazo do inventário)

- **ID previsto dos laboratórios:** `civil.sucessoes.laboratorio.foro-via` (modelo `enquadramento`) e `civil.sucessoes.laboratorio.prazos` (modelo `linha-do-tempo`).
- **Situação editorial:** `rascunho-curatorial`, **pendente de conferência humana** com a fonte oficial. Os laboratórios ficam em `acervo/laboratorios/` com `situacao: "amostra"` e só aparecem na demonstração. Nenhum dispositivo, regra ou nota desta ficha é classificado como `conferido`.
- **Camadas:** 1. `Direito Material` (`CC`); 2. `Direito Processual` (`CPC`). A regulamentação do CNJ e os julgados entram só como `notas`.
- **Relação com as fichas 1 e 1b:** a [ficha 1](piloto-1-sucessoes.md) cobre o ciclo do inventário pela leitura, e a [ficha 1b](piloto-1b-sucessoes-vocacao-legitima.md) cobre o quanto cabe a cada herdeiro. Esta ficha cobre **onde**, **por qual via** e **até quando** se faz o inventário (`D25`, `D35`, `D39`).
- **Objetivo didático:** variar os fatos (domicílio do falecido, imóveis, testamento, incapaz, acordo, valor) e ver o foro competente e a via cabível. Na linha do tempo, ver os prazos que correm desde a abertura da sucessão.

---

## 1. Modelos de laboratório

Os dois modelos são **genéricos**. O motor lê as tabelas do próprio laboratório (`decisoes` ou `marcos`) e não conhece instituto. Qualquer instituto pode usá-los com outra tabela, como a prescrição.

| #   | Modelo           | Entradas                                                                                                                         | Saídas                                                                             | Dispositivos                                |
| --- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------- |
| 1   | `enquadramento`  | Domicílio do falecido; imóveis (quando o domicílio não é certo no Brasil); testamento; incapaz; acordo; espécie e valor dos bens | Foro competente e via cabível, cada um com a regra aplicada; avisos                | `CC 1.785`; `CPC 23, 48, 610, 659, 664–666` |
| 2   | `linha-do-tempo` | Data do óbito; data em que o inventário foi aberto (opcional)                                                                    | Abertura da sucessão, fim do prazo para abrir e fim do prazo para concluir; avisos | `CC 132, 1.784, 1.796`; `CPC 611`           |

Para a tabela de decisões, vale o primeiro caso cujas condições batem. A data é `AAAA-MM-DD`, sem hora. Nada é gravado.

---

## 2. Inventário de dispositivos e premissas

### 2.1 Entram

Todos os dispositivos novos (`CC 132`; `CPC 23, 659, 664, 665, 666`) foram cadastrados a partir da lei integral importada. Os demais já estavam no acervo.

| Dispositivo                  | Papel no laboratório                                                                                                                   | Conferência |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `CC, art. 132, caput e § 3º` | Contagem: exclui o dia do começo; prazo em meses expira no dia de igual número, ou no imediato se faltar correspondência               | `pendente`  |
| `CC, art. 1.784`             | A herança se transmite desde logo com a abertura da sucessão                                                                           | `pendente`  |
| `CC, art. 1.785`             | A sucessão abre-se no lugar do último domicílio do falecido                                                                            | `pendente`  |
| `CC, art. 1.796`             | Prazo de 30 dias para instaurar o inventário. **Nota:** o `CPC, art. 611`, posterior, regula o prazo                                   | `pendente`  |
| `CPC, art. 23, II`           | Competência exclusiva da autoridade brasileira para o inventário de bens situados no Brasil, ainda que o falecido tenha domicílio fora | `pendente`  |
| `CPC, art. 48`               | Foro do domicílio do autor da herança no Brasil; sem domicílio certo: situação dos imóveis, qualquer deles, ou local de qualquer bem   | `pendente`  |
| `CPC, art. 610`              | Testamento ou interessado incapaz: inventário judicial; todos capazes e concordes: escritura pública, com advogado ou defensor         | `pendente`  |
| `CPC, art. 611`              | Instaurar em 2 meses da abertura da sucessão e concluir nos 12 meses subsequentes, prorrogáveis pelo juiz                              | `pendente`  |
| `CPC, art. 659`              | Arrolamento sumário: partilha amigável entre partes capazes, homologada de plano                                                       | `pendente`  |
| `CPC, art. 664`              | Arrolamento comum: bens do espólio de valor igual ou inferior a 1.000 salários mínimos                                                 | `pendente`  |
| `CPC, art. 665`              | Arrolamento comum também com interessado incapaz, se concordarem todas as partes e o Ministério Público                                | `pendente`  |
| `CPC, art. 666`              | Os valores da Lei 6.858/1980 independem de inventário ou arrolamento                                                                   | `pendente`  |

**Lei 6.858/1980** (pagamento aos dependentes, sem inventário, de FGTS, PIS-PASEP e saldos de pequeno valor): ainda não cadastrada. A regra declara o `fundamentoPendente`.

### 2.2 Fora do laboratório (`naoCobre`)

1. Feriados e dias sem expediente no vencimento (`CC, art. 132, § 1º`) e prazos em dias úteis.
2. A prorrogação dos prazos pelo juiz (`CPC, art. 611`, parte final).
3. A multa estadual pelo atraso no inventário: depende da lei de cada Estado.
4. A sobrepartilha, o inventário negativo e a cumulação de inventários (`CPC, arts. 669 a 673`).
5. Na via extrajudicial, as exigências da regulamentação do CNJ além do Código (por exemplo, a quitação de tributos).
6. Os requisitos materiais da Lei 6.858/1980, como dependentes habilitados e limite de valor.

---

## 3. Regras do motor (a conferir contra o texto de cada fonte)

### 3.1 Foro (primeiro caso que bate)

| Caso                                                      | Resultado                                     | Regra                 |
| --------------------------------------------------------- | --------------------------------------------- | --------------------- |
| Domicílio certo no Brasil                                 | Foro do último domicílio do falecido          | `foro-domicilio`      |
| Sem domicílio certo ou no exterior, imóveis em um só foro | Foro da situação dos imóveis                  | `foro-imoveis`        |
| Imóveis em foros diferentes                               | Qualquer dos foros dos imóveis                | `foro-imoveis-varios` |
| Sem imóveis                                               | Foro do local de qualquer dos bens do espólio | `foro-qualquer-bem`   |

Com domicílio no exterior, soma-se a regra `jurisdicao-exclusiva` (`CPC, art. 23, II`) e o aviso de que só os bens situados no Brasil entram.

### 3.2 Via (primeiro caso que bate)

| Caso                                                          | Resultado                                                          | Regras                                 |
| ------------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------- |
| Só valores da Lei 6.858/1980, sem outros bens                 | Levantamento por alvará, sem inventário                            | `alvara-sem-inventario`                |
| Há testamento                                                 | Inventário judicial                                                | `judicial-obrigatorio` (com nota)      |
| Há incapaz, todos de acordo, valor até 1.000 salários mínimos | Arrolamento comum, com a concordância do Ministério Público        | `arrolamento-comum-incapaz`            |
| Há incapaz                                                    | Inventário judicial                                                | `judicial-obrigatorio` (com nota)      |
| Todos capazes e de acordo                                     | Escritura pública, com advogado; ou, no juízo, arrolamento sumário | `extrajudicial`, `arrolamento-sumario` |
| Sem acordo, valor até 1.000 salários mínimos                  | Arrolamento comum                                                  | `arrolamento-comum`                    |
| Sem acordo, valor acima                                       | Inventário judicial pelo rito comum                                | `inventario-comum`                     |

A escritura é uma faculdade (“poderá”, `CPC, art. 610, § 1º`). O laboratório mostra as duas saídas.

### 3.3 Prazos

| Marco                      | Cálculo                                                                           | Regras                          |
| -------------------------- | --------------------------------------------------------------------------------- | ------------------------------- |
| Abertura da sucessão       | A data do óbito                                                                   | `abertura`                      |
| Fim do prazo para abrir    | Óbito + 2 meses (`CC, art. 132, § 3º`)                                            | `prazo-abrir`, `contagem-meses` |
| Inventário aberto em       | A data informada; aviso se for depois do prazo                                    | —                               |
| Fim do prazo para concluir | Abertura do inventário + 12 meses; sem a data, fim do prazo para abrir + 12 meses | `prazo-concluir` (com nota)     |

Data de abertura do inventário anterior ao óbito: o laboratório não calcula.

---

## 4. Casos de teste obrigatórios

| #   | Hipótese                                                                    | Esperado                                                         |
| --- | --------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| I1  | Domicílio no Brasil; sem testamento; todos capazes e de acordo; outros bens | Foro do domicílio; escritura pública ou arrolamento sumário      |
| I2  | Domicílio no Brasil; com testamento                                         | Inventário judicial, com a nota sobre a regulamentação do CNJ    |
| I3  | Incapaz; todos de acordo; até 1.000 salários mínimos                        | Arrolamento comum com o Ministério Público                       |
| I4  | Incapaz; sem acordo                                                         | Inventário judicial                                              |
| I5  | Sem acordo; acima de 1.000 salários mínimos                                 | Inventário judicial pelo rito comum                              |
| I6  | Sem acordo; até 1.000 salários mínimos                                      | Arrolamento comum                                                |
| I7  | Só valores da Lei 6.858/1980                                                | Alvará, sem inventário (prevalece sobre testamento e incapaz)    |
| I8  | Domicílio no exterior; imóveis em dois foros                                | Qualquer dos foros dos imóveis; jurisdição exclusiva e aviso     |
| I9  | Sem domicílio certo; sem imóveis                                            | Foro de qualquer dos bens                                        |
| T1  | Óbito 15/03/2026; inventário não aberto                                     | Abrir até 15/05/2026; concluir até 15/05/2027                    |
| T2  | Óbito 31/12/2025                                                            | Abrir até 01/03/2026 (falta o dia 31 em fevereiro: dia imediato) |
| T3  | Óbito 15/03/2026; aberto em 10/04/2026                                      | Dentro do prazo; concluir até 10/04/2027                         |
| T4  | Óbito 15/03/2026; aberto em 20/06/2026                                      | Aviso de atraso; concluir até 20/06/2027                         |
| T5  | Óbito 15/03/2026; aberto em 01/03/2026                                      | Não calcula: abertura do inventário antes do óbito               |

---

## 5. Notas fora da letra da lei (fronteira normativa)

1. **Testamento ou incapaz na via extrajudicial.** A regulamentação do CNJ sobre inventário por escritura (Resolução 35/2007, com as alterações de 2024) e precedentes do STJ admitem a escritura em hipóteses que o `CPC, art. 610` reserva ao juízo. Ainda falta conferir o número do ato, os requisitos e o precedente. Enquanto isso, o laboratório segue a letra do Código e exibe a nota.
2. **Conflito entre `CC, art. 1.796` e `CPC, art. 611`.** O CC fixa 30 dias para instaurar o inventário e o CPC, posterior, 2 meses. A leitura corrente é a prevalência do CPC (lei posterior que regula inteiramente a matéria), pendente de conferência.
3. **Termo inicial dos 12 meses.** O `CPC, art. 611` diz “nos 12 meses subsequentes”. O laboratório conta da data de abertura do inventário, quando informada. Sem ela, conta do fim do prazo para abrir. Essa é uma leitura, a conferir.
4. **Multa pelo atraso.** A sanção é tributária estadual, e o STF admite a multa estadual pelo retardamento do inventário (súmula a conferir e cadastrar). O laboratório só avisa.

---

## 6. Mapa de risco legislativo

- `CPC, art. 610`: alvo frequente de propostas para ampliar a via extrajudicial. É preciso conferir a redação vigente antes de marcar como `conferido`.
- Regulamentação do CNJ: muda com frequência. Fica sempre em `notas`, nunca em regra.
