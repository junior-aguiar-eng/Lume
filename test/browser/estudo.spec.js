import { test, expect } from "@playwright/test";
test("estudo, retomada e revisão sem revelar a solução", async ({ page }) => {
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  const click = (name) => page.getByRole("button", { name }).click();
  const titulo = page.getByRole("heading", { level: 1 });
  await page.goto("/");
  await click("Conhecer a unidade");
  await click("Iniciar leitura");
  await click("Iniciar recuperação");
  await expect(page.getByText("De autorização judicial.")).toHaveCount(0);
  await click("Revelar resposta");
  await expect(page.getByText("De autorização judicial.")).toBeVisible();
  await click("Acertei com dificuldade");
  await expect(titulo).toContainText("2 de 3");
  await page.reload();
  await click("Retomar recuperação");
  await expect(titulo).toContainText("2 de 3");
  for (let i = 0; i < 2; i++) {
    await click("Revelar resposta");
    await click("Acertei com dificuldade");
  }
  await click("Conferir solução");
  await click("Preciso rever");
  await click("Voltar para Hoje");
  await click("Progresso");
  await expect(page.getByText(/3 de 3/)).toBeVisible();
  await page.clock.install();
  await page.clock.fastForward(30 * 86400000);
  await click("Hoje");
  await click("Revisar agora");
  await expect(titulo).toContainText("1 de 3");
  await expect(
    page.getByRole("button", { name: "Revelar resposta" }),
  ).toBeVisible();
  expect(erros).toEqual([]);
});
