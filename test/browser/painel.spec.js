import { expect, test } from "@playwright/test";
import { avaliar } from "../../src/dominio/revisao.js";
import { chaveAtual, lerBanco, semearBanco } from "./banco.js";

test.use({ timezoneId: "America/Fortaleza" });
const botao = (page, nome) =>
  page.getByRole("button", { name: nome, exact: true });

test("sem histórico, Hoje e Progresso mostram as ausências sem números fictícios e sem a trilha do método (A34, R01)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await expect(
    page.getByRole("list", { name: "Trilha do método" }),
  ).toHaveCount(0);
  // Hoje (R02): a linha "Para revisar" diz que nada está agendado.
  await expect(
    page.getByRole("button", { name: /^Para revisar/ }),
  ).toContainText("Nenhuma revisão agendada");
  await expect(
    page.getByRole("heading", { name: "Próximos 7 dias" }),
  ).toHaveCount(0);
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

test("a Lei abre com o cabeçalho em linha e as colunas laterais acompanham a rolagem da página", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(
    "/#/lei/civil.sucessoes.aceitacao-renuncia?artigo=cc.1796.v1",
  );
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  const cabecalho = page.locator("header.pagina-cabecalho-linha");
  await expect(cabecalho.getByRole("heading", { level: 1 })).toHaveText("Lei");
  await expect(cabecalho.getByText("CC, art. 1.796")).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Trilha do método" }),
  ).toHaveCount(0);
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

test("Seu dia fica em Progresso e mostra o que foi feito hoje e a sequência (R02)", async ({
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
  await expect(page.getByRole("heading", { name: "Seu dia" })).toHaveCount(0);
  await page.goto("/#/progresso");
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

test("depois da 1ª unidade, Hoje fica nas linhas do protótipo e a carga com legenda fica em Progresso (A43, R02)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  const envelope = await lerBanco(page);
  const agora = new Date();
  const { card } = await avaliar(null, 3, agora);
  envelope.estado.cards["civil.sucessoes.aceitacao-renuncia.transmissao"] =
    card;
  envelope.estado.conclusoes = [
    {
      sessaoId: "concl-1",
      unidadeId: "civil.sucessoes.aceitacao-renuncia",
      revisaoEditorial: 2,
      data: agora,
    },
  ];
  await semearBanco(page, chaveAtual, envelope);
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await expect(page.locator(".hoje-reforco")).toHaveCount(0);
  await expect(page.getByText("Unidade concluída")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /^Para revisar/ }),
  ).toContainText("Próxima revisão em");
  await botao(page, "Progresso").click();
  await expect(page.locator(".carga-legenda")).toContainText(
    "Agora (já vencidos)",
  );
  await expect(page.locator(".carga-resumo")).toContainText("Total previsto:");
});

test("Lei recolhe colunas laterais no modo foco e oferece retorno contextual ao Mapa e à Sessão (A43)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(
    "/#/lei/civil.sucessoes.aceitacao-renuncia?artigo=cc.1796.v1",
  );
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await expect(page.locator(".lei-estrutura")).toBeVisible();
  await expect(page.locator(".lei-painel")).toBeVisible();

  // Modo foco recolhe ambas as colunas laterais.
  await botao(page, "Modo foco").click();
  await expect(page.locator(".lei")).toHaveAttribute("data-foco", "true");
  await expect(page.locator(".lei-estrutura")).toBeHidden();
  await expect(page.locator(".lei-painel")).toBeHidden();
  await botao(page, "Sair do modo foco").click();
  await expect(page.locator(".lei-estrutura")).toBeVisible();
  await expect(page.locator(".lei-painel")).toBeVisible();

  // Retorno contextual vindo da Sessão.
  await botao(page, "Iniciar leitura").click();
  await botao(page, "Consultar na Lei").click();
  const voltarSessao = botao(page, "← Voltar à Sessão");
  await expect(voltarSessao).toBeVisible();
  await voltarSessao.click();
  await expect(page.locator("main")).toHaveAttribute("data-view", "sessão");

  // Retorno contextual vindo do Mapa do Instituto (Etapa 3).
  await botao(page, "Consultar na Lei").click();
  const abaInstituto = botao(page, "Instituto");
  if ((await abaInstituto.count()) > 0) {
    await abaInstituto.click();
    await page
      .locator(
        '.mapa-meio[data-a="etapa-mapa/civil.sucessoes.mapa.abertura-inventario"]',
      )
      .click();
    await page.locator('.mapa-ref button[data-lente="texto"]').first().click();
    const voltarMapa = botao(page, "← Voltar ao Mapa · Etapa 3");
    await expect(voltarMapa).toBeVisible();
    await voltarMapa.click();
    await expect(page.locator(".lei-instituto")).toBeVisible();
    await expect(
      page.locator(
        '.mapa-meio[data-a="etapa-mapa/civil.sucessoes.mapa.abertura-inventario"]',
      ),
    ).toHaveAttribute("aria-pressed", "true");
  }
});

