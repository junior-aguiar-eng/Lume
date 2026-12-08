# Lume · Catálogo de Microecossistemas do Código Civil

**Situação:** proposta curatorial, sem conferência humana (`docs/governanca.md`). **Complementa:** [`padrao-microecossistemas.md`](padrao-microecossistemas.md), [`piloto-1-sucessoes.md`](piloto-1-sucessoes.md) e [`plano-v2.md`](../plano-v2.md) (`D30`, `D35`, `D36`, `D39`).

Este catálogo divide o Código Civil (Lei nº 10.406/2002, texto de `acervo/lei-integral/cc.json`, 2.031 artigos vigentes) em microecossistemas. Ele é o mapa-alvo. Cada microecossistema só entra no acervo quando tem ficha de curadoria, dispositivos conferidos e o conjunto completo descrito na seção 1. Os IDs são sugeridos e só se tornam permanentes quando publicados.

A partir de uma proposta externa, as faixas foram revistas em 8 de dezembro de 2026 e conferidas, artigo por artigo, contra o `cc.json` (seção 6).

---

## 1. O que é um microecossistema

O microecossistema (instituto ou tema) é a **unidade de estudo completa** (`D39`). Quem o percorre entende o instituto de ponta a ponta e resolve seus casos sem precisar ler o Código inteiro. Ele reúne:

1. **Tronco e pontes:** os artigos do código que formam o instituto e os dispositivos de outros diplomas que mudam a solução (CF, CPC, CDC, leis especiais). A leitura segue por capítulo (`D32`), dentro do instituto.
2. **Mapa:** as etapas do problema na ordem em que ele acontece, com as correlações legais nomeadas e os contrastes que a prova explora.
3. **Recordar:** perguntas de recuperação ligadas aos artigos do instituto.
4. **Aplicar:** casos práticos, dentro de um capítulo ou atravessando capítulos (`D34`).
5. **Instrumentos:** o que o instituto pede para testar hipóteses: partilha e rateio, linha do tempo de prazos, enquadramento por fatos e cálculo de limites (seção 3).
6. **Revisão:** perguntas, casos e contrastes agendados pelo FSRS.

A leitura isolada da lei (Lei por diploma) continua existindo e é independente do microecossistema. Serve para consulta e leitura corrida.

---

## 2. Critério de divisão

- **Granularidade:** um tema forma microecossistema próprio quando tem autonomia doutrinária, densidade para 5 a 8 nós conceituais e pontes interdiplomas recorrentes.
- **Fronteiras da lei:** as faixas seguem capítulos e seções do Código. Dispositivos dispersos só são reagrupados quando funcionam no mesmo instituto. É o caso dos atos ilícitos (arts. 186–188) em Responsabilidade Civil e do art. 2.028 em Prescrição.
- **Sem sobreposição:** cada artigo pertence a um único microecossistema. O que ele toca em outro instituto entra como ponte, não como tronco duplicado.
- **Ramo:** o Livro II (Direito de Empresa) e os Títulos de Crédito (arts. 887–926) ficam no ramo `empresarial`.
- **Fora de qualquer microecossistema, por decisão:**
  - arts. 757–802 (Seguro), revogados pela Lei nº 15.040/2024, em vigor desde dezembro de 2025;
  - art. 980-A (EIRELI), revogado pela Lei nº 14.382/2022;
  - arts. 2.029–2.046, disposições finais e transitórias; o art. 2.028 integra Prescrição.

  Todos continuam acessíveis na Lei por diploma.

- **Total:** **45 microecossistemas**, 42 em Direito Civil e 3 em Direito Empresarial.

---

## 3. Divisão em microecossistemas

### 3.1. Parte Geral (arts. 1º a 232) · 9

