import { expect, test } from "@playwright/test";

const botao = (page, name) => page.getByRole("button", { name, exact: true });
const busca = (page) => page.getByRole("searchbox", { name: "Buscar na lei" });

test("os códigos vêm inteiros, com a situação de conferência de cada artigo", async ({
  page,
}) => {
  const erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  await page.goto("/#/lei?artigo=cc.1.v1");
  const art1 = page.locator('[data-lei-artigo="cc.1.v1"]');
  await expect(art1).toContainText("Art. 1º Toda pessoa é capaz de direitos");
  await expect(art1.locator(".lei-conferencia")).toHaveText(
    "Conferência pendente",
  );
  await expect(page.locator(".lei-importado").first()).toContainText(
    "conferência com a publicação oficial está pendente",
  );
  // O artigo importado pode ser lido e grifado, mas não gera pergunta.
  const painel = page.getByRole("complementary", { name: "CC, art. 1º" });
  await expect(painel).toContainText(
    "as perguntas só nascem depois da conferência humana",
  );
  // O artigo conferido do acervo é informado como tal.
  await page.goto("/#/lei?artigo=cc.1814.v1");
  await expect(
    page.locator('[data-lei-artigo="cc.1814.v1"] .lei-conferencia'),
  ).toHaveText("Conferido");

  // O índice do código inteiro agrupa os capítulos por Livro.
  await botao(page, "Por diploma").click();
  const estrutura = page.getByRole("navigation", { name: "Estrutura da lei" });
  await expect
    .poll(() => estrutura.locator(".lei-capitulos li button").count())
    .toBeGreaterThan(300);
  await expect(
    estrutura.getByRole("heading", { name: /^Parte Especial › Livro V/ }),
  ).toBeVisible();
  await estrutura
    .getByLabel("Diploma")
    .selectOption({ label: "CPC · Código de Processo Civil" });
  await expect(
    estrutura.getByRole("heading", { name: "Código de Processo Civil" }),
  ).toBeVisible();
  await expect
    .poll(() => estrutura.locator(".lei-capitulos li button").count())
    .toBeGreaterThan(150);

  // A busca percorre o texto inteiro e atualiza o painel junto do resultado.
  await busca(page).fill("independentemente de título e boa-fé");
  const resultados = page.getByRole("region", { name: /^Na lei/ });
  await expect(resultados).toBeVisible();
  const achado = resultados.getByRole("button", { name: /^CC Art\. 1\.238 / });
  await expect(achado).toBeVisible();
  await achado.click();
  await expect(
    page.getByRole("complementary", { name: "CC, art. 1.238" }),
  ).toBeVisible();
  await busca(page).fill("");
  await expect(resultados).toHaveCount(0);

  // O mapa do vade-mécum resume o que ainda não entrou em estudo.
  await botao(page, "Progresso").click();
  const mapa = page.locator(".vm-diploma").first();
  await expect(mapa).toContainText("2031 artigos");
  await expect(mapa).toContainText("importados ainda sem estudo");
  // O mapa não vira uma grade do código inteiro.
  expect(await mapa.locator(".vm-no").count()).toBeLessThan(100);
  expect(erros).toEqual([]);
});

test("a rota de um artigo importado espera o texto integral", async ({
  page,
}) => {
  await page.goto("/#/lei?artigo=cpc.1072.v1");
  await expect(
    page.getByRole("complementary", { name: "CPC, art. 1.072" }),
  ).toBeVisible();
  await expect(page.locator('[data-lei-artigo="cpc.1072.v1"]')).toContainText(
    "Art. 1.072",
  );
  // Um endereço de artigo inexistente continua indisponível.
  await page.goto("/#/lei?artigo=cpc.9999.v1");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Página indisponível" }),
  ).toBeVisible();
});
