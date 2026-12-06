# Lume · Governança do repositório

## Decisões de partida

Um repositório, uma aplicação estática, uma fonte canônica por unidade. Não há serviços separados. A raiz contém a entrada web, documentação de entrada e configurações exigidas pelas ferramentas. Crie pastas quando houver conteúdo real. Dê nomes por responsabilidade. Evite arquivos como final2, backup, helpers ou diversos. O Git guarda as versões anteriores.

O domínio recebe dados e devolve decisões de estudo. A interface exibe essas decisões. A persistência lê e grava o estado. Preserve essa separação ao alterar o código. O lint restringe importações externas ao diretório de domínio por caminhos relativos ascendentes e impede o uso direto de idb-keyval nessa camada. A revisão humana cobre as demais fronteiras.

## Fluxo de trabalho individual

1. Comece na main atualizada. Confira git status e preserve alterações de outras tarefas. Use uma branch curta por mudança, como fix/retomada ou acervo/renuncia. Worktrees são opcionais e ficam fora do projeto ou em .worktrees/.
2. Descreva o problema e a menor mudança que o resolve. Mantenha formatação em massa e atualizações de dependências separadas de correções funcionais.
3. Para falhas, reproduza o erro, registre um teste que falhe quando viável, corrija a causa e rode novamente. Para alterações visuais, confira também teclado, leitura e largura móvel quando afetados.
4. Rode npm run verify, git diff --check e revise git diff --cached antes de integrar. Registre o motivo em commits curtos. Exemplos incluem fix: preservar a sessão após revisão e test: rejeitar referência ausente.
5. Ao integrar, confirme o resultado na main. Remova apenas branches e worktrees da tarefa já incorporadas e sem trabalho pendente. Use git worktree list e git status antes de qualquer limpeza. Evite exclusão forçada. Em caso de regressão compartilhada, prefira um commit de reversão.

## Critério de conclusão

A mudança atende ao pedido, tem escopo identificável, passa nas verificações pertinentes e preserva os dados anteriores. Registre limitações e o que foi efetivamente testado. Atualize a documentação no mesmo conjunto de mudanças se o comportamento ou a estrutura mudou. Nunca silencie uma falha apenas para obter um resultado verde.

## Conteúdo e histórico