| ID sugerido                        | Microecossistema                                                     | Artigos no CC         | Pontes interdiplomas                      | Foco de contraste                                                                                                    |
| :--------------------------------- | :------------------------------------------------------------------- | :-------------------- | :---------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| `civil.personalidade-capacidade`   | **Personalidade, Capacidade e Direitos da Personalidade**            | arts. 1º–21           | CF · LINDB · LRP · Lei 13.146/15 (EPD)    | Incapacidade absoluta × relativa depois do EPD; emancipação; direitos da personalidade.                              |
| `civil.ausencia-morte-presumida`   | **Ausência e Morte Presumida**                                       | arts. 22–39           | CPC (arts. 744–745) · LRP                 | Curadoria de bens, sucessão provisória × definitiva e morte presumida sem ausência.                                  |
| `civil.pessoa-juridica`            | **Pessoas Jurídicas e Desconsideração**                              | arts. 40–69-A         | CPC (arts. 133–137) · CDC (art. 28) · LRP | Associações × fundações; teoria maior (CC) × teoria menor (CDC) e o incidente do CPC.                                |
| `civil.domicilio`                  | **Domicílio Civil**                                                  | arts. 70–78           | CPC (arts. 46–53) · LINDB                 | Domicílio voluntário, plural, profissional e necessário; reflexo na competência territorial.                         |
| `civil.bens`                       | **Bens e Classificações Patrimoniais**                               | arts. 79–103          | CF · CPC                                  | Móveis × imóveis; benfeitorias × pertenças; regime dos bens públicos.                                                |
| `civil.negocio-juridico-estrutura` | **Negócio Jurídico: Validade, Representação e Elementos Acidentais** | arts. 104–137 e 185   | LINDB · CPC                               | Requisitos de validade, representação, condição, termo e encargo.                                                    |
| `civil.negocio-juridico-defeitos`  | **Defeitos do Negócio Jurídico e Invalidades**                       | arts. 138–184         | CPC (art. 792) · CDC                      | Erro, dolo, coação, lesão, estado de perigo, simulação; fraude contra credores × fraude à execução; nulo × anulável. |
| `civil.prescricao-decadencia`      | **Prescrição e Decadência**                                          | arts. 189–211 e 2.028 | CPC (arts. 332 e 487) · CDC (arts. 26–27) | Causas impeditivas, suspensivas e interrupção única; prazos do art. 206; regra de transição do art. 2.028.           |
| `civil.prova-civil`                | **Prova no Código Civil**                                            | arts. 212–232         | CPC (arts. 369–484) · LRP                 | Meios de prova, confissão e presunções; complementaridade e tensão com o CPC.                                        |

### 3.2. Livro I · Direito das Obrigações (arts. 233 a 965) · 14

