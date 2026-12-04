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

- Organize por disciplina, instituto e tema. A pasta indica onde encontrar o tema. Uma unidade pode citar vários diplomas.
- Use a amostra em acervo/civil/sucessoes como referência. O texto é simples, sem HTML. O teste percorre todos os JSON, inclusive unidades ainda desconectadas da interface. A amostra visível é selecionada em src/dados/unidade.js.
- Mantenha identificadores únicos e estáveis. Corrigir grafia preserva o ID. Se uma alteração muda o conhecimento exigido, avalie criar outro ID e preserve o histórico anterior. Nunca recicle um ID para uma pergunta diferente.
- Antes de classificar como conferido, compare a redação integral, vigência, exceções e correlações com fontes oficiais. Diferencie transcrição e síntese. Registre a data em conferidoEm no formato AAAA-MM-DD e a justificativa da mudança no commit. Na dúvida, mantenha amostra.
- Os testes detectam campos ausentes, remissões internas inválidas e erros básicos de formato. Não verificam o destino remoto, a autenticidade, a vigência ou o mérito jurídico.
- Antes de mudar a chave ou estrutura do IndexedDB, teste a leitura de um registro anterior e a migração. Antes de retirar itens, verifique sessões abertas e cartões associados. Mudanças no FSRS exigem conferir notas, vencimento e histórico.

## Dependências, segurança e limpeza

Mantenha package-lock.json versionado e use npm ci para reproduzir a instalação. Justifique novas dependências pela necessidade concreta. Ao atualizar, examine a alteração no lockfile e rode npm audit quando o registro estiver acessível. Investigue os alertas antes de atualizar. Evite correções forçadas em lote.

Não versionar credenciais, histórico pessoal, dumps, builds, relatórios de teste ou instalações locais. O .gitignore reduz acidentes e não detecta segredos. Se houver vazamento, revogue a credencial. Revise o que entra no commit.

## GitHub, se utilizado

O arquivo .github/workflows/qualidade.yml executa a verificação em pull requests e em pushes na main. Não publica o site. Para impedir integração com falhas, configure uma regra da main exigindo pull request e o check Verificar Lume após sua primeira execução. Bloqueie exclusão e force push da main. Em projeto individual, não exija aprovação de um segundo colaborador inexistente. A configuração da proteção é remota e não acompanha o ZIP.

Ao extrair em uma pasta nova, use git init -b main se necessário. Em repositório existente, aplique as mudanças numa branch e remova as antigas cópias substituídas após comparar os arquivos. Não copie a pasta .git de outro projeto.
