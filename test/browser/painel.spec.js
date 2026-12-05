import { expect, test } from "@playwright/test";
import { chaveAtual, lerBanco, semearBanco } from "./banco.js";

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

test("a Lei abre com o hero e as colunas laterais acompanham a rolagem da página", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(
    "/#/lei/civil.sucessoes.aceitacao-renuncia?artigo=cc.1796.v1",
  );
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  const hero = page.locator("header.pagina-hero");
  await expect(hero.getByRole("heading", { level: 1 })).toHaveText("Lei");
  await expect(hero.getByText("CC, art. 1.796")).toBeVisible();
  await expect(
    hero.getByRole("list", { name: "Trilha do método" }).getByRole("listitem"),
  ).toHaveCount(4);
  await expect(hero.locator('[aria-current="step"]')).toContainText("Ler");
  // Estrutura e painel são colunas da página: sem posição fixa nem rolagem própria.
  for (const coluna of [".lei-estrutura", ".lei-painel"]) {
    const estilo = await page.locator(coluna).evaluate((el) => {
      const { position, overflowY } = globalThis.getComputedStyle(el);
      return { position, overflowY };
    });
    expect(estilo, coluna).toEqual({
      position: "static",
      overflowY: "visible",
    });
  }
});

test("Seu dia mostra o que foi feito hoje e a sequência, e só depois do primeiro acesso", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByRole("heading", { name: "Seu dia" })).toHaveCount(0);
  const envelope = await lerBanco(page);
  const dia = (n) => new Date(Date.now() - n * 864e5);
  envelope.estado.casos.push(
    ...[0, 1, 2].map((n) => ({
      idEvento: "ritmo-" + n,
      unidadeId: "civil.sucessoes.aceitacao-renuncia",
      casoId: "ritmo-" + n,
      data: dia(n),
      acerto: true,
      fundamentacaoEsperada: [],
    })),
  );
  await semearBanco(page, chaveAtual, envelope);
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  const bloco = page.locator("section.seu-dia");
  await expect(bloco.getByRole("heading", { name: "Seu dia" })).toBeVisible();
  await expect(bloco).toContainText("3 dias seguidos");
  await expect(
    bloco.getByRole("img", { name: /1 item feito hoje/ }),
  ).toBeVisible();
  await expect(
    bloco.getByRole("list", { name: "Últimos 7 dias" }).getByRole("listitem"),
  ).toHaveCount(7);
  await expect(bloco.locator(".semana-feito")).toHaveCount(3);
});
