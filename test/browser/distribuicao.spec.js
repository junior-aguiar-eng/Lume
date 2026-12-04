import { test, expect } from "@playwright/test";
import { lerBanco } from "./banco.js";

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

test("voltar à seção anterior do piloto preserva a agenda", async ({
  page,
}) => {
  await page.goto("/");
  const botao = (name) => page.getByRole("button", { name, exact: true });
  await botao("Acervo").click();
  await page.getByRole("searchbox").fill("Aceitação e renúncia da herança");
  await botao("Iniciar leitura").click();
  const titulo = page.getByRole("heading", { level: 1 });
  await expect(titulo).toHaveText("Transmissão e abertura da sucessão");
  await botao("Próxima seção").click();
  await expect(titulo).toHaveText("Como o herdeiro manifesta a escolha");
  const antes = (await lerBanco(page)).estado;
  await botao("Seção anterior").click();
  await expect(titulo).toHaveText("Transmissão e abertura da sucessão");
  const depois = (await lerBanco(page)).estado;
  expect(depois.historico).toEqual(antes.historico);
  expect(depois.cards).toEqual(antes.cards);
  expect(depois.sessao.secoesConcluidas).toEqual(antes.sessao.secoesConcluidas);
});
