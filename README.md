# Lume

Base experimental para estudo temático da legislação. Uma unidade demonstrativa integra CC e CPC, três perguntas, um caso e revisões FSRS. O conteúdo usa sínteses. A interface é provisória.

## Começar

Com Node 24, abra o terminal na raiz e execute os comandos a seguir.

```sh
npm ci
npm run dev
```

Abra o endereço indicado pelo Vite. Use uma aba e mantenha o mesmo navegador, endereço e porta para retomar o estudo. O histórico fica no IndexedDB e pode ser perdido ao limpar os dados do site. O comando abre o modo de demonstração, identificado na tela. No Acervo, busque o tema pelo título, diploma ou dispositivo, por exemplo `art. 1.813 CC`.

## Compilar para estudo

`npm run build` gera a distribuição de estudo em `dist/`. Use `npm run preview` para abri-la. O catálogo inclui as unidades conferidas e as referências necessárias que estiverem vigentes na data da compilação. Ao abrir o site, o catálogo confere novamente a vigência dessas unidades e fontes pela data de Brasília. A unidade piloto de aceitação e renúncia da herança aguarda conferência jurídica e pedagógica. Enquanto essa revisão estiver pendente e não houver outra unidade conferida, a tela de estudo informa a indisponibilidade.

Para conferir a amostra compilada, use `npm run build:demo`. O resultado fica em `dist-demonstracao/`. Execute `npm run preview -- --mode demonstracao --outDir dist-demonstracao --port 4174 --strictPort` para abrir essa distribuição.

## Verificar

```sh
npm run check
npx playwright install chromium
npm run verify
```

O primeiro comando confere estilo, regras de código, testes e compilação. Instale o Chromium uma vez por versão do Playwright. O último comando repete as verificações e testa no Chromium as distribuições de estudo e de demonstração. Use `npm run format` para aplicar a formatação e revise o diff.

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
