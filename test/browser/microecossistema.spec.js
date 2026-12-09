import { expect, test } from "@playwright/test";
import { lerBanco } from "./banco.js";

// E20 (V28–V30): o instituto como microecossistema completo (D39).

const botao = (page, name, exact = true) =>
  page.getByRole("button", { name, exact });

async function abrirSucessoes(page) {
  await page.goto("/#/lei");
  await expect(
    page.getByRole("heading", { name: "O que você vai estudar?" }),
  ).toBeVisible();
  await page
    .locator(".lei-escolha")
    .getByRole("button", { name: /Sucessões/ })
    .click();
  await expect(page.getByRole("heading", { name: "Sucessões" })).toBeVisible();
}

test("V29: a busca preserva a aba do capítulo ao voltar e recarregar", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await botao(page, /Da Aceitação e Renúncia da Herança/).click();
  await page.locator('[data-a="instituto-aba/recordar"]').click();
  const busca = page.getByRole("searchbox", { name: "Buscar na lei" });
  await busca.fill("1813");
  const resultados = page.getByRole("heading", { name: /^Na lei/ });
  await expect(resultados).toBeVisible();
  await expect(page.locator(".lei")).toHaveAttribute("data-modo", "instituto");
  await page.reload();
  await expect(busca).toHaveValue("1813");
  await expect(resultados).toBeVisible();
  await page.locator('.lei-resultados [data-a="artigo/cc.1813.v1"]').click();
  await expect(page).toHaveURL(/artigo=cc\.1813\.v1$/);
  await expect(page.locator(".lei")).toHaveAttribute("data-modo", "instituto");
  await page.goBack();
  await expect(resultados).toBeVisible();
  await page.goBack();
  await expect(page.locator("#titulo-recordar")).toBeVisible();
  await expect(busca).toHaveValue("");
  await page.reload();
  await expect(page.locator("#titulo-recordar")).toBeVisible();
});

test("V28: Voltar e Avançar restauram o laboratório escolhido no instituto", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await page.locator('[data-a="instituto-laboratorio"]').click();
  await botao(page, "Prazos do inventário").click();
  await page.reload();
  await expect(page.getByLabel("Data do óbito")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".lei-sessoes")).toBeVisible();
  await page.goForward();
  await expect(page.getByLabel("Data do óbito")).toBeVisible();
});

test("V28: ao consultar o CPC, o retorno restaura o Mapa no instituto", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await page.locator('[data-a="instituto-mapa"]').click();
  await page.locator('[data-a="artigo/cpc.48.v1"]:visible').first().click();
  await page.reload();
  await botao(page, /Voltar ao Mapa/).click();
  await expect(page.locator(".lei")).toHaveAttribute("data-modo", "instituto");
  await expect(botao(page, "Mapa conceitual")).toBeVisible();
});

test("V29: recarregar o caso preserva sua abertura e Voltar recupera Aplicar", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await botao(page, /Da Aceitação e Renúncia da Herança/).click();
  await page.locator('[data-a="instituto-aba/aplicar"]').click();
  await page.locator('[data-a^="instituto-caso/"]').first().click();
  const titulo = page.locator("#titulo-caso");
  await expect(titulo).toBeVisible();
  const nome = await titulo.innerText();
  await page.reload();
  await expect(titulo).toHaveText(nome);
  await page.goBack();
  await expect(
    page.locator('[data-a="instituto-aba/aplicar"]'),
  ).toHaveAttribute("aria-pressed", "true");
});

test("V28: a Lei reúne temas, mapa e laboratório antes da consulta por capítulo", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await expect(botao(page, "Por unidade")).toHaveCount(0);
  await expect(botao(page, "Por instituto")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const sessoes = page.locator(".lei-sessoes");
  await expect(
    sessoes.getByRole("heading", { name: "Temas de estudo" }),
  ).toBeVisible();
  expect(await sessoes.locator("[data-unidade]").count()).toBeGreaterThan(0);
  const consulta = page.getByRole("region", { name: "Consultar por capítulo" });
  await expect(consulta).toBeVisible();
  await expect(
    page.locator(".lei-sessoes ~ .lei-consulta-capitulos"),
  ).toBeVisible();

  await page.locator('[data-a="instituto-mapa"]').click();
  await expect(page.locator("#titulo-instituto")).toBeFocused();
  await page.locator('[data-a="instituto-voltar-capitulos"]').click();
  await expect(page.getByRole("heading", { name: "Sucessões" })).toBeVisible();

  await page.locator('[data-a="instituto-laboratorio"]').click();
  await expect(page.locator("#titulo-laboratorio")).toBeFocused();
  await page.locator('[data-a="instituto-voltar-capitulos"]').click();
  await expect(page.locator(".lei-sessoes")).toBeVisible();
});

test("V29: Recordar esconde a resposta até revelar e a primeira nota cria o cartão fora da sessão", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await page
    .getByRole("button", { name: /Da Aceitação e Renúncia da Herança/ })
    .click();
  await page.locator('[data-a="instituto-aba/recordar"]').click();
  await expect(page.locator("#titulo-recordar")).toBeVisible();
  const item = page.locator("[data-pergunta-item]").first();
  await expect(item).toBeVisible();
  await expect(item.locator('[data-a^="instituto-nota/"]')).toHaveCount(0);

  await item.getByRole("button", { name: "Mostrar resposta" }).click();
  const id = await item
    .locator('[data-a^="instituto-nota/"]')
    .first()
    .getAttribute("data-pergunta");
  expect(id).toBeTruthy();
  await item.locator('[data-a="instituto-nota/3"]').click();
  await expect(item.locator("[data-pergunta-agendada]")).toBeVisible();

  const { estado } = await lerBanco(page);
  expect(estado.cards[id]).toBeTruthy();
  const evento = estado.historico.find((e) => e.perguntaId === id);
  expect(evento).toBeTruthy();
  expect(evento.sessaoId).toBeUndefined();
  // Nenhuma sessão é aberta por recordar no capítulo.
  expect(estado.sessao ?? null).toBeNull();

  // Pergunta já agendada não aceita nova nota: fica para o Revisar.
  await page.reload();
  const mesma = page.locator(`[data-pergunta-item]`).first();
  await mesma.getByRole("button", { name: "Mostrar resposta" }).click();
  await expect(mesma.locator("[data-pergunta-agendada]")).toBeVisible();
  await expect(mesma.locator('[data-a^="instituto-nota/"]')).toHaveCount(0);
});

test("V30: unidade escolhida fora da Lei abre destacada no instituto e a rota antiga segue por unidade", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Control+K");
  const paleta = page.getByRole("dialog", { name: "Paleta de comandos" });
  await paleta.getByRole("searchbox").fill("credores");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Sucessões" })).toBeVisible();
  await expect(
    page.locator(
      '[data-sessao-destaque] [data-unidade="civil.sucessoes.credores"]',
    ),
  ).toBeVisible();

  await page.goto("/#/lei/civil.sucessoes.credores");
  await expect(page.locator('.lei[data-modo="unidade"]')).toBeVisible();
  await expect(botao(page, "Iniciar leitura")).toBeVisible();
});