| ID sugerido                          | Microecossistema                                                      | Artigos no CC           | Pontes interdiplomas                             | Foco de contraste                                                                                                                        |
| :----------------------------------- | :-------------------------------------------------------------------- | :---------------------- | :----------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------- |
| `civil.obrigacoes-modalidades`       | **Modalidades das Obrigações**                                        | arts. 233–285           | CPC (arts. 497–501 e 806–823)                    | Dar, fazer e não fazer; alternativas × facultativas; divisíveis × indivisíveis; solidariedade.                                           |
| `civil.obrigacoes-transmissao`       | **Transmissão das Obrigações (Cessão e Assunção)**                    | arts. 286–303           | CPC · CDC                                        | Cessão de crédito _pro soluto_ × _pro solvendo_; assunção de dívida e anuência do credor.                                                |
| `civil.pagamento-direto`             | **Adimplemento e Pagamento Direto**                                   | arts. 304–333           | CPC                                              | Terceiro interessado × não interessado; credor putativo; lugar e tempo do pagamento.                                                     |
| `civil.extincao-especial-obrigacoes` | **Pagamento Indireto e Formas Especiais de Extinção**                 | arts. 334–388           | CPC (arts. 539–549)                              | Consignação (CC × CPC), sub-rogação, imputação, dação, novação, compensação, confusão e remissão.                                        |
| `civil.inadimplemento`               | **Inadimplemento, Mora, Juros, Cláusula Penal e Arras**               | arts. 389–420           | CPC · CDC (art. 52)                              | Mora × inadimplemento absoluto; teto e redução da cláusula penal; arras confirmatórias × penitenciais.                                   |
| `civil.contratos-teoria-geral`       | **Teoria Geral dos Contratos, Vícios Redibitórios e Evicção**         | arts. 421–480           | CDC (arts. 6º, V, 26 e 51) · CPC                 | Formação, revisão por onerosidade excessiva (CC × CDC), vícios redibitórios e evicção.                                                   |
| `civil.compra-venda-troca`           | **Compra e Venda, Cláusulas Especiais e Troca**                       | arts. 481–537           | CPC · LRP · CDC                                  | Venda de ascendente a descendente; _ad corpus_ × _ad mensuram_; retrovenda, preempção e reserva de domínio.                              |
| `civil.doacao`                       | **Doação**                                                            | arts. 538–564           | CC (Sucessões: colação) · LRP                    | Doação inoficiosa, cláusula de reversão, adiantamento de legítima e revogação por ingratidão.                                            |
| `civil.locacao-emprestimo-deposito`  | **Locação de Coisas, Comodato, Mútuo e Depósito**                     | arts. 565–592 e 627–652 | Lei 8.245/91 · CPC                               | Locação no CC × Lei do Inquilinato; comodato × mútuo; depósito voluntário × necessário.                                                  |
| `civil.servicos-empreitada-mandato`  | **Prestação de Serviços, Empreitada, Mandato e Intermediação**        | arts. 593–626 e 653–729 | CDC · CLT · CPC (arts. 103–105)                  | Empreitada de lavor × mista (garantia de cinco anos); mandato civil × judicial; comissão, agência e corretagem.                          |
| `civil.transporte`                   | **Contrato de Transporte**                                            | arts. 730–756           | CDC · CF (art. 178)                              | Cláusula de incolumidade, transporte de pessoas × de coisas, transporte gratuito e cumulativo.                                           |
| `civil.fianca-transacao`             | **Fiança, Transação e Compromisso, com Constituição de Renda e Jogo** | arts. 803–853-A         | Lei 8.009/90 (art. 3º, VII) · Lei 9.307/96 · CPC | Benefício de ordem, outorga conjugal na fiança, bem de família do fiador, transação × arbitragem; dívida de jogo como obrigação natural. |
| `civil.atos-unilaterais`             | **Atos Unilaterais, Pagamento Indevido e Enriquecimento sem Causa**   | arts. 854–886           | CPC · CDC                                        | Promessa de recompensa, gestão de negócios, repetição de indébito e subsidiariedade do art. 886.                                         |
| `civil.responsabilidade-civil`       | **Responsabilidade Civil e Ato Ilícito**                              | arts. 186–188 e 927–954 | CF (art. 37, § 6º) · CDC (arts. 12–14) · CPC     | Ato ilícito, abuso de direito, excludentes, subjetiva × objetiva, fato de terceiro e da coisa, liquidação do dano.                       |

Os arts. 955–965 (preferências e privilégios creditórios) foram para Garantias Reais (3.4). Tratam de concurso de credores, e não de responsabilidade.

### 3.3. Direito de Empresa · 3 _(ramo `empresarial`)_

| ID sugerido                              | Microecossistema                                       | Artigos no CC               | Pontes interdiplomas                          | Foco de contraste                                                                                   |
| :--------------------------------------- | :----------------------------------------------------- | :-------------------------- | :-------------------------------------------- | :-------------------------------------------------------------------------------------------------- |
| `empresarial.empresario-estabelecimento` | **Teoria da Empresa, Estabelecimento e Registro**      | arts. 966–980 e 1.142–1.195 | Lei 8.934/94 · Lei 11.101/05 · CTN (art. 133) | Conceito de empresário, trespasse, cláusula de não restabelecimento e sucessão empresarial.         |
| `empresarial.sociedades`                 | **Direito Societário (Simples, Limitada e Operações)** | arts. 981–1.141             | Lei 6.404/76 · CPC (arts. 599–609)            | Sociedades não personificadas × personificadas, limitada (quóruns e exclusão) e dissolução parcial. |
| `empresarial.titulos-credito`            | **Teoria Geral dos Títulos de Crédito**                | arts. 887–926 _(Livro I)_   | LUG · Lei 7.357/85 · CPC                      | Cartularidade, literalidade, autonomia; endosso × cessão civil; aval × fiança.                      |

### 3.4. Livro III · Direito das Coisas (arts. 1.196 a 1.510-E) · 8

