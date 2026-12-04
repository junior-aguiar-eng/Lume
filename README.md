# Lume

Base experimental para estudo temático da legislação. Uma unidade demonstrativa integra CC e CPC, três perguntas, um caso e revisões FSRS. O conteúdo usa sínteses. A interface é provisória.

## Começar

Com Node 24, abra o terminal na raiz e execute os comandos a seguir.

```sh
npm ci
npm run dev
```

Abra o endereço indicado pelo Vite. Use uma aba e mantenha o mesmo navegador, endereço e porta para retomar o estudo. O histórico fica no IndexedDB e pode ser perdido ao limpar os dados do site. A amostra carrega uma unidade por vez.

## Verificar

```sh
npm run check
npx playwright install chromium
npm run verify
```

O primeiro comando confere estilo, regras de código, testes e compilação. Instale o Chromium uma vez por versão do Playwright. O último comando repete as verificações e percorre a sessão no navegador. Use `npm run format` para aplicar a formatação e revise o diff.

## Onde trabalhar

| Local          | Responsabilidade                                                   |
| -------------- | ------------------------------------------------------------------ |
| acervo/        | Unidades jurídicas por ramo e instituto, em JSON                   |
| src/dominio/   | Transições da sessão e revisão por pergunta                        |
| src/dados/     | Seleção da unidade e persistência local                            |
| src/interface/ | Apresentação, instruções e estilos                                 |
| src/app.js     | Ligação entre eventos, lógica, dados e tela                        |
| test/          | Contratos editoriais, testes de comportamento e fluxo em navegador |
| docs/          | Decisões e governança                                              |
| .github/       | Verificação de mudanças e modelo de revisão                        |

Consulte a [governança](docs/governanca.md) antes de alterar a estrutura. As [instruções de desenvolvimento](AGENTS.md) resumem as regras para agentes. Use o npm e mantenha o lockfile. O build produz dist/ localmente. Nada é publicado pelo fluxo de qualidade.

O [plano de implementação](docs/implementacao.md) define as fases, o escopo e os critérios de aceite. Consulte o [andamento da instauração](docs/implementacao.md#parte-iv) para retomar o trabalho.
