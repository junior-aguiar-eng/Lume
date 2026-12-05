import { expect, test } from "@playwright/test";

const botao = (page, name) => page.getByRole("button", { name, exact: true });
const titulo = (page) => page.getByRole("heading", { level: 1 });

async function abrirExclusao(page) {
  await page.goto("/#/lei/civil.sucessoes.indignidade");
  await botao(page, "Iniciar leitura").click();
  await botao(page, "Próxima seção").click();
  await expect(titulo(page)).toHaveText("Como se produz a exclusão");
}

test("artigo com redação alterada mostra localização, lei de origem e conferência (A30)", async ({
  page,
}) => {
  await abrirExclusao(page);
  const artigo = page.locator("section.dispositivo").filter({
    has: page.getByRole("heading", { name: "CC, art. 1.815", exact: true }),
  });
  await expect(artigo.locator(".lei-localizacao")).toHaveText(
    "CC Livro V › Título I › Capítulo V · Dos Excluídos da Sucessão",
  );
  await expect(artigo.locator(".norma-numero")).toHaveText("Art. 1.815.");
  const linha = artigo.locator(".lei-proveniencia");
  await expect(linha).toContainText(
    "§ 2º: parágrafo acrescido pela Lei nº 13.532, de 7/12/2017.",
  );
  await expect(linha).toContainText("Conferido em 05/12/2026");
  await expect(
    linha.getByRole("link", { name: "fonte oficial" }),
  ).toHaveAttribute("href", /^https:\/\/www2\.camara\.leg\.br\//);
  const incluido = page
    .locator("section.dispositivo")
    .filter({ has: page.getByRole("heading", { name: "CC, art. 1.815-A" }) });
  await expect(incluido.locator(".lei-proveniencia")).toContainText(
    "Artigo acrescido pela Lei nº 14.661, de 23/8/2023.",
  );
  // O texto exibido continua igual ao do acervo, de onde saem os grifos.
  const texto = await artigo.locator("[data-texto-grifavel]").textContent();
  expect(texto).toContain("Art. 1.815. A exclusão do herdeiro");
  expect(texto).toContain("\n\n§ 1º O direito de demandar");
});

test("remissão abre o artigo citado com anterior e seguinte do capítulo", async ({
  page,
}) => {
  await abrirExclusao(page);
  const remissao = page
    .locator("section.dispositivo")
    .filter({ has: page.getByRole("heading", { name: "CC, art. 1.815-A" }) })
    .getByRole("link", { name: "art. 1.815", exact: true });
  await remissao.click();
  const dialogo = page.getByRole("dialog", { name: "CC, art. 1.815" });
  await expect(dialogo).toBeVisible();
  await expect(
    dialogo.getByRole("heading", { name: "CC, art. 1.815", exact: true }),
  ).toBeFocused();
  await dialogo.getByRole("button", { name: "Anterior: art. 1.814" }).click();
  const anterior = page.getByRole("dialog", { name: "CC, art. 1.814" });
  await expect(anterior).toContainText("São excluídos da sucessão");
  // O art. 1.814 abre o capítulo V: não há anterior dentro dele.
  await expect(anterior.getByRole("button", { name: /^Anterior/ })).toHaveCount(
    0,
  );
  await anterior.getByRole("button", { name: "Seguinte: art. 1.815" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(remissao).toBeFocused();
  await expect(titulo(page)).toHaveText("Como se produz a exclusão");
});