| ID sugerido                         | Microecossistema                                                         | Artigos no CC                                | Pontes interdiplomas                          | Foco de contraste                                                                                                |
| :---------------------------------- | :----------------------------------------------------------------------- | :------------------------------------------- | :-------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| `civil.posse`                       | **Posse e Ações Possessórias**                                           | arts. 1.196–1.224                            | CPC (arts. 554–568)                           | Posse × detenção; frutos, benfeitorias e retenção; força nova × força velha; fungibilidade.                      |
| `civil.propriedade-geral`           | **Propriedade: Estrutura, Aquisição e Perda**                            | arts. 1.225–1.237, 1.245–1.259 e 1.263–1.276 | CF (art. 5º, XXII–XXIII) · LRP                | Faculdades do domínio, registro, acessões, ocupação, achado, tradição e perda da propriedade.                    |
| `civil.usucapiao`                   | **Usucapião (Ordinária, Extraordinária, Especiais e Familiar)**          | arts. 1.238–1.244 e 1.260–1.262              | CF (arts. 183 e 191) · LRP (art. 216-A) · CPC | Prazos, área, justo título e boa-fé, moradia; imóveis × móveis; judicial × extrajudicial.                        |
| `civil.vizinhanca`                  | **Direitos de Vizinhança**                                               | arts. 1.277–1.313                            | CPC · Estatuto da Cidade                      | Uso anormal, árvores limítrofes, passagem forçada × servidão de passagem, águas e direito de construir.          |
| `civil.condominio-multipropriedade` | **Condomínio Geral, Edilício, Multipropriedade e Fundo de Investimento** | arts. 1.314–1.358-U e 1.368-C–1.368-F        | CPC (art. 784, X) · LRP · Lei 4.591/64        | Quóruns, obras, síndico, contribuição condominial como título executivo, multipropriedade e condomínio especial. |
| `civil.propriedade-fiduciaria`      | **Propriedade Resolúvel e Alienação Fiduciária**                         | arts. 1.359–1.368-B                          | Lei 9.514/97 · DL 911/69 · CPC                | Propriedade fiduciária de móveis (CC e DL 911) × imóveis (Lei 9.514/97).                                         |
| `civil.direitos-reais-fruicao`      | **Direitos Reais de Fruição, Laje e Promessa de Compra e Venda**         | arts. 1.369–1.418 e 1.510-A–1.510-E          | LRP (art. 216-B) · CPC                        | Superfície, servidões, usufruto, uso, habitação, laje e adjudicação compulsória.                                 |
| `civil.garantias-reais`             | **Penhor, Hipoteca, Anticrese e Preferências Creditórias**               | arts. 955–965 _(Livro I)_ e 1.419–1.510      | CPC (arts. 799, 889, 908–909) · LRP           | Pacto comissório, sequela e preferência, remição e perempção da hipoteca; ordem das preferências na insolvência. |

A usucapião de móveis (arts. 1.260–1.262) fica só em Usucapião. A proposta original também a incluía em Propriedade.

### 3.5. Livro IV · Direito de Família (arts. 1.511 a 1.783-A) · 8

| ID sugerido                            | Microecossistema                                                 | Artigos no CC                   | Pontes interdiplomas                            | Foco de contraste                                                                                                                       |
| :------------------------------------- | :--------------------------------------------------------------- | :------------------------------ | :---------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- |
| `civil.casamento`                      | **Casamento: Capacidade, Impedimentos, Celebração e Invalidade** | arts. 1.511–1.570               | CF (art. 226) · LRP                             | Impedimentos (nulidade) × causas suspensivas (separação obrigatória); erro essencial.                                                   |
| `civil.divorcio-dissolucao`            | **Dissolução da Sociedade e do Vínculo Conjugal**                | arts. 1.571–1.582               | CF (art. 226, § 6º) · CPC (arts. 693–699 e 733) | Divórcio judicial × extrajudicial; efeitos sobre nome e partilha.                                                                       |
| `civil.filiacao-guarda-poder-familiar` | **Parentesco, Filiação, Guarda e Poder Familiar**                | arts. 1.583–1.638 e 1.689–1.693 | CF (art. 227) · ECA · CPC                       | Presunções de filiação, socioafetividade, guarda compartilhada × unilateral, usufruto e administração dos bens dos filhos, destituição. |
| `civil.regime-bens`                    | **Regimes de Bens e Outorga Conjugal**                           | arts. 1.639–1.688               | LRP · CPC (art. 73)                             | Outorga (art. 1.647), alteração de regime e bens comunicáveis × particulares.                                                           |
| `civil.alimentos`                      | **Alimentos**                                                    | arts. 1.694–1.710               | Lei 5.478/68 · CPC (arts. 528–533 e 911–913)    | Binômio e trinômio, alimentos avoengos, exoneração; prisão civil × penhora.                                                             |
| `civil.bem-familia`                    | **Bem de Família (Voluntário × Legal)**                          | arts. 1.711–1.722               | Lei 8.009/90 · CPC (art. 833) · LRP             | Limite de um terço no voluntário × impenhorabilidade legal e exceções do art. 3º da Lei 8.009/90.                                       |
| `civil.uniao-estavel`                  | **União Estável e Concubinato**                                  | arts. 1.723–1.727               | CF (art. 226, § 3º) · CPC · LRP                 | Requisitos, separação de fato, regime patrimonial e distinção frente ao concubinato.                                                    |
| `civil.tutela-curatela`                | **Tutela, Curatela e Tomada de Decisão Apoiada**                 | arts. 1.728–1.783-A             | CPC (arts. 747–763) · Lei 13.146/15 (EPD) · ECA | Tutela de menores, curatela patrimonial e excepcional depois do EPD, tomada de decisão apoiada.                                         |

