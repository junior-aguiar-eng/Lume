import { expect, test } from "@playwright/test";
import { lerBanco } from "./banco.js";
import { abrirSucessoes } from "./indice.js";

test.use({ timezoneId: "America/Fortaleza" });
const botao = (page, nome) =>
  page.getByRole("button", { name: nome, exact: true });

test("a degustação do primeiro acesso não grava nada no histórico (A35)", async ({
  page,
}) => {
  await page.goto("/");
  const caixa = page.locator("[data-degustacao]");
  await expect(caixa).toContainText("nada do que você marcar aqui é salvo");
  await botao(page, "Revelar resposta na amostra").click();
  await expect(caixa.getByRole("heading", { name: "Como foi?" })).toBeVisible();
  await botao(page, "Acertei").click();
  await expect(caixa.getByRole("status")).toContainText("voltaria em");
  await expect(caixa).toContainText("Nada foi salvo");
  const { estado } = await lerBanco(page);
  expect(estado.historico).toEqual([]);
  expect(estado.cards).toEqual({});
  await botao(page, "Ver de novo").click();
  await expect(botao(page, "Revelar resposta na amostra")).toBeVisible();
});

test("Ajustes trocam o tamanho do texto da lei entre P, M e G e guardam a escolha (A35, R01)", async ({
  page,
}) => {
  await page.goto(
    "/#/lei/civil.sucessoes.aceitacao-renuncia?artigo=cc.1796.v1",
  );
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  // Não há botão fixo de letra no cabeçalho: a escolha fica em Ajustes.
  await expect(page.locator("#alternar-fonte")).toHaveCount(0);
  const escolher = async (nome) => {
    await page.getByRole("button", { name: "Ajustes" }).click();
    const dialogo = page.getByRole("dialog", { name: "Ajustes" });
    await dialogo.getByRole("radio", { name: nome }).check();
    await dialogo.getByRole("button", { name: "Fechar" }).click();
    await expect(dialogo).toBeHidden();
  };
  const texto = page.locator(".norma-integral, .texto-legal").first();
  // Um re-render pode trocar o nó entre a resolução e a leitura: um nó solto
  // não tem estilo calculado, então a leitura repete até obter um número.
  const tamanho = async () => {
    let valor = NaN;
    await expect(async () => {
      valor = parseFloat(
        await texto.evaluate((el) => globalThis.getComputedStyle(el).fontSize),
      );
      expect(Number.isFinite(valor)).toBe(true);
    }).toPass();
    return valor;
  };
  const medio = await tamanho();
  await escolher("Grande");
  await expect(page.locator("html")).toHaveAttribute("data-fonte", "g");
  expect(await tamanho()).toBeGreaterThan(medio);
  await escolher("Pequeno");
  await expect(page.locator("html")).toHaveAttribute("data-fonte", "p");
  expect(await tamanho()).toBeLessThan(medio);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-fonte", "p");
  await page.getByRole("button", { name: "Ajustes" }).click();
  await expect(
    page.getByRole("dialog").getByRole("radio", { name: "Pequeno" }),
  ).toBeChecked();
  await page.keyboard.press("Escape");
  await escolher("Médio");
  await expect(page.locator("html")).not.toHaveAttribute("data-fonte", /./);
  expect(await tamanho()).toBeCloseTo(medio, 1);
});

test("Ctrl+K abre a paleta, filtra sem acento e leva à área escolhida (A35)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Control+K");
  const paleta = page.getByRole("dialog", { name: "Paleta de comandos" });
  await expect(paleta).toBeVisible();
  await expect(paleta.getByRole("searchbox")).toBeFocused();
  await paleta.getByRole("searchbox").fill("progresso");
  await page.keyboard.press("Enter");
  await expect(paleta).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Progresso");
  // Abre uma unidade pelo teclado, com a seta para baixo.
  await page.keyboard.press("Control+K");
  await paleta.getByRole("searchbox").fill("renuncia");
  await page.keyboard.press("ArrowDown");
  await expect(paleta.getByRole("button").first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lei");
  // A unidade escolhida abre destacada entre as sessões do instituto (D39).
  await expect(
    page.locator("[data-sessao-destaque] [data-unidade]"),
  ).toBeVisible();
  await page.keyboard.press("Control+K");
  await page.keyboard.press("Escape");
  await expect(paleta).toBeHidden();
});

test("o caderno da unidade baixa como documento completo (A35)", async ({
  page,
}) => {
  await page.goto("/#/lei/civil.sucessoes.credores");
  const download = page.waitForEvent("download");
  await botao(page, "Baixar caderno").click();
  const arquivo = await download;
  expect(arquivo.suggestedFilename()).toBe(
    "caderno-civil.sucessoes.credores.html",
  );
  const caminho = await arquivo.path();
  const { readFileSync } = await import("node:fs");
  const conteudo = readFileSync(caminho, "utf8");
  expect(conteudo).toContain("Caderno de revisão");
  expect(conteudo).toContain("Gabarito");
});

