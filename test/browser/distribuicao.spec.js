import { test, expect } from "@playwright/test";
import { lerBanco } from "./banco.js";
import { abrirSessoesGuiadas, abrirSucessoes } from "./indice.js";

test("distribuição de estudo carrega e mantém a navegação sem a amostra", async ({
  page,
}) => {
  const erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Hoje", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Lei", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Lei", exact: true }),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("Aceitação e renúncia da herança");
  await expect(
    page.getByRole("heading", {
      name: "Aceitação e renúncia da herança",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("art. 1.817 CC");
  await expect(
    page.getByRole("heading", { name: "Indignidade sucessória", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("searchbox")
    .fill("Proteção dos credores na renúncia à herança");
  await expect(
    page.getByText("Proteção dos credores na renúncia à herança"),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Progresso", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Progresso", exact: true }),
  ).toBeVisible();
  expect(erros).toEqual([]);
});

test("os dois percursos temáticos ficam fora da distribuição de estudo", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await abrirSessoesGuiadas(page);
  await expect(
    page.getByRole("heading", { name: "Temas de estudo" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Percursos piloto" }),
  ).toHaveCount(0);
  for (const id of ["piloto-aceitacao", "piloto-credores"]) {
    await page.goto("/#/lei/civil.sucessoes." + id);
    await expect(
      page.getByRole("heading", { name: "Página indisponível" }),
    ).toBeVisible();
  }
});

test("voltar à seção anterior do piloto preserva a agenda", async ({
  page,
}) => {
  await page.goto("/");
  const botao = (name) => page.getByRole("button", { name, exact: true });
  await botao("Lei").click();
  await page.getByRole("searchbox").fill("Aceitação e renúncia da herança");
  await botao("Iniciar leitura").click();
  const titulo = page.getByRole("heading", { level: 1 });
  await expect(titulo).toHaveText("Transmissão e abertura da sucessão");
  // A seção 1 tem uma pergunta, respondida logo após a leitura.
  await botao("Perguntas da seção").click();
  await botao("Revelar resposta").click();
  await botao("Acertei").click();
  await expect(titulo).toHaveText("Como o herdeiro manifesta a escolha");
  const antes = (await lerBanco(page)).estado;
  await botao("Seção anterior").click();
  await expect(titulo).toHaveText("Transmissão e abertura da sucessão");
  const depois = (await lerBanco(page)).estado;
  expect(depois.historico).toEqual(antes.historico);
  expect(depois.cards).toEqual(antes.cards);
  expect(depois.sessao.secoesConcluidas).toEqual(antes.sessao.secoesConcluidas);
});

test("acervo vazio antes da conferência mantém o acesso ao progresso", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2000-01-01T12:00:00Z"));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Hoje", exact: true }),
  ).toBeVisible();
  await expect(page.locator("main")).toContainText(
    /nenhum|não há|indisponível/i,
  );
  await expect(
    page.getByRole("button", {
      name: /Iniciar leitura|Escolher minha primeira unidade|Iniciar revisões/,
    }),
  ).toHaveCount(0);
  await page
    .locator("header")
    .getByRole("button", { name: "Progresso", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Progresso", exact: true }),
  ).toBeVisible();
  await page
    .locator("header")
    .getByRole("button", { name: "Lei", exact: true })
    .click();
  await expect(page.locator("main")).toContainText(
    /nenhum|não há|indisponível/i,
  );
  await expect(
    page.getByRole("button", { name: /Iniciar leitura/ }),
  ).toHaveCount(0);
});

test("permite tentar novamente se o módulo da aplicação falhar ao carregar", async ({
  page,
}) => {
  await page.route("**/assets/*.js", (rota) => rota.abort(), { times: 1 });
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText(
    "Não foi possível carregar o Lume",
  );
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(
    page.getByRole("heading", { name: "Hoje", exact: true }),
  ).toBeVisible();
});

test("busca e controles da sessão cabem a 320 px com texto a 200%", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await page.addStyleTag({ content: ":root { font-size: 200%; }" });
  const botao = (name) => page.getByRole("button", { name, exact: true });
  const largura = () =>
    page.evaluate(() => globalThis.document.documentElement.scrollWidth);
  await expect(
    page.getByRole("searchbox", { name: "Buscar instituto ou artigo" }),
  ).toBeVisible();
  expect(await largura()).toBe(320);

  await page.getByRole("button", { name: /^Escolher o que estudar/ }).click();
  // A Lei abre por instituto; as sessões guiadas ficam no instituto (D39).
  await page
    .getByRole("button", { name: /Sucessões/ })
    .first()
    .click();
  expect(await largura()).toBe(320);
  await abrirSessoesGuiadas(page);
  await botao("Iniciar leitura").first().click();
  await expect(botao("Salvar e sair")).toBeVisible();
  expect(await largura()).toBe(320);
  await botao("Salvar e sair").focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Hoje", exact: true }),
  ).toBeVisible();
  const licencas = await page
    .locator('link[rel="license"]')
    .evaluateAll((els) => els.map((el) => el.getAttribute("href")));
  expect(licencas.length).toBeGreaterThanOrEqual(2);
  for (const href of licencas)
    expect((await page.request.get(href)).status()).toBe(200);
});