### 3.6. Livro V · Direito das Sucessões (arts. 1.784 a 2.027) · 3

| ID sugerido                    | Microecossistema                                | Artigos no CC                   | Pontes interdiplomas                                             | Foco de contraste                                                                                                             |
| :----------------------------- | :---------------------------------------------- | :------------------------------ | :--------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------- |
| `civil.sucessoes` _(piloto 1)_ | **Abertura da Sucessão, Inventário e Partilha** | arts. 1.784–1.828 e 1.991–2.027 | CF · LINDB · CPC (arts. 48 e 610–658) · Lei 6.858/80 · CTN · LRP | Saisine, foro, prazo (CC 1.796 × CPC 611), aceitação e renúncia, indignidade, colação, dívidas e registro.                    |
| `civil.sucessao-legitima`      | **Ordem de Vocação Hereditária e Concorrência** | arts. 1.829–1.856               | CF (art. 226) · CC (Regime de Bens)                              | Concorrência do cônjuge e do companheiro (tensão do art. 1.790), reserva de um quarto (art. 1.832), legítima e representação. |
| `civil.testamentos-legados`    | **Testamentos, Legados e Deserdação**           | arts. 1.857–1.990               | CPC (arts. 735–737) · LRP                                        | Formas testamentárias, redução das disposições, cláusulas restritivas, deserdação × indignidade e revogação.                  |

Hoje `civil.sucessoes` cobre o Livro V inteiro (`tronco` 1.784–2.027). A divisão em três só vale quando o segundo microecossistema do livro for criado, com o `tronco` em faixas (seção 5).

### 3.7. Fora do Código Civil

O **Seguro** deixou o Código: os arts. 757–802 foram revogados pela Lei nº 15.040/2024, que também revogou o inciso II do § 1º do art. 206. Se for estudado, será um microecossistema com tronco na própria Lei 15.040/2024, depois de importá-la (`padrao-microecossistemas.md`, 1.2).

---

## 4. Instrumentos por microecossistema

Os instrumentos (`D35`, `D36`) são calculados de forma determinística no navegador. Não há IA em tempo de execução, e cada conclusão leva aos artigos que a fundamentam. O laboratório declara seu `modelo` no JSON e a interface o escolhe por ele, nunca pelo nome do instituto. Os modelos se agrupam em quatro famílias:

| Família        | Função                                                                           | Modelos existentes                       |
| :------------- | :------------------------------------------------------------------------------- | :--------------------------------------- |
| Partilha       | Frações, meação, legítima, disponível e rateios                                  | `partilha-conjugal` e `legitima` (`E18`) |
| Linha do tempo | Prazos, causas impeditivas, suspensivas e interruptivas, conflito entre diplomas | nenhum                                   |
| Enquadramento  | Qualificação jurídica a partir de fatos combinados                               | nenhum                                   |
| Limites        | Valores com teto legal, redução equitativa ou devolução                          | nenhum                                   |

Uma família nova exige um formato de regras genérico no acervo (marcos e prazos para a linha do tempo, tabela de condições para o enquadramento) e é criada uma vez, para todos os institutos.

