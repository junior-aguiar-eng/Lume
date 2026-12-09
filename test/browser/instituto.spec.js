import { expect, test } from "@playwright/test";
import { lerBanco } from "./banco.js";
import { abrirIndice, abrirSucessoes } from "./indice.js";

// E16 (V18–V20): Lei por área, instituto, capítulo e artigo.

const botao = (page, name, exact = true) =>
  page.getByRole("button", { name, exact });
const barraDoPasso = (page) => page.locator("[data-lei-passo]");
const posicao = (page) => page.locator("[data-lei-posicao]");
const barra = (page) => page.locator("[data-capitulo-barra]");
const cartoes = (page) => page.locator("[data-cartao-artigo]");

async function abrirCapituloIV(page, { toque = false } = {}) {
  const agir = (alvo) => (toque ? alvo.tap() : alvo.click());
  await abrirIndice(page);
  await agir(
    page.locator(".indice").getByRole("button", { name: /Sucessões/ }),
  );
  await expect(page.getByRole("heading", { name: "Sucessões" })).toBeVisible();
  // O índice se redesenha quando o código chega; o toque espera a contagem.
  const capitulo = page.getByRole("button", {
    name: /Da Aceitação e Renúncia da Herança/,
  });
  await expect(capitulo).toContainText("0 de 10");
  // Um segundo toque no mesmo ponto logo em seguida é ignorado pelo app.
  if (toque) await page.waitForTimeout(450);
  await agir(capitulo);
  await expect(barra(page)).toContainText("0 de 10 artigos estudados");
}

// Do capítulo (um artigo por vez) ao primeiro artigo em foco.
async function focarPrimeiro(page, { toque = false } = {}) {
  const alvo = page
    .locator('[data-cartao-artigo] [data-a^="instituto-artigo/"]')
    .first();
  await (toque ? alvo.tap() : alvo.click());
  await expect(posicao(page)).toContainText("CC, art. 1.804 · artigo 1 de 10");
}

test("V18 (R04): o capítulo mostra um artigo por vez, com chips, Anterior e Próximo", async ({
  page,
}) => {
  await abrirCapituloIV(page);
  const chips = page.locator(".capitulo-chip");
  await expect(chips).toHaveCount(10);
  await expect(cartoes(page)).toHaveCount(1);
  await expect(page.locator(".lei-ferramentas")).toHaveCount(0);
  await expect(page.locator("#lei-painel")).toHaveCount(0);
  await expect(barra(page)).toContainText("Capítulo IV · arts. 1.804 a 1.813");
  const lugar = page.locator("[data-capitulo-posicao]");
  await expect(lugar).toHaveText("Artigo 1 de 10");
  await expect(chips.first()).toHaveAttribute("aria-current", "true");
  await expect(botao(page, "‹ Anterior")).toBeDisabled();

  // "Entendi" grava a leitura, marca o chip e leva o foco a Próximo.
  await cartoes(page)
    .getByRole("button", { name: /^Entendi/ })
    .click();
  await expect(cartoes(page)).toContainText("Lido");
  await expect(barra(page)).toContainText("1 de 10 artigos estudados");
  await expect(chips.first()).toHaveClass(/capitulo-chip-lido/);
  await expect(botao(page, "Próximo ›")).toBeFocused();
  await expect(page.locator("[data-lei-posicao]")).toHaveCount(0);

  // Próximo anda um artigo e mantém o foco no botão.
  await page.keyboard.press("Enter");
  await expect(lugar).toHaveText("Artigo 2 de 10");
  await expect(page).toHaveURL(/artigo=cc\.1805\.v1$/);
  await expect(botao(page, "Próximo ›")).toBeFocused();
  await expect(cartoes(page)).toContainText("Art. 1.805");

  // O chip leva direto ao artigo; no último, Próximo vira "Ir para o caso".
  await page.getByRole("button", { name: "Art. 1.813", exact: true }).click();
  await expect(lugar).toHaveText("Artigo 10 de 10");
  await expect(
    page.getByRole("button", { name: "Art. 1.813", exact: true }),
  ).toBeFocused();
  await expect(botao(page, "Próximo ›")).toHaveCount(0);
  await botao(page, "‹ Anterior").click();
  await expect(lugar).toHaveText("Artigo 9 de 10");
  await page.getByRole("button", { name: "Art. 1.813", exact: true }).click();
  await botao(page, "Ir para o caso ›").click();
  await expect(
    page.getByRole("heading", { name: "Fixar este capítulo" }),
  ).toBeFocused();
});

