import { expect, test } from "@playwright/test";

// E18 (V24): no build público os laboratórios em amostra não aparecem nem
// viajam no pacote.

test("V24: sem laboratório conferido, a lente não existe e o pacote não o traz", async ({
  page,
}) => {
  await page.goto(
    "/#/lei/civil.sucessoes.aceitacao-renuncia?artigo=cc.1804.v1",
  );
  const lentes = page.getByRole("group", { name: "Lentes da Lei" });
  await expect(lentes).toBeVisible();
  await expect(
    lentes.getByRole("button", { name: "Texto", exact: true }),
  ).toBeVisible();
  await expect(lentes.getByRole("button", { name: "Laboratório" })).toHaveCount(
    0,
  );
  await expect(page.locator("[data-laboratorio]")).toHaveCount(0);
  const marcadores = await page.evaluate(async () => {
    const scripts = globalThis.performance
      .getEntriesByType("resource")
      .map((r) => r.name)
      .filter((nome) => /\.js(\?|$)/.test(nome));
    const achados = [];
    for (const url of scripts) {
      const texto = await (await globalThis.fetch(url)).text();
      for (const marca of [
        "civil.sucessoes.laboratorio",
        "Partilha entre cônjuge, descendentes e ascendentes",
      ])
        if (texto.includes(marca)) achados.push(url + " cita " + marca);
    }
    return { total: scripts.length, achados };
  });
  expect(marcadores.total).toBeGreaterThan(0);
  expect(marcadores.achados).toEqual([]);
});
