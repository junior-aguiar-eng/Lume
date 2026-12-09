import { test, expect } from "@playwright/test";
import { DefaultScheduler } from "ts-fsrs";
import { semearLegado } from "./banco.js";

test.use({ timezoneId: "America/Fortaleza" });

// E14 / V15: a primeira tela da Lei e de Revisar aparece inteira, sem rolar.
const tamanhos = [
  [1440, 780],
  [1093, 614],
  [390, 750],
];
const botao = (page, nome) =>
  page.getByRole("button", { name: nome, exact: true });

const semRolagemHorizontal = (page) =>
  page.evaluate(
    () =>
      globalThis.document.documentElement.scrollWidth <=
      globalThis.document.documentElement.clientWidth,
  );

for (const [largura, altura] of tamanhos) {
  test(`Lei ${largura}×${altura}: ferramentas inteiras e começo do primeiro artigo sem rolar (V15)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: largura, height: altura });
    // A Lei abre pelo instituto (D39); as ferramentas são da leitura do texto.
    await page.goto("/#/lei?artigo=cc.1804.v1");
    await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
    // O aviso de carga da lei integral é passageiro e não conta no espaço.
    await expect(page.locator("[data-carga]")).toBeHidden();
    const ferramentas = page.locator(".lei-ferramentas");
    const caixa = await ferramentas.boundingBox();
    // A barra de ferramentas herdava os 4 px da barra de progresso.
    expect(caixa.height).toBeGreaterThan(32);
    expect(caixa.y + caixa.height).toBeLessThanOrEqual(altura);
    for (const nome of ["Texto", "Mapa", "Grifos", "Unidades", "Modo foco"])
      await expect(botao(page, nome)).toBeInViewport({ ratio: 1 });
    const texto = await page
      .locator(".lei-artigo .norma-integral")
      .first()
      .boundingBox();
    expect(texto.y + 40).toBeLessThanOrEqual(altura);
    expect(await semRolagemHorizontal(page)).toBe(true);
  });
}

test("a barra de progresso continua com 4 px na estrutura da Lei", async ({
  page,
}) => {
  await page.goto("/#/lei/civil.sucessoes.aceitacao-renuncia");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  const altura = await page
    .locator(".lei-estrutura .lei-barra")
    .first()
    .evaluate((el) => el.getBoundingClientRect().height);
  expect(altura).toBe(4);
});

const primeira = "renuncia.autorizacao";
const inicio = new Date("2026-12-15T02:59:30.000Z");

for (const [largura, altura] of tamanhos) {
  test(`Revisar ${largura}×${altura}: o enunciado aparece sem rolar (V15)`, async ({
    page,
  }) => {
    test.skip(
      test.info().project.name !== "demonstração",
      "O cartão semeado pertence à amostra da demonstração.",
    );
    const motor = await DefaultScheduler({ maximumInterval: 60 });
    const { card, revlog } = motor.review({
      card: motor.newCard({ now: inicio }),
      grade: 1,
      now: inicio,
    });
    await semearLegado(page, {
      cards: { [primeira]: card },
      historico: [{ id: primeira, revisao: false, registro: revlog }],
      casos: [],
    });
    await page.setViewportSize({ width: largura, height: altura });
    await page.clock.setFixedTime(card.dueAt);
    await page.goto("/#/revisar");
    await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
    await botao(page, "Iniciar revisões").click();
    const enunciado = page.locator(".estudo-pergunta").first();
    await expect(enunciado).toBeInViewport({ ratio: 1 });
    await expect(botao(page, "Revelar resposta")).toBeInViewport({ ratio: 1 });
    expect(await semRolagemHorizontal(page)).toBe(true);
  });
}

test("Lei e Revisar sem rolagem horizontal em 320 px, com o menu embaixo (R01, D40)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const rota of ["/#/lei", "/#/revisar"]) {
    await page.goto(rota);
    await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
    expect(await semRolagemHorizontal(page)).toBe(true);
    const menu = await page.locator(".cabecalho nav").boundingBox();
    expect(menu.y + menu.height).toBeCloseTo(640, 0);
    expect(menu.width).toBeCloseTo(320, 0);
    for (const nome of ["Hoje", "Lei", "Revisar", "Progresso"])
      await expect(page.locator(".cabecalho nav")).toContainText(nome);
  }
});