test("V18: Entendi, próximo avança sem regravar a avaliação ainda válida", async ({
  page,
}) => {
  await abrirCapituloIV(page);
  const primeiro = cartoes(page).first();
  await primeiro.getByRole("button", { name: /^Entendi/ }).click();
  await expect(primeiro).toContainText("Lido");

  const antes = await lerBanco(page);
  const [avaliacao] = Object.values(antes.estado.revisoesArtigos);
  expect(avaliacao.escolha).toBe("entendi");
  expect(+avaliacao.card.dueAt).toBeGreaterThan(Date.now());

  await focarPrimeiro(page);
  await botao(page, "Entendi, próximo").click();
  await expect(posicao(page)).toContainText("CC, art. 1.805 · artigo 2 de 10");
  expect(await lerBanco(page)).toEqual(antes);
});

test("V18: do instituto ao art. 1.813 por teclado, com n de N correto", async ({
  page,
}) => {
  await abrirIndice(page);

  // Índice: o instituto mostra o total do tronco quando o código chega.
  const cartao = page
    .locator(".indice")
    .getByRole("button", { name: /Sucessões/ });
  await expect(cartao).toContainText("CC · arts. 1.784 a 2.027");
  await expect(cartao).toContainText("0 de 245 artigos estudados");
  await cartao.focus();
  await page.keyboard.press("Enter");

  // Instituto: títulos e capítulos na ordem do código.
  await expect(page.getByRole("heading", { name: "Sucessões" })).toBeFocused();
  await expect(page.locator(".indice")).toContainText(
    "Título I · Da Sucessão em Geral",
  );
  const capitulo = page.getByRole("button", {
    name: /Da Aceitação e Renúncia da Herança/,
  });
  await expect(capitulo).toContainText("arts. 1.804 a 1.813");
  await expect(capitulo).toContainText("0 de 10 artigos estudados");
  await capitulo.focus();
  await page.keyboard.press("Enter");

  // Capítulo, depois o artigo em foco, com a barra de passo na base.
  await expect(barra(page)).toContainText("Capítulo IV · arts. 1.804 a 1.813");
  await expect(barra(page)).toContainText("0 de 10 artigos estudados");
  await page
    .getByRole("button", { name: /^Estudar com foco.*CC, art\. 1\.804/ })
    .focus();
  await page.keyboard.press("Enter");
  await expect(posicao(page)).toContainText("CC, art. 1.804 · artigo 1 de 10");
  for (let n = 1; n <= 9; n++) {
    await botao(page, "Entendi, próximo").focus();
    await page.keyboard.press("Enter");
    await expect(posicao(page)).toContainText(`artigo ${n + 1} de 10`);
  }
  await expect(posicao(page)).toContainText("CC, art. 1.813 · artigo 10 de 10");
  await expect(page).toHaveURL(/artigo=cc\.1813\.v1$/);
  await expect(
    barraDoPasso(page).locator("[data-avaliacao-artigo]"),
  ).toHaveCount(1);

  // De volta ao capítulo: nove artigos lidos.
  await page.getByRole("button", { name: /^‹ Da Aceitação/ }).click();
  await expect(barra(page)).toContainText("9 de 10 artigos estudados");
  await expect(page.locator(".capitulo-chip-lido")).toHaveCount(9);
});

