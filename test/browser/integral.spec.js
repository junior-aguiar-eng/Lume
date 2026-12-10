import { expect, test } from "@playwright/test";
import { lerBanco } from "./banco.js";

const botao = (page, name) => page.getByRole("button", { name, exact: true });
const busca = (page) =>
  page.getByRole("searchbox", { name: "Buscar instituto ou artigo" });

test("os códigos vêm inteiros, com a situação de conferência de cada artigo", async ({
  page,
}) => {
  const erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  await page.goto("/#/lei?artigo=cc.1.v1");
  const art1 = page.locator('[data-lei-artigo="cc.1.v1"]');
  await expect(art1).toContainText("Art. 1º Toda pessoa é capaz de direitos");
  await expect(art1.locator(".lei-conferencia")).toHaveText(
    "Conferência pendente",
  );
  // O artigo importado pode ser lido e grifado, mas não gera pergunta; sem o
  // teste rápido no painel (R05), o aviso fica no texto.
  const aviso = page.locator(".lei-importado").first();
  await expect(aviso).toContainText(
    "conferência com a publicação oficial está pendente",
  );
  await expect(aviso).toContainText("ainda não gera perguntas");
  const painel = page.getByRole("complementary", { name: "CC, art. 1º" });
  await expect(
    painel.getByRole("region", { name: "Teste rápido" }),
  ).toHaveCount(0);
  // O artigo conferido do acervo é informado como tal.
  await page.goto("/#/lei?artigo=cc.1814.v1");
  await expect(
    page.locator('[data-lei-artigo="cc.1814.v1"] .lei-conferencia'),
  ).toHaveText("Conferido");

  // O artigo pelo endereço abre na Lei seca completa, cujo índice agrupa os
  // capítulos por Livro.
  await expect(page.locator(".lei")).toHaveAttribute("data-modo", "diploma");
  const estrutura = page.getByRole("navigation", { name: "Estrutura da lei" });
  await expect
    .poll(() => estrutura.locator(".lei-capitulos li button").count())
    .toBeGreaterThan(300);
  await expect(
    estrutura.getByRole("heading", { name: /^Parte Especial › Livro V/ }),
  ).toBeVisible();
  // Só o Livro do artigo aberto começa aberto: a coluna não vira uma fila de
  // centenas de capítulos.
  await expect(estrutura.locator("details[open]")).toHaveCount(1);
  await expect(estrutura.locator("details[open]")).toContainText("Livro V");
  await estrutura
    .getByLabel("Diploma")
    .selectOption({ label: "CPC · Código de Processo Civil" });
  await expect(
    estrutura.getByRole("heading", { name: "Código de Processo Civil" }),
  ).toBeVisible();
  await expect
    .poll(() => estrutura.locator(".lei-capitulos li button").count())
    .toBeGreaterThan(150);

  // A busca percorre o texto inteiro e atualiza o painel junto do resultado.
  await busca(page).fill("independentemente de título e boa-fé");
  const resultados = page.getByRole("region", { name: /^Na lei/ });
  await expect(resultados).toBeVisible();
  const achado = resultados.getByRole("button", { name: /^CC Art\. 1\.238 / });
  await expect(achado).toBeVisible();
  await achado.click();
  await expect(
    page.getByRole("complementary", { name: "CC, art. 1.238" }),
  ).toBeVisible();
  await busca(page).fill("");
  await expect(resultados).toHaveCount(0);

  // A busca ampla ("cc") pagina resultados sem renderizar 2.000+ botões de uma vez.
  await busca(page).fill("cc");
  await expect(resultados).toBeVisible();
  await expect(resultados.locator("ol li")).toHaveCount(40);
  const mostrarMais = resultados.locator(".lei-mais-resultados");
  await expect(mostrarMais).toBeVisible();
  await mostrarMais.click();
  await expect(resultados.locator("ol li")).toHaveCount(80);
  await busca(page).fill("");
  await expect(resultados).toHaveCount(0);

  // Artigos lidos não conta o texto importado que ainda não entrou em estudo.
  await botao(page, "Progresso").click();
  const lidos = page
    .locator("#indicadores li")
    .filter({ hasText: "Artigos lidos" });
  await expect(lidos).toBeVisible();
  const total = Number(
    (await lidos.locator(".indicador-valor span").innerText()).replace(
      /\D/g,
      "",
    ),
  );
  expect(total).toBeLessThan(100);
  expect(erros).toEqual([]);
});

test("a rota de um artigo importado espera o texto integral", async ({
  page,
}) => {
  await page.goto("/#/lei?artigo=cpc.1072.v1");
  await expect(
    page.getByRole("complementary", { name: "CPC, art. 1.072" }),
  ).toBeVisible();
  await expect(page.locator('[data-lei-artigo="cpc.1072.v1"]')).toContainText(
    "Art. 1.072",
  );
  // Um endereço de artigo inexistente continua indisponível.
  await page.goto("/#/lei?artigo=cpc.9999.v1");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Página indisponível" }),
  ).toBeVisible();
});

