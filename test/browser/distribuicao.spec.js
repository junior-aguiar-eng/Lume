import { test, expect } from "@playwright/test";

test("distribuição de estudo carrega e mantém a navegação sem a amostra", async ({
  page,
}) => {
  const erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Hoje", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Acervo", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Acervo", exact: true }),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("Aceitação e renúncia da herança");
  await expect(
    page.getByRole("heading", {
      name: "Aceitação e renúncia da herança",
      exact: true,
    }),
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
