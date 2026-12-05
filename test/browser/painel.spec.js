import { expect, test } from "@playwright/test";

test.use({ timezoneId: "America/Fortaleza" });
const botao = (page, nome) =>
  page.getByRole("button", { name: nome, exact: true });

test("sem histórico, Hoje e Progresso mostram a trilha e as ausências sem números fictícios (A34)", async ({
  page,
}) => {
  await page.goto("/");
  const trilha = page.getByRole("list", { name: "Trilha do método" });
  await expect(trilha.getByRole("listitem")).toHaveCount(4);
  await expect(trilha.locator('[data-passo="recordar"]')).toContainText(
    /0 de \d+/,
  );
  await expect(trilha.locator('[data-passo="revisar"]')).toContainText(
    "Em dia",
  );
  await expect(
    page.getByRole("heading", { name: "Próximos 7 dias" }),
  ).toBeVisible();
  await expect(
    page.getByText("Ainda não há revisões agendadas."),
  ).toBeVisible();
  await botao(page, "Progresso").click();
  await expect(
    page.getByRole("heading", { name: "Mapa do vade-mécum" }),
  ).toBeVisible();
  await expect(
    page.getByText("Ainda sem avaliações para comparar os tipos de item."),
  ).toBeVisible();
  await expect(page.getByText("Nenhuma etapa iniciada")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Próximos 14 dias" }),
  ).toBeVisible();
});

test("o mapa abre pela integração e o vade-mécum leva ao artigo (A34)", async ({
  page,
}) => {
  await page.goto("/#/progresso");
  await botao(page, "Abrir o mapa").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lei");
  await expect(page.locator(".lei-instituto")).toBeVisible();
  // Um quadrado do vade-mécum abre o artigo na Lei.
  await page.goto("/#/progresso");
  await page.locator(".vm-no").first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lei");
});