Instrumentos prioritários:

| Bloco       | Microecossistema               | Instrumento                                 | O estudante varia                                                                            | Família                        | Base legal                                                        |
| :---------- | :----------------------------- | :------------------------------------------ | :------------------------------------------------------------------------------------------- | :----------------------------- | :---------------------------------------------------------------- |
| Parte Geral | `personalidade-capacidade`     | **Capacidade e Emancipação**                | Idade, causa de emancipação, discernimento, tipo de ato                                      | Enquadramento                  | CC, arts. 3º–5º · EPD                                             |
| Parte Geral | `negocio-juridico-defeitos`    | **Vícios, Invalidades e Prazos**            | Defeito (erro, dolo, coação, lesão, simulação, fraude) e data do ato                         | Enquadramento + linha do tempo | CC, arts. 138–184 · CPC, art. 792                                 |
| Parte Geral | `prescricao-decadencia`        | **Linha do Tempo da Prescrição**            | Pretensão (art. 206), data da violação, causa impeditiva ou suspensiva, interrupção única    | Linha do tempo                 | CC, arts. 189–211 e 2.028                                         |
| Obrigações  | `obrigacoes-modalidades`       | **Rateio na Solidariedade**                 | Número de codevedores, dívida, remissão parcial ou insolvência de um codevedor               | Partilha                       | CC, arts. 277 e 282–284                                           |
| Obrigações  | `extincao-especial-obrigacoes` | **Imputação e Compensação**                 | Várias dívidas (vencimento, juros, garantias) e pagamento parcial                            | Limites                        | CC, arts. 352–355 e 368–380                                       |
| Obrigações  | `inadimplemento`               | **Cláusula Penal e Arras**                  | Valor da obrigação, parte cumprida, multa, tipo de arras e quem desistiu                     | Limites                        | CC, arts. 408–420                                                 |
| Contratos   | `contratos-teoria-geral`       | **Vícios Redibitórios (CC × CDC)**          | Bem móvel ou imóvel, vício aparente ou oculto, relação civil ou de consumo                   | Linha do tempo                 | CC, art. 445 × CDC, art. 26                                       |
| Contratos   | `doacao`                       | **Parte Inoficiosa da Doação**              | Patrimônio na data do ato, herdeiros necessários e valor doado                               | Partilha                       | CC, art. 549                                                      |
| Resp. Civil | `responsabilidade-civil`       | **Enquadramento da Responsabilidade**       | Agente (particular, Estado, fornecedor, pais ou empregador), culpa concorrente e excludentes | Enquadramento                  | CC, arts. 186–188 e 927–945 · CDC                                 |
| Coisas      | `posse`                        | **Frutos, Benfeitorias e Ação Possessória** | Boa-fé ou má-fé, tipo de benfeitoria, tempo da turbação ou do esbulho                        | Enquadramento                  | CC, arts. 1.214–1.222 · CPC, art. 558                             |
| Coisas      | `usucapiao`                    | **Qualificador de Usucapião**               | Tempo de posse, área, urbano ou rural, moradia, justo título e boa-fé, abandono do lar       | Enquadramento + linha do tempo | CC, arts. 1.238–1.244 e 1.260–1.262 · CF, 183 e 191 · LRP, 216-A  |
| Coisas      | `condominio-multipropriedade`  | **Quóruns Condominiais**                    | Tipo de deliberação (obras, convenção, síndico, mudança de destinação)                       | Enquadramento                  | CC, arts. 1.341–1.353                                             |
| Família     | `regime-bens`                  | **Meação por Regime de Bens**               | Regime, bens anteriores, adquiridos onerosamente, recebidos por herança ou doação            | Partilha                       | CC, arts. 1.658–1.688                                             |
| Família     | `alimentos`                    | **Rito de Execução de Alimentos**           | Parcelas vencidas (três últimas × anteriores) e tipo de título                               | Enquadramento                  | CPC, arts. 528 e 911 · Lei 5.478/68                               |
| Família     | `bem-familia`                  | **Teste de Impenhorabilidade**              | Bem voluntário (CC) × legal (Lei 8.009/90) e natureza da dívida                              | Enquadramento                  | CC, art. 1.715 × Lei 8.009/90, art. 3º                            |
| Sucessões   | `sucessoes`                    | **Foro, Via e Prazo do Inventário**         | Data do óbito, domicílio, imóveis, testamento ou incapaz, só verbas residuais                | Enquadramento + linha do tempo | CC, arts. 1.785 e 1.796 · CPC, arts. 48, 610 e 611 · Lei 6.858/80 |
| Sucessões   | `sucessao-legitima`            | **Partilha, Meação e Concorrência** _(E18)_ | Regime de bens, bens comuns e particulares, filhos comuns e exclusivos ou ascendentes        | Partilha                       | CC, arts. 1.829–1.838                                             |
| Sucessões   | `sucessao-legitima`            | **Legítima, Disponível e Colação** _(E18)_  | Patrimônio líquido, doações em vida e herdeiros necessários                                  | Partilha                       | CC, arts. 1.846–1.847, com pontes nos arts. 1.967 e 2.002         |

