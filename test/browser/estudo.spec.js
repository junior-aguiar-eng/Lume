import { test, expect } from "@playwright/test";
import { lerBanco, semearLegado } from "./banco.js";
test("estudo, retomada e revisão sem revelar a solução", async ({ page }) => {
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  const click = (name) => page.getByRole("button", { name }).click();
  const titulo = page.getByRole("heading", { level: 1 });
  // A lista completa de unidades fica no modo por unidade (rota legada).
  await page.goto("/#/lei/civil.sucessoes.credores");
  const temas = page.locator('.lei-temas button[data-a^="selecionar/"]');
  await expect(temas.first()).toBeVisible();
  const totalTemas = await temas.count();
  await page
    .getByRole("searchbox")
    .fill("Proteção dos credores na renúncia à herança");
  await expect(
    page.locator('[data-unidade="civil.sucessoes.credores"]'),
  ).toBeVisible();
  await click("Iniciar leitura");
  await click("Perguntas da seção");
  await expect(page.getByText("De autorização judicial.")).toHaveCount(0);
  await expect(page.locator("main a")).toHaveCount(0);
  const antesDeRevelar = await page.locator("main").ariaSnapshot();
  expect(antesDeRevelar).not.toMatch(
    /autorização judicial|CC, art\.|O que o credor pode pedir/i,
  );
  await click("Revelar resposta");
  await expect(page.getByText("De autorização judicial.")).toBeVisible();
  const revelado = (await lerBanco(page)).estado;
  expect(revelado.cards).toEqual({});
  expect(revelado.historico).toEqual([]);
  await click("Acertei com dificuldade");
  await expect(titulo).toContainText("2 de 3");
  await page.reload();
  await expect(titulo).toContainText("2 de 3");
  for (let i = 0; i < 2; i++) {
    await click("Revelar resposta");
    await click("Acertei com dificuldade");
  }
  await expect(
    page.getByRole("heading", { name: "Aplicação prática" }),
  ).toBeVisible();
  const antesDoCaso = (await lerBanco(page)).estado;
  await click("Conferir solução");
  await click("Preciso rever");
  await expect(
    page.getByRole("heading", { name: "Rodada concluída" }),
  ).toBeVisible();
  const aposCaso = (await lerBanco(page)).estado;
  expect(aposCaso.cards).toEqual(antesDoCaso.cards);
  expect(aposCaso.historico).toEqual(antesDoCaso.historico);
  expect(aposCaso.historico.every((evento) => evento.revisao === false)).toBe(
    true,
  );
  expect(aposCaso.casos).toHaveLength(1);
  expect(aposCaso.casos[0]).toMatchObject({
    acerto: false,
    fundamentacaoEsperada: [
      {
        texto: "Daniel pode requerer o inventário?",
        fontes: ["cpc.616.vi.amostra-v1"],
      },
      {
        texto: "Isso basta para aceitar a herança em nome de Bruno?",
        fontes: ["cc.1813.caput-par1.amostra-v1"],
      },
    ],
  });
  await expect(
    page.getByRole("heading", { name: "Casos a rever" }),
  ).toBeVisible();
  await expect(page.locator("main")).toContainText(
    "Daniel pode requerer o inventário?",
  );
  await click("Voltar para Hoje");
  await click("Progresso");
  await expect(
    page.getByText(/Perguntas já avaliadas no acervo disponível · 3 de \d+/),
  ).toBeVisible();
  const indicador = (name) => page.getByRole("region", { name, exact: true });
  await expect(indicador("Cobertura do acervo")).toContainText(
    `1 de ${totalTemas}`,
  );
  await expect(indicador("Primeira recordação")).toContainText("3 de 3");
  await expect(indicador("Aplicação em casos")).toContainText("0 de 1");
  await expect(indicador("Recordação em revisão")).toContainText(
    "Ainda sem revisões suficientes para calcular.",
  );
  await page.clock.install();
  await page.clock.fastForward(30 * 86400000);
  await click("Hoje");
  await page.getByRole("button", { name: /^Para revisar/ }).click();
  await expect(
    page.getByRole("heading", { name: "Item 1 de 3" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Revelar resposta" }),
  ).toBeVisible();
  expect(erros).toEqual([]);
});

test("busca localiza a amostra pelo artigo e permite limpar uma busca vazia", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Lei", exact: true }).click();
  const busca = page.getByRole("searchbox", {
    name: "Buscar instituto ou artigo",
  });
  for (const termo of ["1813", "1.813", "art. 1.813 CC"]) {
    await busca.fill(termo);
    await expect(
      page
        .getByText("Proteção dos credores na renúncia à herança", {
          exact: true,
        })
        .first(),
    ).toBeVisible();
  }
  await busca.fill("tema inexistente");
  await expect(page.getByText("Nada encontrado na lei.")).toBeVisible();
  await page.getByRole("button", { name: "Limpar busca" }).click();
  await expect(busca).toHaveValue("");
  // Sem busca, a Lei volta ao índice da lei seca (D39, R03).
  await expect(
    page.locator(".indice").getByRole("button", { name: /Sucessões/ }),
  ).toBeVisible();
});

test("retoma uma sessão da base anterior no ID de pergunta salvo", async ({
  page,
}) => {
  await semearLegado(page, {
    cards: {},
    casos: [],
    historico: [],
    sessao: {
      etapa: "recuperação",
      ids: [
        "renuncia.autorizacao",
        "renuncia.habilitacao",
        "inventario.legitimidade",
      ],
      i: 1,
      aberta: false,
    },
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Continuar de onde parei" }).click();
  await expect(
    page.getByRole("heading", { name: "Pergunta 2 de 3" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Qual é o prazo de habilitação dos credores prejudicados e quando começa?",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Revelar resposta" }),
  ).toBeVisible();
});
