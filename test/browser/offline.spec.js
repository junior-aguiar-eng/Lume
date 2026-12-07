import { test, expect } from "@playwright/test";
import { lerBanco } from "./banco.js";

// A37: o app instalado abre sem rede, com a lei integral e o progresso.
test("o app abre sem rede com a interface, o texto integral e o histórico preservados", async ({
  page,
  context,
}) => {
  const erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Hoje", exact: true }),
  ).toBeVisible();
  // O worker precisa ter guardado todos os ativos antes de a rede cair.
  await page.evaluate(async () => {
    const registro = await globalThis.navigator.serviceWorker.ready;
    if (!registro.active) throw new Error("Service Worker inativo");
    const [nome] = (await globalThis.caches.keys()).filter((n) =>
      n.startsWith("lume:%2F:"),
    );
    const guardados = await (await globalThis.caches.open(nome)).keys();
    const ativos = await (await globalThis.fetch("/sw.js")).text();
    const esperados = JSON.parse(/const ATIVOS = (\[.*?\]);/s.exec(ativos)[1]);
    if (guardados.length < esperados.length)
      throw new Error("Cache incompleto");
  });
  // Um dado do estudante que o offline não pode apagar.
  await page.goto("/#/lei?artigo=cc.1.v1");
  await expect(page.locator("[data-lei-artigo]").first()).toBeVisible();
  await page.getByRole("button", { name: "Entendi", exact: true }).click();
  await expect
    .poll(async () =>
      Object.keys((await lerBanco(page))?.estado.revisoesArtigos ?? {}),
    )
    .toHaveLength(1);
  const antes = await lerBanco(page);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("[data-lei-artigo]").first()).toBeVisible();
  await expect(page.locator(".lei-conferencia").first()).toHaveText(
    "Conferência pendente",
  );
  // O código inteiro, e não só o que a primeira tela mostrou.
  await page.goto("/#/lei?artigo=cc.2046.v1");
  await expect(page.locator("[data-lei-artigo]").last()).toContainText(
    "Art. 2.046",
  );
  await page.goto("/#/lei?artigo=cpc.1072.v1");
  await expect(page.locator("[data-lei-artigo]").last()).toContainText(
    "Art. 1.072",
  );
  await page.getByRole("searchbox").fill("prescrição");
  await expect(page.locator(".lei-resultados")).toContainText("Na lei");
  expect(await lerBanco(page)).toEqual(antes);
  // Fontes locais carregadas do cache.
  expect(
    await page.evaluate(() => globalThis.document.fonts.check("16px Inter")),
  ).toBe(true);
  expect(erros).toEqual([]);
});