test("a retenção-alvo é preferência do aparelho e não reescreve o histórico (A35)", async ({
  page,
}) => {
  // A retenção-alvo fica em Ajustes desde a R09.
  const abrirAjustes = () => botao(page, "Ajustes").click();
  await page.goto("/#/progresso");
  await abrirAjustes();
  const controle = page.getByRole("slider", { name: "Retenção-alvo" });
  await expect(controle).toHaveValue("90");
  await controle.fill("95");
  await expect(page.locator("output")).toContainText("95%");
  await expect(botao(page, "Voltar para 90%")).toBeVisible();
  await page.reload();
  await abrirAjustes();
  await expect(page.getByRole("slider", { name: "Retenção-alvo" })).toHaveValue(
    "95",
  );
  // A preferência não entra no progresso salvo.
  const { estado } = await lerBanco(page);
  expect(JSON.stringify(estado)).not.toContain("retencao-alvo");
  await botao(page, "Voltar para 90%").click();
  await expect(page.getByRole("slider", { name: "Retenção-alvo" })).toHaveValue(
    "90",
  );
});

test("modais contêm Tab/Shift+Tab e restauram o foco no acionador ao fechar com Esc (A44)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  const acionador = page.getByRole("button", {
    name: "Progresso",
    exact: true,
  });
  await acionador.focus();
  await expect(acionador).toBeFocused();

  await page.keyboard.press("Control+K");
  const paleta = page.getByRole("dialog", { name: "Paleta de comandos" });
  await expect(paleta).toBeVisible();
  await expect(paleta.getByRole("searchbox")).toBeFocused();

  // Tab e Shift+Tab nunca escapam do diálogo modal.
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    const dentro = await paleta.evaluate((d) =>
      d.contains(d.ownerDocument.activeElement),
    );
    expect(dentro).toBe(true);
  }
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Shift+Tab");
    const dentro = await paleta.evaluate((d) =>
      d.contains(d.ownerDocument.activeElement),
    );
    expect(dentro).toBe(true);
  }

  // Esc fecha e devolve o foco ao botão que estava focado antes de abrir.
  await page.keyboard.press("Escape");
  await expect(paleta).toBeHidden();
  await expect(acionador).toBeFocused();
});

test("zero rolagem horizontal em 320 px e 390 px nas quatro áreas e na sessão (A44)", async ({
  page,
}) => {
  for (const largura of [320, 390]) {
    await page.setViewportSize({ width: largura, height: 844 });
    for (const rota of [
      "/",
      "/#/lei/civil.sucessoes.aceitacao-renuncia?artigo=cc.1796.v1",
      "/#/revisar",
      "/#/progresso",
    ]) {
      await page.goto(rota);
      await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
      const scroll = await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth,
      );
      expect(scroll, `${rota} @ ${largura}px`).toBeLessThanOrEqual(largura);
    }
  }
});

test("E02: paleta restaura foco em tema/fonte, alvos do Progresso têm >= 24px, Lei sem ID duplicado e caso do mapa mantém solução aberta", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  const acionador = page.getByRole("button", {
    name: "Progresso",
    exact: true,
  });
  await acionador.focus();
  await page.keyboard.press("Control+K");
  const paleta = page.getByRole("dialog", { name: "Paleta de comandos" });
  await paleta.getByRole("searchbox").fill("tema");
  await page.keyboard.press("Enter");
  await expect(paleta).toBeHidden();
  await expect(acionador).toBeFocused();

  // Progresso: todo alvo tátil tem >= 24px (WCAG 2.5.8).
  await acionador.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Progresso");
  for (const alvo of await page.locator("main button").all()) {
    const caixa = await alvo.boundingBox();
    if (!caixa) continue;
    expect(caixa.width).toBeGreaterThanOrEqual(24);
    expect(caixa.height).toBeGreaterThanOrEqual(24);
  }

  // Lei seca completa em artigo compartilhado (cc.1811.v1): nenhum ID duplicado.
  await page.goto("/#/lei?artigo=cc.1811.v1");
  await expect(page.locator(".lei")).toHaveAttribute("data-modo", "diploma");
  const idsDuplicados = await page.evaluate(() => {
    const vistos = new Set();
    const repetidos = [];
    for (const el of globalThis.document.querySelectorAll("[id]")) {
      if (vistos.has(el.id)) repetidos.push(el.id);
      vistos.add(el.id);
    }
    return repetidos;
  });
  expect(idsDuplicados).toEqual([]);

  // Mapa do instituto: avaliar caso integrado mantém <details> aberto e confirma status.
  await abrirSucessoes(page);
  await page
    .getByRole("button", { name: /^Casos que cruzam capítulos/ })
    .click();
  const solucao = page.locator("[data-solucao-caso]").first();
  await solucao.locator("summary").click();
  await expect(solucao).toHaveAttribute("open", "");
  await solucao.getByRole("button", { name: "Acertei tudo" }).click();
  await expect(solucao).toHaveAttribute("open", "");
  await expect(solucao.locator(".mapa-caso-status")).toBeVisible();
});