O instrumento de legítima pertence a Ordem de Vocação, porque os arts. 1.846–1.847 estão nos herdeiros necessários. A redução das disposições testamentárias (art. 1.967) e a colação (art. 2.002) entram como pontes. Os dois laboratórios da E18 estão hoje ligados a `civil.sucessoes` e passam para `civil.sucessao-legitima` quando ele existir. Muda o `institutoId`, e os IDs dos laboratórios ficam como estão.

---

## 5. Implicações para o Lume

1. **`tronco` em faixas.** Treze microecossistemas têm mais de uma faixa, como Negócio Jurídico (104–137 e 185), Garantias Reais (955–965 e 1.419–1.510) e Sucessões (1.784–1.828 e 1.991–2.027). O `tronco { sigla, de, ate }` (`src/dados/contrato.js`, `src/dominio/instituto.js`) passa a aceitar uma lista de faixas. A forma atual continua válida, e a mudança é testada sem alterar o ID de `civil.sucessoes`.
2. **Uma trilha só.** As perguntas e os casos das unidades passam a pertencer ao microecossistema. O estudo "Por unidade" deixa de ser caminho paralelo (`D39`).
3. **Sucessões completo primeiro.** O piloto já tem mapa (em `amostra`), três unidades, casos por capítulo e os laboratórios de partilha e legítima. Falta o enquadramento de foro, via e prazo e a primeira linha do tempo (prazos do inventário). Só depois disso entra o próximo microecossistema, um por vez (`D31`, `D36`).
4. **Lacunas a conferir na fonte oficial:** as revogações citadas na seção 2 e na 3.7, e todas as pontes deste catálogo. Ninguém classifica nada como `conferido` sem revisão humana.

---

## 6. Verificação de cobertura

As faixas das tabelas 3.1 a 3.6 foram expandidas pela ordem real dos artigos do `cc.json` (formato 1, importado em 8 de dezembro de 2026):

- Nenhum artigo pertence a dois microecossistemas.
- Sem microecossistema ficam só os artigos listados na seção 2: 980-A e 2.029–2.046. Os arts. 757–802 nem constam como artigos vigentes no `cc.json`.
- Só as Disposições Finais e Transitórias têm artigos em microecossistemas diferentes: o art. 2.028 vai para Prescrição e os demais ficam de fora.

Correções em relação à proposta original:

- **Contagem:** eram 45 institutos, e não 42.
- **Seguro (arts. 757–802):** revogado, saiu do Código.
- **Sobreposição corrigida:** arts. 1.260–1.262.
- **Artigos que estavam sem instituto:**
  - 803–817 foram para Fiança e Transação;
  - 1.368-C–1.368-F foram para Condomínio;
  - 2.029–2.046 ficam de fora, por decisão.
- **Artigos realocados:**
  - 955–965 saíram de Responsabilidade Civil e foram para Garantias Reais;
  - 1.689–1.693 saíram de Regime de Bens e foram para Poder Familiar.
- **Calculadora de legítima:** passou de Testamentos para Ordem de Vocação.
- **Pontes e bases corrigidas:**
  - prova no CPC, arts. 369–484;
  - cláusula penal, arts. 408–420.
- **Modelo comercial:** a seção sobre a vitrine gratuita e o plano Pro foi retirada. É decisão de produto, e não de organização do acervo.