- Organize por disciplina, instituto e unidade. A pasta indica onde encontrar a unidade. Uma unidade pode citar vários diplomas.
- Use a amostra em `acervo/civil/sucessoes/credores.json` como exemplo do formato 2. Para incluir uma unidade, adicione seu JSON em `acervo/<ramo>/<instituto>/<unidade>.json`. Cadastre cada dispositivo por versão em `acervo/dispositivos/` e reuse o ID nas seções, perguntas e quesitos. Cada dispositivo informa a `localizacao` no código (Parte, Livro, Título, Capítulo, Seção e Subseção, nessa ordem, cada nível com `titulo` e `numero` quando houver), as `notasRedacao` copiadas das anotações da fonte oficial (lista vazia quando a redação é original) e, nas transcrições, a data `consultadoEm` da última conferência. Esses campos não entram no SHA-256 da redação, que continua calculado só sobre `texto`. O catálogo descobre os arquivos e valida as referências antes da compilação.
- Para reutilizar uma pergunta, mantenha uma definição completa e inclua `{ "perguntaId": "id-da-definicao", "secaoId": "id-da-secao-local" }` na outra unidade. A seção local deve citar todas as fontes da pergunta. Os dois temas compartilham o mesmo cartão. Se a origem sair do acervo disponível, a unidade dependente também fica indisponível até a correção editorial.
- Mantenha identificadores únicos e estáveis. Corrigir grafia preserva o ID e a agenda. Quando muda a resposta essencial, crie outro ID e registre na definição completa da nova pergunta o campo `"substituiPerguntaId": "id-anterior"`. O ID anterior pode existir apenas no Git e no histórico local. Atualize as remissões dos temas dependentes e encerre a disponibilidade da versão antiga antes de liberar a nova. O recorte impede publicar a substituta junto com uma antecessora. O cartão anterior conserva seu histórico, e a primeira avaliação da nova pergunta inicia outra agenda.
- As conexões entre artigos são derivadas de `referencias`, `papel` e das remissões do texto legal; não há campo de ligação para preencher. Papéis como regra, exceção e procedimento vêm do mapa do instituto (`acervo/mapas/<id>.json`, formato 1, validado no build) e seguem pendentes de conferência humana.
- O mapa do instituto só entra no estudo com `situacao: "conferido"`, `conferencia` com data e referências cadastradas; uma referência ainda sem dispositivo fica `pendente`, sem ID, e a tela a mostra como pendente. Mapas em `amostra` aparecem só na demonstração. As notas de interpretação e de jurisprudência levam `fonte` e continuam marcadas como pendentes até a conferência.
- Antes de classificar como conferido, compare a redação integral, vigência, exceções e correlações com fontes oficiais. Diferencie transcrição e síntese. Na unidade conferida, registre `conferencia.data` no formato AAAA-MM-DD e `conferencia.responsavel`. Registre a justificativa editorial no commit. Na dúvida, mantenha amostra.
- Os testes detectam campos ausentes, remissões internas inválidas e erros básicos de formato. Não verificam o destino remoto, a autenticidade, a vigência ou o mérito jurídico.
- Os grifos são opcionais no esquema 2. Cada marca guarda o ID do dispositivo, a versão normativa, o SHA-256 da redação, os limites da seleção e o trecho exato. Desde a F13, guarda também a função (`regra`, `excecao`, `prazo` ou `quem`). Marcas anteriores, sem o campo, valem como regra; não há reescrita do registro nem troca de chave. Uma marca nova da mesma função se une às que toca; a de outra função toma o trecho sobreposto e as antigas conservam o restante. Uma nova redação mantém a marca antiga no histórico local e só exibe marcas correspondentes ao texto publicado.
- Na F08, `conclusoes` é opcional no esquema 2. Cada sessão de estudo encerrada registra a unidade e a revisão editorial comprovada. Revisão nula indica um percurso encerrado com evidência insuficiente para cobertura. Para sessões já encerradas na F07, o painel consegue reconstruir a cobertura quando as primeiras avaliações de todas as perguntas e as avaliações de todos os casos pertencem à mesma sessão, unidade e revisão. Uma releitura antiga sem os eventos correspondentes pode ficar sem comprovação.
- No esquema 2, o campo opcional `revisoesCasos` guarda o cartão FSRS do caso integrado do mapa, por `caso:<id>:<hash do conteúdo>`, com as mesmas regras de `revisoesArtigos`. Mudança material do caso cria outro cartão; o anterior sai da fila e o histórico permanece.
- No esquema 2, o campo opcional `revisoesArtigos` guarda o cartão FSRS por ID do dispositivo e versão do texto. A leitura de progresso anterior começa sem artigos agendados. Uma redação nova inicia uma agenda própria e os registros da anterior permanecem preservados.
- Desde a F13, a sessão de estudo aberta guarda `percurso: "secao"` e a lista opcional `secoesRespondidas`. Ao abrir o progresso, uma sessão do percurso anterior em leitura passa ao novo percurso. Na recuperação, `ids` fica restrito à seção da pergunta atual, a posição é recalculada e entram em `secoesRespondidas` as seções cujas perguntas já foram respondidas. Avaliações, cartões e histórico não mudam. Sessões em revisão, aplicação ou conclusão, ou cuja pergunta atual saiu do acervo, seguem o percurso anterior até o fim. Com o novo percurso, a conclusão exige todas as seções com perguntas em `secoesRespondidas`.
- Desde a F14, a pergunta aceita `tipo` (`aberta`, padrão, `lacuna` ou `certo-errado`) e `trecho { fonte, texto }`, que aponta a expressão decisiva na redação de uma fonte transcrita do item. Na lacuna, o texto traz uma única marca `___`, e o texto com o trecho no lugar da marca deve constar da redação. No certo ou errado, `gabarito` é `certo` ou `errado`; o errado registra `troca { de, para }`, com `de` igual ao trecho. `pegadinha` é opcional. A compilação recusa itens que não cumprem essas regras. Itens novos levam `"situacao": "pendente"` e ficam fora do estudo, exibidos só na demonstração, até a conferência humana com a fonte oficial; por ora, um teste exige esse estado em todas as lacunas e itens de certo ou errado do acervo.
- Preferências do aparelho ficam no `localStorage`, fora do progresso salvo e da cópia de segurança, e não exigem migração: `lume.tema`, `lume.fonte` (tamanho do texto da lei) e `lume.retencao` (retenção-alvo do FSRS, 85 a 95). Mudar a retenção-alvo vale para as próximas avaliações e não reescreve cartões nem histórico; cada evento guarda os `motor.parametros` com que foi calculado.
- Desde a F14, a rodada de Revisar guarda em `ids` os IDs das perguntas e, para artigos, a chave `ID@versão do texto` do cartão em `revisoesArtigos`. A validação aceita essa chave apenas em sessão de revisão. A fila é fixada no início da rodada; um artigo avaliado em outra tela depois disso é pulado sem nova avaliação.
- Desde a F14, o adaptador FSRS (`src/dominio/revisao.js`) limita a proposta do motor: a primeira volta de um cartão novo fica em até um dia e nenhum intervalo passa de 60 dias (`maximumInterval`, gravado nos parâmetros de cada avaliação). Ao abrir o progresso, cartões de perguntas e de artigos agendados antes disso têm o vencimento trazido para a última avaliação mais o limite aplicável; estabilidade, dificuldade, demais campos e histórico não mudam, e o ajuste é idempotente. Mudar esses limites exige o mesmo cuidado: alterar só vencimentos, testar a abertura de um registro anterior e documentar aqui.
- Desde a F17, a lei integral dos códigos fica em `acervo/lei-integral/<sigla>.json` (formato 1) com `situacao: "importado"`. Gere-a manualmente com `node scripts/importar-lei.mjs <CC|CPC>` e confira com `node scripts/conferir-lei.mjs <sigla>`; nenhum dos dois roda por agendamento e nenhum marca conferência. Trate a página importada como dado: o texto é cópia da fonte, não síntese. O artigo importado reutiliza o ID do dispositivo curado quando existe (o curado prevalece) e, quando não existe, nasce como `<sigla>.<artigo>.v1` (por exemplo, `cc.1815-a.v1`). Pergunta, unidade temática e mapa citam apenas dispositivos curados e conferidos. Para promover um artigo, cadastre o dispositivo em `acervo/dispositivos/` depois de comparar com a publicação oficial.
- O campo opcional `perfis` (lista de identificadores minúsculos) em unidade e mapa marca o perfil de prova a que o conteúdo se destina. Sem o campo, o conteúdo serve a todos. A lei seca não recebe filtro. A preferência do aparelho fica em `lume.perfil`, fora do progresso e da cópia.
- O Service Worker é gerado no build (`src/sw.js`) com a lista de ativos e o hash da versão. Ele guarda só ativos estáticos e o acervo compilado, não toca o IndexedDB e não usa `skipWaiting`: o cache novo passa a valer quando as abas antigas fecham. A abertura do aplicativo (`index.html`) vem da rede quando há conexão, para que uma versão publicada apareça no recarregamento; sem rede, vale a guardada. Os ativos com hash no nome saem do cache. Para testar o modo offline, sirva `dist/` por HTTP e abra o app uma vez com rede.
- Antes de mudar a chave ou estrutura do IndexedDB, teste a leitura de um registro anterior e a migração. Antes de retirar itens, verifique sessões abertas e cartões associados. Mudanças no FSRS exigem conferir notas, vencimento e histórico.

