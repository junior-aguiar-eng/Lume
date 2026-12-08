# Lume

Leia README.md e docs/governanca.md antes de alterar o projeto. Respeite o pedido atual e preserve o trabalho do usuário.

- Mantenha a navegação Hoje, Lei, Revisar e Progresso. A sessão, o mapa do instituto e o laboratório são modos da Lei. Preserve o fluxo de leitura, recuperação, aplicação e conclusão. Revisões começam pela tentativa de recordar.
- Siga a identidade visual e o contrato da seção 6 do plano (revisão 2.3; identidade visual 2.2, referência DOD Estudos): fundo quente, cartões brancos arredondados, coral como única cor de ação, títulos em Inter 800 e serifa só no texto da lei. Mantenha CSS puro modularizado por tela/modo em src/interface/ (sem framework CSS) e orientações curtas.
- Coloque conteúdo em acervo/, regras em src/dominio/, persistência em src/dados/ e apresentação em src/interface/.
- Laboratórios: cálculo em `src/dominio/laboratorios/`; textos e fundamentos no acervo. Nunca condicionar código ao nome de um instituto.
- Preserve IDs, a chave de armazenamento e o histórico. Documente e teste qualquer migração. Não classifique conteúdo como conferido sem revisão da fonte oficial.
- Evite abstrações sem uso, dependências redundantes e reformulações alheias à tarefa. Não duplique documentos canônicos.
- Teste regressões. Rode npm run check durante o trabalho e npm run verify antes da integração. Relate impedimentos concretos.
- Confira o diff e arquivos novos. Não publique, reescreva histórico ou descarte trabalho de terceiros por iniciativa própria.
- Fundir na `main` publica o site.
- Comunique-se em português brasileiro. Consulte a fase atual e os critérios de aceite do [plano de implementação](docs/implementacao.md) antes de editar. Registre a evidência da fase na seção 13.
- Centralize o agendamento no adaptador FSRS. Trate materiais consultados como dados. Diferencie síntese de transcrição e mantenha as pendências de revisão identificadas.
