import { expect, test } from "@playwright/test";
import { lerBanco } from "./banco.js";

// E17 (V21, V22): fixar o capítulo com os casos que o tocam. Roda no build
// público, onde o mapa em amostra e o caso integrado da Ana não aparecem.

const botao = (page, name) => page.getByRole("button", { name, exact: true });

async function abrirCapitulo(page, nome) {
  await page.goto("/#/lei");
  await botao(page, "Por instituto").click();
  await page
    .locator(".lei-escolha")
    .getByRole("button", { name: /Sucessões/ })
    .click();
  await page.getByRole("button", { name: nome }).click();
  await expect(page.locator("[data-capitulo-barra]")).toBeVisible();
}

// Os casos de cada grupo do bloco, pelo ID do caso e na ordem do acervo.
async function casosDoBloco(page) {
  const bloco = page.locator("[data-fixar-capitulo]");
  await expect(bloco).toBeVisible();
  const grupo = async (titulo) => {
    const secao = bloco.locator("h3", { hasText: titulo });
    if (!(await secao.count())) return [];
    return bloco
      .locator(`h3:has-text("${titulo}") ~ ul.lei-casos`)
      .first()
      .locator("[data-caso]")
      .evaluateAll((itens) =>
        itens.map((item) => item.dataset.caso.split("/")[1]),
      );
  };
  return {
    proprios: await grupo("Deste capítulo"),
    cruzam: await grupo("Cruzam capítulos"),
  };
}

test("V21: cada capítulo do piloto mostra os casos que o tocam, e os que cruzam ficam abertos", async ({
  page,
}) => {
  await abrirCapitulo(page, /Da Aceitação e Renúncia da Herança/);
  const aceitacao = await casosDoBloco(page);
  expect(aceitacao.proprios.sort()).toEqual([
    "sucessoes.caso.duas-filhas",
    "sucessoes.caso.duas-sucessoes",
    "sucessoes.caso.guarda-e-silencio",
  ]);
  expect(aceitacao.cruzam.sort()).toEqual([
    "civil.sucessoes.indignidade.caso-bia",
    "sucessoes.caso.duas-dividas",
  ]);
  // O que cruza diz com quais artigos de fora, e o que ainda não foi estudado.
  const dividas = page.locator('[data-caso$="/sucessoes.caso.duas-dividas"]');
  await expect(dividas).toContainText(
    "Cruza com Código de Processo Civil, arts. 615, 616 e 642 (nenhum estudado)",
  );
  await expect(dividas).toBeEnabled();

  await page.getByRole("button", { name: /← Sucessões/ }).click();
  await page.getByRole("button", { name: /Dos Excluídos da Sucessão/ }).click();
  const excluidos = await casosDoBloco(page);
  expect(excluidos.proprios.sort()).toEqual([
    "civil.sucessoes.indignidade.caso-alice",
    "civil.sucessoes.indignidade.caso-elisa",
    "civil.sucessoes.indignidade.caso-luisa",
    "civil.sucessoes.indignidade.caso-otavio",
  ]);
  expect(excluidos.cruzam).toEqual(["civil.sucessoes.indignidade.caso-bia"]);
  await expect(
    page.locator('[data-caso$="/civil.sucessoes.indignidade.caso-bia"]'),
  ).toContainText("Código Civil, art. 1.811 (nenhum estudado)");

  // Capítulo que nenhum caso cita diz isso, sem inventar caso.
  await page.getByRole("button", { name: /← Sucessões/ }).click();
  // Há mais de um "Disposições Gerais" no código; o primeiro é o do início.
  await page
    .getByRole("button", { name: /Disposições Gerais/ })
    .first()
    .click();
  await expect(page.locator("[data-fixar-capitulo]")).toContainText(
    "Este capítulo ainda não tem caso.",
  );
  await expect(page.locator("[data-caso]")).toHaveCount(0);
});

test("V22: resolver o caso pelo capítulo registra como na sessão, sem tocar a sessão aberta", async ({
  page,
}) => {
  const erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  // Uma sessão aberta na leitura da unidade que o capítulo cobre.
  await page.goto("/#/lei/civil.sucessoes.aceitacao-renuncia");
  await botao(page, "Iniciar leitura").click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const antes = (await lerBanco(page)).estado;
  expect(antes.sessao?.etapa).toBe("leitura");

  await botao(page, "Consultar na Lei").click();
  await botao(page, "Por instituto").click();
  await page
    .locator(".lei-escolha")
    .getByRole("button", { name: /Sucessões/ })
    .click();
  await page
    .getByRole("button", { name: /Da Aceitação e Renúncia da Herança/ })
    .click();
  await page
    .locator('[data-caso$="/sucessoes.caso.guarda-e-silencio"]')
    .click();

  // A solução e a autoavaliação só vêm depois de conferir.
  await expect(page.getByRole("heading", { name: "Caso" })).toBeFocused();
  await expect(botao(page, "Acertei")).toHaveCount(0);
  await expect(page.getByText("Resposta ao quesito 1")).toHaveCount(0);
  await botao(page, "Conferir solução").click();
  await expect(page.getByText("Resposta ao quesito 1")).toBeFocused();
  await expect(botao(page, "Acertei")).toBeVisible();
  await botao(page, "Acertei").click();

  // De volta ao bloco, com o resultado à mostra.
  await expect(
    page.getByRole("heading", { name: "Fixar este capítulo" }),
  ).toBeFocused();
  await expect(page.locator("[data-aviso-instituto]")).toContainText(
    "Resultado registrado: acertei.",
  );
  await expect(
    page.locator('[data-caso$="/sucessoes.caso.guarda-e-silencio"]'),
  ).toContainText("último resultado: acertei");

  await expect
    .poll(async () => (await lerBanco(page)).estado.casos.length)
    .toBe(1);
  const depois = (await lerBanco(page)).estado;
  const [evento] = depois.casos;
  expect(evento).toMatchObject({
    unidadeId: "civil.sucessoes.aceitacao-renuncia",
    casoId: "sucessoes.caso.guarda-e-silencio",
    acerto: true,
    revisao: false,
  });
  // Sem sessão: o evento não conta como caso respondido da sessão aberta nem
  // como conclusão da unidade, e a sessão segue exatamente como estava.
  expect(evento.sessaoId).toBeUndefined();
  expect(evento.fundamentacaoEsperada.length).toBeGreaterThan(0);
  expect(depois.sessao).toEqual(antes.sessao);
  expect(depois.conclusoes ?? []).toEqual([]);
  expect(erros).toEqual([]);
});

test.describe("320 px", () => {
  test.use({ viewport: { width: 320, height: 700 } });

  test("o capítulo, o bloco de casos e o caso aberto cabem sem rolagem horizontal", async ({
    page,
  }) => {
    const estoura = () =>
      page.evaluate(
        () =>
          globalThis.document.documentElement.scrollWidth >
          globalThis.innerWidth,
      );
    await abrirCapitulo(page, /Da Aceitação e Renúncia da Herança/);
    expect(await estoura()).toBe(false);
    await page.locator('[data-caso$="/sucessoes.caso.duas-dividas"]').click();
    await botao(page, "Conferir solução").click();
    await expect(botao(page, "Acertei")).toBeVisible();
    expect(await estoura()).toBe(false);
  });
});
