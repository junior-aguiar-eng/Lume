# Lume

Lume é um ambiente de estudo temático da legislação. A unidade piloto integra Código Civil e Código de Processo Civil em um percurso de leitura, recuperação de memória, aplicação e revisão por pergunta.

## Piloto público

O [piloto do Lume](https://junior-aguiar-eng.github.io/Lume/) usa a distribuição de estudo. A `main` publica sozinha: quando a verificação (`Qualidade`) passa em um push, o workflow `Publicar piloto no GitHub Pages` compila e publica aquele commit, desde que ele ainda seja a ponta da `main`. Para publicar sem nova alteração, execute o mesmo workflow manualmente a partir da `main`.

A [edição de demonstração](https://junior-aguiar-eng.github.io/Lume/demo/) usa um banco próprio para sessões, cartões e histórico. O progresso existente no piloto continua disponível na edição de estudo. Para usar cada edição offline, abra-a com rede uma vez e aguarde a instalação do respectivo Service Worker.

## Começar

Com Node 24, abra o terminal na raiz e execute os comandos a seguir.

```sh
npm ci
npm run dev
```

Abra o endereço indicado pelo Vite. Use uma aba e mantenha o mesmo navegador, endereço e porta para retomar o estudo. O histórico fica no IndexedDB e pode ser perdido ao limpar os dados do site. Por isso, guarde cópias de segurança. O comando abre o modo de demonstração, identificado na tela. Na recuperação ou no caso, “Escrever resposta” permite salvar um rascunho. Ao sair pelos controles da aplicação, o Lume conclui as gravações pendentes. Em caso de conflito com outra aba, carregue a versão salva e confira o texto local antes de fechar a cópia. O cabeçalho reúne Hoje, Lei, Revisar e Progresso, além dos botões de tamanho da letra da lei (`P/M/G`), tema visual (claro ou escuro) e paleta de comandos (`Ctrl/Cmd+K`). Na busca do cabeçalho (atalho “/”), procure pelo título, diploma, dispositivo ou palavra do texto legal, por exemplo `art. 1.813 CC` ou `usufruto`. A Lei tem três colunas: unidades e estrutura de capítulos por diploma com o domínio; o texto contínuo, com o estado de cada artigo na margem; e o painel do artigo escolhido, com a avaliação do artigo (“Sua leitura”), “O que mexe neste artigo”, caso e grifos, além de link direto por artigo (`#/lei/<unidade>?artigo=<id>`). Endereços antigos do Acervo abrem a Lei. A prévia da unidade mostra as seções, perguntas e casos, com as fontes oficiais reunidas por documento, além dos botões de imprimir ou baixar o caderno em HTML. Depois de uma nota, a pergunta seguinte confirma o cartão salvo e quando ele volta. Na conferência de um caso, o fundamento legal já aparece aberto. Os comandos Voltar e Avançar do navegador recuperam a seleção. Recarregar a página da sessão reabre o último item salvo.

Em **Leitura**, cada artigo tem os botões **Entendi** e **Preciso revisar**. O segundo antecipa a revisão daquele artigo. A marcação pode ser alterada e fica salva ao sair. Quando o artigo vencer, ele entra na fila de **Revisar**: tente lembrar o conteúdo, use “Revelar artigo” e escolha de novo entre as duas opções. O cartão do artigo continua separado do das perguntas.

A página Hoje destaca a revisão vencida ou o estudo a retomar e, no primeiro acesso, oferece uma degustação interativa de 60 segundos sem gravar no histórico. O tema visual acompanha o sistema até você escolher o modo claro ou escuro no cabeçalho.

A sessão alterna leitura e perguntas por seção: depois de ler uma seção, “Perguntas da seção” abre só as perguntas dela, e os casos ficam para o fim. Durante a leitura, o índice mostra quais seções estão pendentes. Em seção sem perguntas, “Próxima seção” confirma a leitura. Em um recorte, “Ver artigo completo” abre o contexto e “Voltar à leitura” recupera o ponto de origem. Ao selecionar um trecho, a barra de marca-texto oferece quatro funções (regra, exceção, prazo e quem age) e, sobre um grifo, a remoção. “Grifar pelo teclado”, uma vez por seção, permite escolher o artigo e selecionar o trecho com Shift e as setas. Os grifos ficam associados à redação selecionada no navegador. Use “Salvar e sair” para interromper a sessão.

Depois de revelar a resposta, você também pode avaliá-la com as teclas de 1 a 4. Durante a escrita do rascunho, essas teclas inserem os números normalmente.

Ao revelar uma resposta pela primeira vez, escolha uma das quatro notas para criar o cartão da pergunta. O agendamento usa o FSRS (com retenção-alvo ajustável entre 85% e 95% em Ajustes): cada nota atualiza a estabilidade e a dificuldade do item, e um erro traz o item de volta em minutos. Como a primeira resposta vem logo depois da leitura, a primeira volta ocorre em até um dia. Nenhum intervalo passa de 60 dias. Você pode reler a unidade e conferir as respostas já estudadas sem alterar os vencimentos. A contagem ao lado de Revisar mostra os itens pendentes. “Revisar agora”, no cabeçalho, e “Iniciar revisões”, em Revisar, começam a rodada com o que já venceu; “Para revisar”, em Hoje, leva a Revisar. Se outra vencer durante a rodada, ela fica disponível na seguinte. A autoavaliação de um caso fica registrada separadamente das notas das perguntas.

**Revisar** mostra três colunas: a fila de hoje, fixada no início da rodada, com os artigos para reler primeiro e depois o que testa a leitura; o item atual; e o motivo do retorno, com as tentativas anteriores, o vencimento e a chance estimada de lembrar. Recarregar a página retoma o mesmo item. Depois de revelar, o artigo aparece com a expressão decisiva destacada, e cada nota informa quando o item volta. Ao concluir, “Ver a fila atualizada” mostra o que venceu durante a rodada.

Além das perguntas abertas, o acervo aceita lacunas e itens de certo ou errado. Os itens desses tipos ainda aguardam conferência humana e só aparecem no modo de demonstração.

Em Ajustes, “Exportar cópia” salva todo o histórico em um arquivo JSON. Em outro navegador ou aparelho, “Importar cópia” mostra o conteúdo do arquivo e só substitui o progresso depois da sua confirmação. O importador aceita arquivos de até 32 MiB. A exportação continua disponível para históricos maiores e informa quando o arquivo supera esse limite. Exporte uma cópia ao menos uma vez por semana. O Lume pode ser instalado na tela inicial pelo menu de compartilhamento do navegador. No iPhone, o app instalado guarda dados separados do Safari: exporte a cópia no Safari e importe-a no app instalado.

Na conclusão, o resumo reúne as avaliações e as dificuldades daquela sessão. Se uma rodada de revisão interrompeu um estudo, “Retomar estudo” volta ao ponto salvo. O Progresso abre com quatro indicadores: **artigos lidos** (n de N, por diploma), **lembrou na revisão** (a primeira tentativa de cada pergunta por dia local nos últimos 30 dias, sem o dia da primeira exposição), **casos certos** (autoavaliação) e **dias estudados** na última semana. Seguem **Reler agora**, com os artigos de menor domínio, que abrem na Lei; **Domínio por artigo**, quanto o FSRS estima que você ainda lembra de cada artigo lido, por diploma, com as etapas do mapa dominadas nas duas leis; **Por que você erra**, que conta os motivos escolhidos nos casos; **Últimos 7 dias**; e **Revisões dos próximos 14 dias**, em que “hoje” e a coluna “Já” contam a mesma fila do selo de Revisar, com as perguntas novas dos capítulos lidos. Por fim, **Pontos críticos** reúne as perguntas com lapsos repetidos, os artigos de menor estabilidade e os casos e contrastes errados, com o caderno para imprimir ou baixar. No caso, **Errei** pergunta “Por quê?” (“Não sabia o artigo”, “Não liguei a outra norma” ou “Apliquei errado”, ou **Pular**), e o motivo escolhido vai no registro do caso; pular grava o erro sem motivo. A cópia de segurança e a retenção-alvo ficam em Ajustes.

## Vocabulário e ciclo

O estudo segue quatro verbos, um por área: **Decidir** (Hoje), **Compreender** (Lei), **Recordar** (Revisar) e **Enxergar** (Progresso). **Diploma** é o código ou a lei, **artigo** é o dispositivo, **unidade** é o recorte de estudo de um instituto e **seção** é a etapa dentro da unidade. Os estados são **nova**, **em estudo**, **para revisar** e **dominada**, os mesmos em todas as telas; a definição completa está na [seção 6.4 do plano](docs/implementacao.md).

A Lei abre no **índice da lei seca**: primeiro a área e o instituto cadastrado em `acervo/institutos/`, depois a grade de capítulos do instituto, cada um com o intervalo de artigos, “Caso pronto” ou “Caso em breve” e o progresso em “n de N” com uma barra fina. A estrutura vem do próprio código, não do cadastro, que só nomeia o instituto e o intervalo de artigos (`tronco`); os contadores só aparecem com o texto do código carregado. Abaixo dos capítulos, **Para fixar o que leu** traz o laboratório e os casos que cruzam capítulos, e **Ferramentas complementares** traz a Lei seca completa, o mapa do instituto, Meus grifos e as sessões guiadas (as unidades, recolhidas, com os percursos piloto primeiro). “Ver unidade” e a paleta abrem o instituto com a sessão em destaque. O capítulo traz o cabeçalho com “n de N” e uma barra fina e mostra **um artigo por vez**: os chips dos artigos (verdes quando lidos), “Artigo n de N”, o texto, a primeira norma ligada, **Estudar com foco** e **Entendi** (vira “Lido”), e embaixo **‹ Anterior** e **Próximo ›**, que no último artigo vira **Ir para o caso**. O artigo em foco tem o aviso de tensão que o mapa marca (por exemplo, “Superado na prática · CPC 611” no art. 1.796), **Ocultar**, **Grifar** e **Anotar**, e “O que mexe neste artigo”, em que cada norma traz o selo da relação (**altera**, **completa** ou a remissão) e as notas editoriais do mapa aparecem com o selo **nota**, como resumo e não como texto de lei; na base da tela ficam **‹**, **Entendi, próximo** e **Revisar depois**. As duas avaliações gravam a leitura e seguem ao próximo artigo; no último artigo do capítulo, levam ao bloco **Fixar este capítulo**, que lista os casos que tocam o capítulo e leva ao capítulo seguinte. Os casos do capítulo ficam abertos; os que cruzam outros capítulos ficam trancados até a leitura dos artigos de fora (“Libera quando você ler também…”). O capítulo não tem Recordar: lidos os artigos que uma pergunta testa, ela entra em Revisar, depois dos itens vencidos, e a primeira nota é dada lá. O caso segue **quesito a quesito** (“Quesito n de N”): os fatos, o quesito atual e **Responda de cabeça e confira**, que mostra a resposta com os fundamentos; **Acertei** ou **Errei** leva ao quesito seguinte, e o último grava o resultado do caso (acerto só com todos os quesitos certos) no mesmo registro dos casos da sessão, sem mexer na sessão aberta. Recarregar a página mantém o quesito e as notas dos anteriores. “Estudado” é ter a avaliação do artigo na redação atual, e abrir ou rolar não conta. As conexões trazem o nome da lei acima do número do artigo, com o assunto quando o cadastro de diplomas o tem.

A **Lei seca completa** mostra o código inteiro, com a estrutura por Parte ou Livro, o texto contínuo com o estado de cada artigo na margem e o painel do artigo, com a lista “O que mexe neste artigo” (sem desenho, modo foco, oclusão ou teste rápido); volta ao índice por “‹ Índice da lei seca”. Os endereços `#/lei/<unidade>` continuam abrindo a leitura da unidade, com a lista de unidades (filtro opcional por perfil de prova quando houver tags) e o mesmo painel, e a busca na Lei lista as unidades encontradas. O **mapa do instituto** organiza o estudo por etapas ligando CC e CPC; aberto por “Ver no mapa”, volta ao texto por “Voltar ao texto”. **Meus grifos** agrupa os trechos marcados por função ou por artigo, com filtros, e “Ver no texto” leva ao ponto da leitura. As ligações são derivadas do acervo, sem dado novo. Em Revisar, a fila do dia traz primeiro **Artigos para reler** e depois **o que testa a leitura** (pergunta, contraste e caso, cada um com o tipo); o cabeçalho e o selo de Revisar contam os itens pendentes. A rodada segue essa ordem e começa pela tentativa de recordar.

O **Laboratório** é uma calculadora de hipóteses ligada ao instituto: o estudante digita o regime de bens, os valores e a família do falecido (ou os bens, as dívidas, a colação e o testamento) e vê a meação separada da herança, o quinhão de cada herdeiro, a legítima e o excesso a reduzir. Os laboratórios aparecem num seletor em blocos; os números de pessoas têm contador **− +**; **Ocultar valores para prever** troca os valores do resultado por uma tarja até o estudante mostrá-los; e **Por quê?** reúne as regras aplicadas (regra, artigo e nota pendente de conferência). A tela sempre lista o que não foi considerado. Nada é gravado: não há pontuação, histórico nem revisão agendada. Em Sucessões, há também **Foro e via do inventário**, que mostra o foro competente e a via cabível (escritura, arrolamento, inventário judicial ou alvará) conforme o domicílio, os imóveis, o testamento, o incapaz, o acordo e o valor, e **Prazos do inventário**, uma linha do tempo que conta os meses pelo CC, art. 132, e avisa do atraso. Os laboratórios vêm de `acervo/laboratorios/`, e o modelo de cada um escolhe o cálculo em `src/dominio/laboratorios/`. Os modelos `partilha-conjugal` e `legitima` são específicos. Os modelos `enquadramento` (tabela de decisões) e `linha-do-tempo` (marcos de data) são genéricos e leem as tabelas do próprio laboratório, de modo que qualquer instituto pode reusá-los. Em `amostra`, só aparecem na demonstração; no site público, só depois da conferência humana.

## Compilar para estudo

`npm run build` gera a distribuição de estudo em `dist/`. Use `npm run preview` para abri-la. O catálogo inclui as unidades conferidas e as referências necessárias que estiverem vigentes na data da compilação. Ao abrir o site, o catálogo confere novamente a vigência dessas unidades e fontes pela data de Brasília. A unidade piloto aprovada, **Aceitação e renúncia da herança**, está disponível para estudo com cinco seções, 15 perguntas e quatro casos.

A segunda unidade, [Indignidade sucessória](acervo/civil/sucessoes/indignidade.json), está disponível para estudo. A edição 2 aprovada inclui o capítulo dos excluídos da sucessão na íntegra (CC, arts. 1.814 a 1.818, inclusive o art. 1.815-A) e o art. 1.811 para comparação com a renúncia.

Para gerar o caderno de revisão com a lei em cada seção e os fundamentos junto aos gabaritos, execute na raiz do projeto com Node 24. O HTML pode ser lido offline.

```sh
node scripts/caderno-revisao.mjs civil.sucessoes.indignidade > ../Lume-F09-revisao.html
```

Para ler os códigos inteiros, o acervo traz a lei integral do CC e do CPC em `acervo/lei-integral/`, com situação "importado" (conferência pendente). Os comandos abaixo rodam apenas por decisão sua, nunca por agendamento. O primeiro regrava o arquivo a partir da Câmara dos Deputados; o segundo lista divergências entre o texto guardado e a fonte, sem marcar nada como conferido.

```sh
node scripts/importar-lei.mjs CC
node scripts/conferir-lei.mjs CC
```

Um link direto para artigo pede primeiro apenas o diploma daquele dispositivo. A busca, a Lei seca completa e a abertura geral da Lei carregam os demais códigos conforme necessário.

Depois de `npm run build`, o Service Worker permite abrir o app sem rede: abra a distribuição por HTTP uma vez com conexão e use `npm run preview`.

Para conferir a amostra compilada, use `npm run build:demo`. O resultado fica em `dist-demonstracao/`. Execute `npm run preview -- --mode demonstracao --outDir dist-demonstracao --port 4174 --strictPort` para abrir essa distribuição.

## Prévia no Codex Cloud

Na raiz do projeto, com Node 24, execute:

```sh
npm ci
npm run preview:cloud
```

O comando compila a distribuição de estudo em `dist-cloud/` e serve o HTML na porta TCP `3000`, em `0.0.0.0`. A porta é fixa e o comando informa se já estiver ocupada. Para acessar a prévia autenticada, adicione a porta `3000` em **Edit Environment → HTTP Previews** e selecione **Apply to this chat**. Abra a raiz (`/`) pelo link gerado pelo Codex.

Se o Vite rejeitar o hostname do portal, reinicie o comando definindo `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS` com o hostname exato do link da prévia, sem protocolo ou caminho.

Para rodar a suíte no Chromium já instalado na imagem do Cloud, use `LUME_CHROMIUM="$(command -v chromium)" npm run verify`. A suíte usa suas próprias portas e distribuições.

## Verificar

```sh
npm run check
npx playwright install chromium
npm run verify
```

O primeiro comando confere estilo, regras de código, testes e compilação. Instale o Chromium uma vez por versão do Playwright. O último comando repete as verificações e testa no Chromium as distribuições de estudo, de demonstração e de hospedagem conjunta em subdiretórios (`/Lume/` e `/Lume/demo/`, como no GitHub Pages, compiladas em `dist-subdiretorio/` por `npm run build:subdiretorio`). Use `npm run format` para aplicar a formatação e revise o diff.

## Onde trabalhar

| Local                 | Responsabilidade                                                                                                                                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| acervo/               | Unidades jurídicas por ramo e instituto, dispositivos, mapas (`acervo/mapas/`), laboratórios (`acervo/laboratorios/`) e lei integral importada (`acervo/lei-integral/`), em JSON |
| src/dominio/          | Transições da sessão e revisão por pergunta                                                                                                                                      |
| src/dados/            | Seleção da unidade e persistência local                                                                                                                                          |
| src/interface/        | Apresentação, instruções e estilos                                                                                                                                               |
| src/app.js e src/app/ | Ligação entre eventos, agenda, cópia, falhas e tela                                                                                                                              |
| test/                 | Contratos editoriais, testes de comportamento e fluxo em navegador                                                                                                               |
| docs/                 | Decisões e governança                                                                                                                                                            |
| .github/              | Verificação de mudanças e modelo de revisão                                                                                                                                      |

Consulte a [governança](docs/governanca.md) antes de alterar a estrutura. As [instruções de desenvolvimento](AGENTS.md) resumem as regras para agentes. Use o npm e mantenha o lockfile. O build produz dist/ localmente. Nada é publicado pelo fluxo de qualidade.

O [plano de implementação](docs/implementacao.md) define as fases, o escopo e os critérios de aceite. Consulte o [andamento da instauração](docs/implementacao.md#parte-iv) para retomar o trabalho.
