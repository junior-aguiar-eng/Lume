import { expect, test } from "@playwright/test";

// E16 (V20): conexões nomeadas. O mapa da unidade só entra na demonstração.

test("V20: conexões trazem o nome da lei acima do número do artigo", async ({
  page,
}) => {
  await page.goto(
    "/#/lei/civil.sucessoes.aceitacao-renuncia?artigo=cc.1796.v1",
  );
  const painel = page.getByRole("complementary", { name: "CC, art. 1.796" });
  const ponte = painel
    .locator('a.remissao[data-remissao="cpc.611.v1"]')
    .first();
  await expect(ponte.locator(".remissao-lei")).toHaveText(
    "Código de Processo Civil",
  );
  await expect(ponte.locator(".remissao-art")).toHaveText("CPC, art. 611");
  const [lei, numero] = await Promise.all([
    ponte.locator(".remissao-lei").boundingBox(),
    ponte.locator(".remissao-art").boundingBox(),
  ]);
  expect(lei.y).toBeLessThan(numero.y);
});