test("V18/V19: o último artigo leva à fixação, o próximo capítulo é opcional e o progresso persiste", async ({
  page,
}) => {
  await abrirCapituloIV(page);
  await focarPrimeiro(page);
  for (let n = 0; n < 10; n++) await botao(page, "Entendi, próximo").click();

  // O último artigo não segue sozinho ao capítulo vizinho: volta ao capítulo,
  // no bloco "Fixar este capítulo", com o caminho para o seguinte.
  await expect(
    page.getByRole("heading", { name: "Fixar este capítulo" }),
  ).toBeFocused();
  await expect(page.locator("[data-aviso-instituto]")).toContainText(
    "Capítulo concluído: Da Aceitação e Renúncia da Herança.",
  );
  await expect(barra(page)).toContainText("10 de 10 artigos estudados");
  await page
    .getByRole("button", { name: /^Próximo capítulo · Dos Excluídos/ })
    .click();
  await expect(barra(page)).toContainText("Capítulo V · arts. 1.814 a 1.818");
  await expect(barra(page)).toContainText("0 de 6 artigos estudados");
  await page.getByRole("button", { name: /← Sucessões/ }).click();
  const cap4 = page.getByRole("button", {
    name: /Da Aceitação e Renúncia da Herança/,
  });
  await expect(cap4).toContainText("10 de 10 artigos estudados");
  await expect(page.locator(".lei-instituto-resumo")).toContainText(
    "10 de 245 artigos estudados",
  );

  // O registro é o do histórico: recarregar mantém a contagem e a retomada.
  await page.reload();
  await abrirIndice(page);
  await expect(
    page.locator(".indice").getByRole("button", { name: /Sucessões/ }),
  ).toContainText("10 de 245 artigos estudados");
  // A retomada fica em Hoje (R02): "Continuar lendo" aponta o art. 1.814.
  await botao(page, "Hoje").click();
  await botao(page, "Voltar ao artigo").click();
  await expect(posicao(page)).toContainText("CC, art. 1.814");
});