test("E07: Progresso reúne Pontos críticos com caderno offline e projeta carga até a data da prova", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  const envelope = await lerBanco(page);
  const agora = new Date();
  let card = (await avaliar(null, 3, new Date(+agora - 12 * 86400000))).card;
  for (let i = 0; i < 4; i++) {
    card = (await avaliar(card, 1, new Date(+agora - (10 - i * 2) * 86400000)))
      .card;
    card = (await avaliar(card, 3, new Date(+agora - (9 - i * 2) * 86400000)))
      .card;
  }
  envelope.estado.cards["civil.sucessoes.aceitacao-renuncia.transmissao"] =
    card;
  envelope.estado.casos.push({
    idEvento: "caso-critico-1",
    unidadeId: "civil.sucessoes.aceitacao-renuncia",
    casoId: "caso-renuncia-escritura",
    data: agora,
    acerto: false,
    fundamentacaoEsperada: [],
  });
  await semearBanco(page, chaveAtual, envelope);

  await page.goto("/#/progresso");
  await page.reload();
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");

  const blocoCriticos = page.locator("#pontos-criticos");
  await expect(blocoCriticos).toBeVisible();
  await expect(blocoCriticos.locator(".etiqueta-critico").first()).toHaveText(
    "Ponto crítico",
  );

  // Baixa o Caderno de Pontos Críticos como HTML offline.
  const download = page.waitForEvent("download");
  await botao(page, "Baixar caderno de pontos críticos").click();
  const arquivo = await download;
  expect(arquivo.suggestedFilename()).toBe("caderno-pontos-criticos.html");
  const caminho = await arquivo.path();
  const { readFileSync } = await import("node:fs");
  const conteudo = readFileSync(caminho, "utf8");
  expect(conteudo).toContain("Caderno de Pontos Críticos");
  expect(conteudo).toContain("Perguntas com mais lapsos e falhas");

  // Define data-alvo 30 dias adiante e valida projeção e persistência em localStorage.
  const futura = new Date(Date.now() + 30 * 86400000);
  const iso = [
    futura.getFullYear(),
    String(futura.getMonth() + 1).padStart(2, "0"),
    String(futura.getDate()).padStart(2, "0"),
  ].join("-");
  const blocoData = page.locator("#data-alvo");
  await blocoData.locator("#campo-data-alvo").fill(iso);
  await blocoData.locator("#campo-data-alvo").dispatchEvent("change");
  await expect(blocoData).toContainText("média de");
  await expect(blocoData.locator("[data-em-risco]")).toBeVisible();

  await page.reload();
  await expect(page.locator("#campo-data-alvo")).toHaveValue(iso);
  await botao(page, "Limpar data").click();
  await expect(page.locator("#campo-data-alvo")).toHaveValue("");
});

test("Hoje continua a leitura no artigo e abre a ferramenta em destaque (R02)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  const continuar = page.locator(".hoje-continuar");
  await expect(continuar).toHaveCount(0);
  await page.getByRole("button", { name: /^Escolher o que estudar/ }).click();
  await expect(
    page.getByRole("heading", { name: "Índice da lei seca" }),
  ).toBeFocused();
  await page
    .locator(".indice")
    .getByRole("button", { name: /Sucessões/ })
    .click();
  await page
    .getByRole("button", { name: /Disposições Gerais/ })
    .first()
    .click();
  await page.locator('[data-a^="instituto-artigo/"]').first().click();
  await page.getByRole("button", { name: /^Entendi, próximo/ }).click();
  await botao(page, "Hoje").click();
  await expect(continuar.getByRole("heading")).toHaveText("Sucessões");
  await expect(continuar).toContainText("Código Civil · art. 1.785");
  await expect(continuar).toContainText(/\d+ de \d+/);
  await botao(page, "Voltar ao artigo").click();
  await expect(page).toHaveURL(/artigo=cc\.1785\.v1/);
  await expect(page.locator("#titulo-artigo")).toBeFocused();
  await botao(page, "Hoje").click();
  await page.getByRole("button", { name: /Laboratório · Sucessões/ }).click();
  await expect(page.locator("#titulo-laboratorio")).toBeFocused();
});
