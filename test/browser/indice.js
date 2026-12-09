import { expect } from "@playwright/test";

// A Lei volta ao ponto em que estava (instituto, capítulo, mapa, Lei seca
// completa). Este gesto leva ao índice da lei seca pelas voltas da tela (R03).
export async function abrirIndice(page, { ir = true } = {}) {
  if (ir) await page.goto("/#/lei");
  const indice = page.getByRole("heading", { name: "Índice da lei seca" });
  const volta = page.locator(
    '[data-a="instituto-voltar"], [data-a="lei-modo/instituto"], [data-a="instituto-voltar-capitulos"]',
  );
  await expect(indice.or(volta).first()).toBeVisible();
  for (let n = 0; n < 3 && !(await indice.isVisible()); n++) {
    await volta.first().click();
    await expect(indice.or(volta).first()).toBeVisible();
  }
  await expect(indice).toBeVisible();
}

// Do índice ao instituto de Sucessões.
export async function abrirSucessoes(page, opcoes) {
  await abrirIndice(page, opcoes);
  await page
    .locator(".indice")
    .getByRole("button", { name: /Sucessões/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Sucessões", level: 2 }),
  ).toBeVisible();
}

// As sessões guiadas ficam recolhidas nas ferramentas complementares.
export async function abrirSessoesGuiadas(page) {
  const bloco = page.locator(".indice-sessoes");
  if ((await bloco.getAttribute("open")) === null)
    await bloco.locator("summary").click();
  await expect(bloco).toHaveAttribute("open", "");
}