test("V18 (R05): 'Revisar depois' grava o artigo para revisão e segue", async ({
  page,
}) => {
  await abrirCapituloIV(page);
  await focarPrimeiro(page);
  await botao(page, "Revisar depois").click();
  await expect(posicao(page)).toContainText("CC, art. 1.805 · artigo 2 de 10");
  await botao(page, "Artigo anterior").click();
  await expect(posicao(page)).toContainText("CC, art. 1.804 · artigo 1 de 10");
  await expect(
    barraDoPasso(page).getByRole("button", { name: "Revisar depois" }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("R05: o artigo em foco oculta trechos, revela por clique e teclado e volta a mostrar", async ({
  page,
}) => {
  await abrirCapituloIV(page);
  await focarPrimeiro(page);
  // Um grifo pelo teclado dá o trecho que o Ocultar cobre.
  await page.getByText("Grifar", { exact: true }).click();
  await page.getByText("Grifar CC, art. 1.804 pelo teclado").click();
  await page.locator("[data-selecao-grifo]").evaluate((el) => {
    const alvo = "desde a abertura da sucessão";
    const i = el.value.indexOf(alvo);
    el.focus();
    el.setSelectionRange(i, i + alvo.length);
    el.dispatchEvent(new globalThis.Event("select", { bubbles: true }));
  });
  await page
    .getByRole("toolbar", { name: "Marca-texto" })
    .getByRole("button", { name: "Regra" })
    .click();
  await expect(
    page.locator('[data-lei-artigo="cc.1804.v1"] mark.grifo-regra'),
  ).toHaveText("desde a abertura da sucessão");
  const tarjas = page.locator("[data-lei-artigo] button.oclusao-tarja");
  await expect(tarjas).toHaveCount(0);
  await botao(page, "Ocultar").click();
  await expect(botao(page, "Mostrar")).toHaveAttribute("aria-pressed", "true");
  const tarja = tarjas.first();
  await expect(tarja).toBeVisible();
  await expect(tarja).toHaveAttribute("aria-pressed", "false");
  await tarja.click();
  await expect(tarja).toHaveAttribute("aria-pressed", "true");
  await expect(tarja).toHaveClass(/oclusao-revelada/);
  await tarja.press("Enter");
  await expect(tarja).toHaveAttribute("aria-pressed", "false");
  await botao(page, "Mostrar").click();
  await expect(tarjas).toHaveCount(0);
});

test.describe("toque", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 800 } });

  test("V18: a travessia por toque mantém as ações à vista", async ({
    page,
  }) => {
    await abrirCapituloIV(page, { toque: true });
    await focarPrimeiro(page, { toque: true });
    for (let n = 1; n <= 9; n++) {
      await expect(botao(page, "Entendi, próximo")).toBeInViewport();
      await botao(page, "Entendi, próximo").tap();
      // Um segundo toque seguido no mesmo ponto não conta: o app o ignora.
      await page.waitForTimeout(450);
      await expect(posicao(page)).toContainText(`artigo ${n + 1} de 10`);
    }
    await expect(posicao(page)).toContainText(
      "CC, art. 1.813 · artigo 10 de 10",
    );
    const alvo = await botao(page, "Entendi, próximo").boundingBox();
    expect(alvo.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe("tela larga", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("V18 (R03): o índice traz a grade de capítulos e o capítulo traz o trilho do código", async ({
    page,
  }) => {
    await abrirSucessoes(page);
    const cartoesDoIndice = page.locator(".indice .indice-cartao");
    await expect(cartoesDoIndice).toHaveCount(39);
    // Grade: os cartões formam mais de uma coluna, cada um com a barra fina.
    const caixas = await cartoesDoIndice.evaluateAll((els) =>
      els.map((e) => e.getBoundingClientRect()),
    );
    expect(new Set(caixas.map((c) => Math.round(c.left))).size).toBeGreaterThan(
      1,
    );
    await expect(page.locator(".indice-topo progress")).toHaveCount(1);
    await expect(page.locator(".indice-cartao progress")).toHaveCount(39);
    // Caso pronto onde o capítulo já tem caso; nenhum hub nem seletor de modos.
    await expect(
      page.getByRole("button", { name: /Da Aceitação e Renúncia da Herança/ }),
    ).toContainText("Caso pronto");
    await expect(
      page.getByRole("button", { name: /Da Herança Jacente/ }),
    ).toContainText("Caso em breve");
    await expect(
      page.getByRole("group", { name: "Como percorrer a lei" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Ferramentas complementares" }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Da Vocação Hereditária/ }).click();
    const trilho = page.locator(".lei-estrutura");
    await expect(
      trilho.getByRole("button", { name: /Da Vocação Hereditária/ }),
    ).toHaveAttribute("aria-current", "true");
    await trilho.getByRole("button", { name: /Da Herança Jacente/ }).click();
    await expect(barra(page)).toContainText(
      "Capítulo VI · arts. 1.819 a 1.823",
    );
    // Um artigo por vez (R04), com os chips numa só linha.
    await expect(cartoes(page)).toHaveCount(1);
    const topos = await page
      .locator(".capitulo-chip")
      .evaluateAll((els) =>
        els.map((e) => Math.round(e.getBoundingClientRect().top)),
      );
    expect(topos.length).toBe(5);
    expect(new Set(topos).size).toBe(1);
  });
});

test("V19: links antigos, busca e Ctrl+K continuam funcionando", async ({
  page,
}) => {
  await page.goto("/#/lei/civil.sucessoes.indignidade?artigo=cc.1815.v1");
  // O endereço antigo da unidade abre a leitura da unidade, sem botão próprio.
  await expect(page.locator(".lei")).toHaveAttribute("data-modo", "unidade");
  await expect(botao(page, "Por unidade")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "CC, art. 1.815", exact: true }),
  ).toBeVisible();
  await expect(page.locator("[data-lei-passo]")).toHaveCount(0);

  await page.goto("/#/lei/civil.sucessoes.indignidade");
  await expect(page.locator(".lei-estrutura")).toContainText(
    "Unidades de estudo",
  );

  await page.keyboard.press("Control+K");
  const paleta = page.getByRole("dialog", { name: "Paleta de comandos" });
  await expect(paleta).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("searchbox").first().fill("herança jacente");
  await expect(page.locator(".lei-resultados")).toBeVisible();
});