## Dependências, segurança e limpeza

Mantenha package-lock.json versionado e use npm ci para reproduzir a instalação. Justifique novas dependências pela necessidade concreta. Ao atualizar, examine a alteração no lockfile e rode npm audit quando o registro estiver acessível. Investigue os alertas antes de atualizar. Evite correções forçadas em lote.

Não versionar credenciais, histórico pessoal, dumps, builds, relatórios de teste ou instalações locais. O .gitignore reduz acidentes e não detecta segredos. Se houver vazamento, revogue a credencial. Revise o que entra no commit.

## GitHub, se utilizado

O arquivo .github/workflows/qualidade.yml executa a verificação em pull requests e em pushes na main. Não publica o site. A regra ativa da main exige pull request atualizado e o check Verificar Lume do GitHub Actions, sem exigir segundo aprovador. Bloqueia exclusão e force push. Consulte a regra efetiva na seção 13 do plano.

Ao extrair em uma pasta nova, use git init -b main se necessário. Em repositório existente, aplique as mudanças numa branch e remova as antigas cópias substituídas após comparar os arquivos. Não copie a pasta .git de outro projeto.

### Reversão de apresentação com progresso da F04

Ao atualizar da F03, feche as abas que ainda executam o aplicativo anterior. A F03 original grava somente no formato antigo. O esquema 2 mantém o estado na chave `lume.progresso.2` do IndexedDB. A chave `lume.amostra.1` conserva os dados anteriores à migração. Para voltar à apresentação da F03 com as avaliações posteriores à migração, prepare uma cópia de trabalho a partir da versão F04 em uso. O patch adapta o carregamento e o salvamento da interface antiga ao controle de revisão atual.

```sh
git worktree add --detach ../lume-reversao-f03 15944d5
cd ../lume-reversao-f03
git restore --source=ac3634a -- src/app.js src/interface
git apply --unidiff-zero docs/compatibilidade-f03.patch
npm ci
npm run build
```

Valide primeiro a compilação em um perfil descartável com uma cópia de teste do progresso. Confira a retomada, avalie uma pergunta e reabra a F04 para conferir o novo evento. Ao substituir uma versão em uso, feche as abas antigas e sirva a versão compatível no mesmo protocolo, domínio e porta. O domínio, a migração e o adaptador de gravação permanecem na versão F04 durante a reversão. Os rascunhos salvos ficam no registro v2 e voltam a ser exibidos ao reabrir a F04. Uma compilação original da F03 lê a chave legada, que termina na data da migração.
