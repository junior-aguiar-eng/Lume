import { test, expect } from "@playwright/test";
import { chaveAtual, lerBanco } from "./banco.js";

// Regressão da hospedagem em subdiretório (GitHub Pages, /Lume/): o build usa
// `--base=/Lume/` e nenhum ativo, manifesto, Service Worker ou rota pode
// escapar desse caminho.
const BASE = "/Lume/";
const DEMO = BASE + "demo/";

test("o app abre em /Lume/ sem pedir nada fora do subdiretório", async ({
  page,
}) => {
  const erros = [];
  const falhas = [];
  const fora = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  page.on("requestfailed", (p) => falhas.push(p.url()));
  page.on("response", (r) => {
    if (r.status() >= 400) falhas.push(r.status() + " " + r.url());
  });
  page.on("request", (p) => {
    const { pathname } = new globalThis.URL(p.url());
    if (!pathname.startsWith(BASE)) fora.push(pathname);
  });
  await page.goto(BASE);
  await expect(
    page.getByRole("heading", { name: "Hoje", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Lei", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Lei", exact: true }),
  ).toBeVisible();
  // O texto integral é um módulo carregado sob demanda.
  await page.goto(BASE + "#/lei?artigo=cc.2046.v1");
  await expect(page.locator("[data-lei-artigo]").last()).toContainText(
    "Art. 2.046",
  );
  await page.waitForLoadState("networkidle");
  expect(
    await page.evaluate(() => globalThis.document.fonts.check("16px Inter")),
  ).toBe(true);
  expect(erros).toEqual([]);
  expect(falhas).toEqual([]);
  expect(fora).toEqual([]);
});

test("manifesto, ícones, licenças e ativos do HTML resolvem sob /Lume/", async ({
  page,
  request,
}) => {
  await page.goto(BASE);
  const referencias = await page.evaluate(() =>
    [
      ...globalThis.document.querySelectorAll(
        "link[href], script[src], link[rel=modulepreload]",
      ),
    ].map((e) => e.getAttribute("href") ?? e.getAttribute("src")),
  );
  expect(referencias.length).toBeGreaterThan(5);
  for (const ref of referencias) {
    const caminho = new globalThis.URL(ref, page.url()).pathname;
    expect(caminho, ref).toMatch(/^\/Lume\//);
    expect((await request.get(caminho)).status(), caminho).toBe(200);
  }
  const manifesto = await (
    await request.get(BASE + "manifest.webmanifest")
  ).json();
  const base = new globalThis.URL(BASE + "manifest.webmanifest", page.url());
  expect(new globalThis.URL(manifesto.start_url, base).pathname).toBe(BASE);
  expect(new globalThis.URL(manifesto.scope, base).pathname).toBe(BASE);
  for (const icone of manifesto.icons)
    expect(
      (
        await request.get(new globalThis.URL(icone.src, base).pathname)
      ).status(),
      icone.src,
    ).toBe(200);
});

test("o Service Worker tem escopo /Lume/ e o app reabre sem rede nesse caminho", async ({
  page,
  context,
}) => {
  const erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  await page.goto(BASE);
  await expect(
    page.getByRole("heading", { name: "Hoje", exact: true }),
  ).toBeVisible();
  const escopo = await page.evaluate(async () => {
    const registro = await globalThis.navigator.serviceWorker.ready;
    if (!registro.active) throw new Error("Service Worker inativo");
    const [nome] = (await globalThis.caches.keys()).filter((n) =>
      n.startsWith("lume:%2FLume%2F:"),
    );
    const guardados = (await (await globalThis.caches.open(nome)).keys()).map(
      (r) => new globalThis.URL(r.url).pathname,
    );
    const texto = await (await globalThis.fetch("sw.js")).text();
    const esperados = JSON.parse(/const ATIVOS = (\[.*?\]);/s.exec(texto)[1]);
    if (guardados.length < esperados.length)
      throw new Error("Cache incompleto");
    if (guardados.some((c) => !c.startsWith("/Lume/")))
      throw new Error("Ativo guardado fora de /Lume/");
    return new globalThis.URL(registro.scope).pathname;
  });
  expect(escopo).toBe(BASE);

  await page.goto(BASE + "#/lei?artigo=cc.1.v1");
  await expect(page.locator("[data-lei-artigo]").first()).toBeVisible();
  await page.getByRole("button", { name: "Entendi", exact: true }).click();
  await expect
    .poll(async () =>
      Object.keys((await lerBanco(page))?.estado.revisoesArtigos ?? {}),
    )
    .toHaveLength(1);
  const antes = await lerBanco(page);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("[data-lei-artigo]").first()).toBeVisible();
  // O código inteiro, carregado sob demanda do cache sob /Lume/.
  await page.goto(BASE + "#/lei?artigo=cpc.1072.v1");
  await expect(page.locator("[data-lei-artigo]").last()).toContainText(
    "Art. 1.072",
  );
  expect(await lerBanco(page)).toEqual(antes);
  expect(erros).toEqual([]);
});

for (const [primeira, segunda] of [
  [BASE, DEMO],
  [DEMO, BASE],
]) {
  test(`as edições continuam offline após abrir ${primeira} e ${segunda}`, async ({
    page,
    context,
  }) => {
    const outra = await context.newPage();
    const edicoes = [
      [page, primeira],
      [outra, segunda],
    ];
    for (const [pagina, caminho] of edicoes) {
      await pagina.goto(caminho);
      await expect(
        pagina.getByRole("heading", { name: "Hoje", exact: true }),
      ).toBeVisible();
      await pagina.waitForFunction(
        (caminho) =>
          new globalThis.URL(
            globalThis.navigator.serviceWorker.controller?.scriptURL ??
              "about:blank",
          ).pathname ===
          caminho + "sw.js",
        caminho,
      );
    }
    await context.setOffline(true);
    for (const [pagina, caminho] of edicoes) {
      await pagina.reload();
      await pagina.goto(caminho + "#/lei?artigo=cpc.1072.v1");
      await expect(
        pagina.locator('[data-lei-artigo="cpc.1072.v1"]'),
      ).toContainText("Art. 1.072");
    }
  });
}

test("um estudo na demonstração preserva o registro de estudo na mesma origem", async ({
  page,
}) => {
  await page.goto(BASE + "#/lei?artigo=cc.1.v1");
  await page.getByRole("button", { name: "Entendi", exact: true }).click();
  await expect
    .poll(async () =>
      Object.keys((await lerBanco(page)).estado.revisoesArtigos),
    )
    .toHaveLength(1);
  const estudo = await lerBanco(page);

  await page.goto(DEMO + "#/lei/civil.sucessoes.credores");
  await page
    .getByRole("button", { name: "Iniciar leitura", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Perguntas da seção", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Revelar resposta", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Acertei com dificuldade", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (await lerBanco(page, chaveAtual, "lume-demonstracao")).estado.historico
          .length,
    )
    .toBe(1);
  expect(await lerBanco(page)).toEqual(estudo);
  expect(
    (await lerBanco(page, chaveAtual, "lume-demonstracao")).estado
      .revisoesArtigos ?? {},
  ).toEqual({});
});