// O texto integral pesa cerca de 1,7 MB. Ele não pode atrasar a abertura de
// Hoje, e precisa chegar quando a leitura, a busca ou o histórico o pedem.
test.describe("carga sob demanda do texto integral", () => {
  // Sem Service Worker, toda requisição de rede passa pelo evento da página.
  test.use({ serviceWorkers: "block" });
  const ehCodigo = (url) => /\/assets\/(CC|CPC)-[\w-]+\.js$/.test(url);
  const monitorar = (page) => {
    const vistos = [];
    page.on("request", (r) => {
      if (ehCodigo(r.url())) vistos.push(new globalThis.URL(r.url()).pathname);
    });
    return vistos;
  };

  test("Hoje abre sem baixar os códigos e a Lei os pede ao abrir", async ({
    page,
  }) => {
    const vistos = monitorar(page);
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Hoje", exact: true }),
    ).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(vistos).toEqual([]);

    await botao(page, "Lei").click();
    await expect.poll(() => vistos.length).toBe(2);
    await page.goto("/#/lei?artigo=cc.2046.v1");
    await expect(page.locator("[data-lei-artigo]").last()).toContainText(
      "Art. 2.046",
    );
  });

  test("a busca antecipa o texto ao receber o foco", async ({ page }) => {
    const vistos = monitorar(page);
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Hoje", exact: true }),
    ).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(vistos).toEqual([]);
    await busca(page).focus();
    await expect.poll(() => vistos.length).toBe(2);
  });

  test("um link direto pede só o diploma do artigo até a busca precisar dos demais", async ({
    page,
  }) => {
    const vistos = monitorar(page);
    await page.goto("/#/lei?artigo=cpc.1072.v1");
    await expect(page.locator("[data-lei-artigo]").last()).toContainText(
      "Art. 1.072",
    );
    await page.waitForLoadState("networkidle");
    expect(vistos).toEqual([expect.stringMatching(/\/assets\/CPC-/)]);
    await busca(page).fill("independentemente de título e boa-fé");
    await expect(
      page
        .getByRole("region", { name: /^Na lei/ })
        .getByRole("button", { name: /^CC Art\. 1\.238 / }),
    ).toBeVisible();
    expect(vistos).toEqual([
      expect.stringMatching(/\/assets\/CPC-/),
      expect.stringMatching(/\/assets\/CC-/),
    ]);
  });

  test("progresso com artigo só da lei integral pede o texto já em Hoje", async ({
    page,
  }) => {
    await page.goto("/#/lei?artigo=cc.1.v1");
    await expect(page.locator("[data-lei-artigo]").first()).toBeVisible();
    await botao(page, "Entendi").click();
    // Os botões já aparecem antes do clique: só o banco prova que o cartão,
    // que existe apenas na lei integral, foi gravado antes de reabrir.
    await expect
      .poll(async () =>
        Object.keys((await lerBanco(page))?.estado.revisoesArtigos ?? {}),
      )
      .toHaveLength(1);
    // Abertura nova, de um documento em branco. O que a página carregou é
    // lido do registro de recursos, que também conta o que veio do cache.
    await page.goto("about:blank");
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Hoje", exact: true }),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            globalThis.performance
              .getEntriesByType("resource")
              .filter((e) =>
                /\/assets\/(CC|CPC)-[\w-]+\.js$/.test(
                  new globalThis.URL(e.name).pathname,
                ),
              ).length,
        ),
      )
      .toBe(2);
  });
});

test("E15: o que estava ancorado ao texto antigo do art. 1.856 passa ao texto corrigido ao abrir", async ({
  page,
}) => {
  const { textosReancorados } = await import("../../src/dados/reancoragem.js");
  const { avaliarArtigo } =
    await import("../../src/dominio/revisao-artigos.js");
  const t = textosReancorados.find((x) => x.id === "cc.1856.v1");
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  const envelope = await lerBanco(page);
  const agora = new Date();
  // O registro do artigo sai do próprio domínio, ancorado ao hash antigo.
  const db = { revisoesArtigos: {} };
  const velho = {
    id: "cc.1856.v1",
    versaoTexto: t.de,
  };
  await avaliarArtigo(db, velho, "entendi", agora);
  envelope.estado.revisoesArtigos = db.revisoesArtigos;
  envelope.estado.notasMarginais = {
    "cc.1856.v1": {
      texto: "minha nota",
      versaoNormativa: "Lei nº 10.406/2002, texto atualizado",
      versaoTexto: t.de,
      atualizadaEm: agora,
    },
  };
  const { semearBanco, chaveAtual } = await import("./banco.js");
  await semearBanco(page, chaveAtual, envelope);
  await page.goto("/#/lei?artigo=cc.1856.v1");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await expect(
    page.locator('[data-lei-artigo="cc.1856.v1"]'),
  ).not.toContainText("SUBTÍTULO");
  await expect(page.locator("#campo-nota-marginal")).toHaveValue("minha nota");
  const depois = await lerBanco(page);
  expect(Object.keys(depois.estado.revisoesArtigos)).toEqual([
    "cc.1856.v1@" + t.para,
  ]);
  expect(depois.estado.notasMarginais["cc.1856.v1"].versaoTexto).toBe(t.para);
  expect(depois.revisao).toBe(envelope.revisao + 1);
});
