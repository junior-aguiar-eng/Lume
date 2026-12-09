import { expect, test } from "@playwright/test";
import { abrirLivroDe } from "./estrutura.js";

const botao = (page, name) => page.getByRole("button", { name, exact: true });
const titulo = (page) => page.getByRole("heading", { level: 1 });

async function abrirExclusao(page) {
  await page.goto("/#/lei/civil.sucessoes.indignidade");
  await botao(page, "Iniciar leitura").click();
  // A seção 1 leva às suas três perguntas antes da seção 2.
  await botao(page, "Perguntas da seção").click();
  for (let i = 0; i < 3; i++) {
    await botao(page, "Revelar resposta").click();
    await botao(page, "Acertei").click();
  }
  await expect(titulo(page)).toHaveText("Como se produz a exclusão");
}

test("artigo com redação alterada mostra localização, lei de origem e conferência (A30)", async ({
  page,
}) => {
  await abrirExclusao(page);
  const artigo = page.locator("section.dispositivo").filter({
    has: page.getByRole("heading", { name: "CC, art. 1.815", exact: true }),
  });
  await expect(artigo.locator(".lei-localizacao")).toHaveText(
    "CC Livro V › Título I › Capítulo V · Dos Excluídos da Sucessão",
  );
  await expect(artigo.locator(".norma-numero")).toHaveText("Art. 1.815.");
  const linha = artigo.locator(".lei-proveniencia");
  await expect(linha).toContainText(
    "§ 2º: parágrafo acrescido pela Lei nº 13.532, de 7/12/2017.",
  );
  await expect(linha).toContainText("Conferido em 05/12/2026");
  await expect(
    linha.getByRole("link", { name: "fonte oficial" }),
  ).toHaveAttribute("href", /^https:\/\/www2\.camara\.leg\.br\//);
  const incluido = page
    .locator("section.dispositivo")
    .filter({ has: page.getByRole("heading", { name: "CC, art. 1.815-A" }) });
  await expect(incluido.locator(".lei-proveniencia")).toContainText(
    "Artigo acrescido pela Lei nº 14.661, de 23/8/2023.",
  );
  // O texto exibido continua igual ao do acervo, de onde saem os grifos.
  const texto = await artigo.locator("[data-texto-grifavel]").textContent();
  expect(texto).toContain("Art. 1.815. A exclusão do herdeiro");
  expect(texto).toContain("\n\n§ 1º O direito de demandar");
});

test("remissão abre o artigo citado com anterior e seguinte do capítulo", async ({
  page,
}) => {
  await abrirExclusao(page);
  const remissao = page
    .locator("section.dispositivo")
    .filter({ has: page.getByRole("heading", { name: "CC, art. 1.815-A" }) })
    .getByRole("link", { name: "art. 1.815", exact: true });
  await remissao.click();
  const dialogo = page.getByRole("dialog", { name: "CC, art. 1.815" });
  await expect(dialogo).toBeVisible();
  await expect(
    dialogo.getByRole("heading", { name: "CC, art. 1.815", exact: true }),
  ).toBeFocused();
  await dialogo.getByRole("button", { name: "Anterior: art. 1.814" }).click();
  const anterior = page.getByRole("dialog", { name: "CC, art. 1.814" });
  await expect(anterior).toContainText("São excluídos da sucessão");
  // O art. 1.814 abre o capítulo V: não há anterior dentro dele.
  await expect(anterior.getByRole("button", { name: /^Anterior/ })).toHaveCount(
    0,
  );
  await anterior.getByRole("button", { name: "Seguinte: art. 1.815" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(remissao).toBeFocused();
  await expect(titulo(page)).toHaveText("Como se produz a exclusão");
});

const busca = (page) =>
  page.getByRole("searchbox", { name: "Buscar instituto ou artigo" });
const painel = (page, name) => page.getByRole("complementary", { name });

test("palavra do texto legal encontra o artigo com o diploma (A31)", async ({
  page,
}) => {
  await page.goto("/#/lei");
  await expect(
    page.getByRole("navigation", { name: "Estrutura da lei" }),
  ).toBeVisible();
  for (const [termo, sigla, artigo] of [
    ["usufruto", "CC", "1.816"],
    ["óbito", "CPC", "615"],
  ]) {
    await busca(page).fill(termo);
    const resultados = page.getByRole("region", { name: /^Na lei/ });
    // Com o código inteiro, outros artigos também trazem a palavra.
    const achado = resultados.getByRole("button", {
      name: new RegExp(`^${sigla} Art\\. ${artigo.replace(".", "\\.")} `),
    });
    await expect(achado).toHaveCount(1);
    await expect(achado.locator(".diploma")).toHaveText(sigla);
    await expect(achado).toContainText(termo);
    await achado.click();
    const ref = `${sigla}, art. ${artigo}`;
    await expect(
      painel(page, ref).getByRole("heading", { name: ref }),
    ).toBeFocused();
  }
  // Ao voltar de outra área, consulta e artigo continuam.
  await botao(page, "Progresso").click();
  await page.goBack();
  await expect(busca(page)).toHaveValue("óbito");
  await expect(painel(page, "CPC, art. 615")).toBeVisible();
});

test("painel do artigo mostra situação, teste rápido e histórico sem sair da Lei", async ({
  page,
}) => {
  await page.goto("/#/lei/civil.sucessoes.indignidade");
  await expect(painel(page, "CC, art. 1.814")).toContainText("Nova");
  const capitulo = page.getByRole("region", {
    name: "Dos Excluídos da Sucessão",
  });
  await expect(capitulo.locator("article")).toHaveCount(6);
  await capitulo.getByRole("button", { name: /^Art\. 1\.815:/ }).click();
  const p = painel(page, "CC, art. 1.815");
  await expect(
    p.getByRole("heading", { name: "CC, art. 1.815" }),
  ).toBeFocused();
  // Onde está, de onde vem a redação e o que o estudante já sabe, sem abrir nada.
  await expect(p.locator(".lei-localizacao")).toHaveText(
    "CC Livro V › Título I › Capítulo V · Dos Excluídos da Sucessão",
  );
  await expect(
    capitulo.locator('[data-lei-artigo="cc.1815.v1"] .lei-proveniencia'),
  ).toContainText("pela Lei nº 13.532");
  await expect(p.locator(".lei-situacao")).toHaveText(/^Nova\s*Conferido$/);
  const teste = p.getByRole("region", { name: "Teste rápido" });
  await expect(teste.getByText("Pergunta 1 de 3")).toBeVisible();
  const resposta = teste.locator("[data-teste]:not([hidden]) details p");
  await expect(resposta).toBeHidden();
  await teste.getByText("Revelar resposta").first().click();
  await expect(resposta).toBeVisible();
  await botao(page, "Próxima pergunta").click();
  await expect(teste.getByText("Pergunta 2 de 3")).toBeFocused();
  await expect(p.getByRole("link", { name: "CC, art. 1.814" })).toBeVisible();
  await expect(p.getByRole("region", { name: "Aplique" })).toBeVisible();
  await p.getByRole("button", { name: "Entendi" }).click();
  await expect(p.getByRole("button", { name: "Entendi" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    capitulo.getByRole("button", { name: /^Art\. 1\.815:/ }),
  ).toContainText("Em estudo");
  await expect(
    p.getByRole("region", { name: "Seu histórico neste artigo" }),
  ).toContainText("Leitura do artigo Entendi");
  await page.goBack();
  await expect(painel(page, "CC, art. 1.814")).toBeVisible();
});

test("domínio aparece após a primeira recordação, nunca como 0%", async ({
  page,
}) => {
  await page.goto("/#/lei/civil.sucessoes.indignidade");
  const estrutura = page.getByRole("navigation", { name: "Estrutura da lei" });
  await botao(page, "Por diploma").click();
  const capituloV = estrutura.getByRole("button", {
    name: /Dos Excluídos da Sucessão/,
  });
  await expect(capituloV).toContainText("Nova");
  await expect(page.locator(".lei")).not.toContainText(/\b0%/);
  await botao(page, "Iniciar leitura").click();
  await botao(page, "Perguntas da seção").click();
  await botao(page, "Revelar resposta").click();
  await botao(page, "Acertei").click();
  await botao(page, "Salvar e sair").click();
  await botao(page, "Lei").click();
  await expect(capituloV).toContainText(/Domínio \d+%/);
  await expect(
    painel(page, "CC, art. 1.814").locator(".lei-situacao"),
  ).toHaveText(/^Em estudo · Domínio \d+%\s*Conferido$/);
  await expect(
    painel(page, "CC, art. 1.814").getByRole("region", {
      name: "Seu histórico neste artigo",
    }),
  ).toContainText("Acertei");
});

test("a barra contextual grifa pela função e o painel da Lei mostra a cor", async ({
  page,
}) => {
  await page.goto("/#/lei/civil.sucessoes.indignidade");
  await botao(page, "Iniciar leitura").click();
  await expect(page.locator('main[data-view="sessão"]')).toBeVisible();
  const barra = page.getByRole("toolbar", { name: "Marca-texto" });
  await expect(barra).toBeHidden();
  const texto = page.locator(
    '[data-grifos="cc.1814.v1"] [data-texto-grifavel]',
  );
  await texto.evaluate((el) => {
    const documento = el.ownerDocument;
    const arvore = documento.createTreeWalker(
      el,
      globalThis.NodeFilter.SHOW_TEXT,
    );
    for (let no = arvore.nextNode(); no; no = arvore.nextNode()) {
      const inicio = no.textContent.indexOf("herdeiros ou legatários");
      if (inicio < 0) continue;
      const intervalo = documento.createRange();
      intervalo.setStart(no, inicio);
      intervalo.setEnd(no, inicio + "herdeiros ou legatários".length);
      documento.getSelection().removeAllRanges();
      documento.getSelection().addRange(intervalo);
      return;
    }
  });
  await expect(barra).toBeVisible();
  // A barra fica junto ao trecho, dentro da janela.
  const caixa = await barra.boundingBox();
  const trecho = await texto.boundingBox();
  expect(caixa.y).toBeGreaterThan(trecho.y - caixa.height - 16);
  expect(caixa.x + caixa.width).toBeLessThanOrEqual(page.viewportSize().width);
  await barra.getByRole("button", { name: "Quem age" }).click();
  await expect(texto.locator("mark.grifo-quem")).toHaveText(
    "herdeiros ou legatários",
  );
  await expect(
    page.getByRole("status").filter({ hasText: "Grifo salvo" }),
  ).toHaveText("Grifo salvo: Quem age.");
  await botao(page, "Salvar e sair").click();
  await botao(page, "Lei").click();
  const grifos = painel(page, "CC, art. 1.814").getByRole("region", {
    name: "Grifos",
  });
  await expect(grifos.locator("mark.grifo-quem")).toHaveText(
    "herdeiros ou legatários",
  );
  await expect(grifos).toContainText("Quem age");
  await expect(
    page.locator('[data-lei-artigo="cc.1814.v1"] mark.grifo-quem'),
  ).toHaveText("herdeiros ou legatários");
});

test("vencimento na Lei atualiza cabeçalho e painel sem fechar o teste rápido e avalia retorno", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2027-02-01T12:00:00Z") });
  await page.goto("/#/lei/civil.sucessoes.indignidade");
  const capitulo = page.getByRole("region", {
    name: "Dos Excluídos da Sucessão",
  });
  await capitulo.getByRole("button", { name: /^Art\. 1\.815:/ }).click();
  await expect(page).toHaveURL(
    /#\/lei\/civil\.sucessoes\.indignidade\?artigo=cc\.1815\.v1$/,
  );
  const p = painel(page, "CC, art. 1.815");
  const detalhes = p.locator("details.teste-resposta").first();
  await detalhes.locator("summary").click();
  await expect(detalhes).toHaveJSProperty("open", true);
  await p.getByRole("button", { name: "Preciso revisar" }).click();
  await expect(page.getByRole("button", { name: /^Revisar / })).toHaveCount(0);
  await page.clock.runFor(65_000);
  await expect(
    page.getByRole("button", { name: "Revisar 1 vencido" }),
  ).toBeVisible();
  await expect(detalhes).toHaveJSProperty("open", true);
  await expect(
    capitulo.getByRole("button", { name: /^Art\. 1\.815:/ }),
  ).toContainText("Para revisar");
  await p.getByRole("button", { name: "Entendi" }).click();
  await expect(
    page.getByRole("button", { name: "Revisar 1 vencido" }),
  ).toHaveCount(0);

  // Recarga preserva o deep-link do artigo.
  await page.reload();
  await expect(painel(page, "CC, art. 1.815")).toBeVisible();
});

test("diálogo de remissão fecha no Voltar, busca 1.815-A prioriza o artigo e botão Lei mantém texto digitado", async ({
  page,
}) => {
  await page.goto("/#/hoje");
  await busca(page).fill("1.815-A");
  await botao(page, "Lei").click();
  await expect(page).toHaveURL(/#\/lei$/);
  await expect(busca(page)).toHaveValue("1.815-A");
  const resultados = page.getByRole("region", { name: /^Na lei/ });
  await expect(resultados.getByRole("button").first()).toContainText(
    "Art. 1.815-A",
  );
  await resultados.getByRole("button").first().click();
  await expect(page).toHaveURL(/#\/lei\/.*\?artigo=cc\.1815-a\.v1$/);
  const p = painel(page, "CC, art. 1.815-A");
  await p.getByRole("link", { name: "CC, art. 1.815" }).click();
  await expect(
    page.getByRole("dialog", { name: "CC, art. 1.815" }),
  ).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a coluna da Lei abre por unidade e o artigo leva à estrutura do diploma", async ({
  page,
}) => {
  await page.goto("/#/lei/civil.sucessoes.indignidade");
  const estrutura = page.getByRole("navigation", { name: "Estrutura da lei" });
  await expect(
    estrutura.getByRole("heading", { name: "Unidades de estudo" }),
  ).toBeVisible();
  await expect(
    estrutura.getByRole("button", { name: /Indignidade sucessória/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(estrutura.getByLabel("Diploma")).toHaveCount(0);
  await page.getByRole("button", { name: /^Ver na estrutura do CC/ }).click();
  await expect(estrutura.getByLabel("Diploma")).toHaveValue(/^cc\./);
  await expect(
    estrutura.getByRole("button", { name: /Dos Excluídos da Sucessão/ }),
  ).toHaveAttribute("aria-current", "location");
  await expect(
    page.getByRole("button", { name: /^Ver na estrutura do CC/ }),
  ).toHaveCount(0);
  // A unidade não é mais um modo da Lei (D39): só o endereço antigo a abre.
  await expect(botao(page, "Por unidade")).toHaveCount(0);
});

test("o painel mostra o mapa de conexões e a lista abre o artigo sem mudar a leitura", async ({
  page,
}) => {
  await page.goto("/#/lei/civil.sucessoes.indignidade?artigo=cc.1814.v1");
  const p = painel(page, "CC, art. 1.814");
  const mapa = p.getByRole("img", {
    name: /^Mapa de conexões de CC, art\. 1\.814\./,
  });
  await expect(mapa).toBeVisible();
  // O desenho é apoio visual: seus nós ficam fora da acessibilidade e do Tab.
  const nos = p.locator("g.mapa-no[data-remissao]");
  // O código inteiro chega depois da primeira tela: então as remissões do art.
  // 1.814 também alcançam o 1.962 e o 1.963.
  await expect(nos).toHaveCount(4);
  await expect(mapa.locator("a, [tabindex]")).toHaveCount(0);
  const lista = p.locator(".lei-conexoes.mapa-lista");
  await expect(
    lista.getByRole("link", { name: /CC, art\. 1\.815$/ }),
  ).toBeVisible();
  await expect(lista).toContainText("O CC, art. 1.815 cita este artigo.");
  await expect(lista).toContainText("Unidade: Indignidade sucessória");
  const abrirLink = lista.getByRole("link", { name: /CC, art\. 1\.815$/ });
  await abrirLink.scrollIntoViewIfNeeded();
  const antes = await page.evaluate(() => globalThis.scrollY);
  await abrirLink.focus();
  await page.keyboard.press("Enter");
  const dialogo = page.getByRole("dialog", { name: "CC, art. 1.815" });
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole("button", { name: "Voltar ao texto" }).click();
  await expect(dialogo).toHaveCount(0);
  await expect(abrirLink).toBeFocused();
  // A leitura continua no mesmo artigo e na mesma posição.
  await expect(page).toHaveURL(/\?artigo=cc\.1814\.v1$/);
  await expect(page.locator('[data-lei-artigo="cc.1814.v1"]')).toHaveAttribute(
    "aria-current",
    "true",
  );
  expect(await page.evaluate(() => globalThis.scrollY)).toBe(antes);
  // O nó do desenho também abre o artigo.
  await p.locator('g.mapa-no[data-remissao="cc.1815.v1"]').click();
  await expect(
    page.getByRole("dialog", { name: "CC, art. 1.815" }),
  ).toBeVisible();
});

test("a lente Mapa mostra a unidade com o estado de cada artigo e devolve ao texto", async ({
  page,
}) => {
  await page.goto("/#/lei/civil.sucessoes.indignidade");
  const lentes = page.getByRole("group", { name: "Lentes da Lei" });
  await expect(
    lentes.getByRole("button", { name: "Texto", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const capitulo = page.getByRole("region", {
    name: "Dos Excluídos da Sucessão",
  });
  await capitulo.getByRole("button", { name: /^Art\. 1\.815:/ }).click();
  await painel(page, "CC, art. 1.815")
    .getByRole("button", { name: "Entendi" })
    .click();
  await lentes.getByRole("button", { name: "Mapa", exact: true }).click();
  await expect(
    lentes.getByRole("button", { name: "Mapa", exact: true }),
  ).toBeFocused();
  await expect(
    page.getByRole("heading", {
      name: "Mapa da unidade · Indignidade sucessória",
    }),
  ).toBeVisible();
  const mapa = page.locator(".lei-mapa");
  await expect(
    mapa.getByRole("img", { name: /^Mapa da unidade Indignidade sucessória/ }),
  ).toBeVisible();
  await expect(mapa).toContainText("6 novas · 1 em estudo");
  const item = mapa
    .locator(".mapa-lista > li", {
      has: page.getByRole("link", { name: "CC, art. 1.815", exact: true }),
    })
    .first();
  await expect(item).toContainText("Em estudo");
  await expect(
    mapa
      .locator(".mapa-lista > li", {
        has: page.getByRole("link", { name: "CC, art. 1.816", exact: true }),
      })
      .first(),
  ).toContainText("Nova");
  await expect(mapa).toContainText("CC, art. 1.815 cita CC, art. 1.814.");
  // O painel mantém as conexões do artigo escolhido.
  await expect(
    painel(page, "CC, art. 1.815").getByRole("img", {
      name: /^Mapa de conexões/,
    }),
  ).toBeVisible();
  await item.getByRole("button", { name: "Abrir no texto" }).click();
  await expect(
    lentes.getByRole("button", { name: "Texto", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("region", { name: "Dos Excluídos da Sucessão" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\?artigo=cc\.1815\.v1$/);
});

test("Meus grifos agrupa por função, filtra e volta ao ponto do texto", async ({
  page,
}) => {
  await page.goto("/#/lei/civil.sucessoes.indignidade");
  await botao(page, "Iniciar leitura").click();
  await expect(page.locator('main[data-view="sessão"]')).toBeVisible();
  const texto = page.locator(
    '[data-grifos="cc.1814.v1"] [data-texto-grifavel]',
  );
  const barra = page.getByRole("toolbar", { name: "Marca-texto" });
  for (const [trecho, funcao] of [
    ["herdeiros ou legatários", "Quem age"],
    ["São excluídos da sucessão", "Regra"],
  ]) {
    await texto.evaluate((el, alvo) => {
      const documento = el.ownerDocument;
      const arvore = documento.createTreeWalker(
        el,
        globalThis.NodeFilter.SHOW_TEXT,
      );
      for (let no = arvore.nextNode(); no; no = arvore.nextNode()) {
        const inicio = no.textContent.indexOf(alvo);
        if (inicio < 0) continue;
        const intervalo = documento.createRange();
        intervalo.setStart(no, inicio);
        intervalo.setEnd(no, inicio + alvo.length);
        documento.getSelection().removeAllRanges();
        documento.getSelection().addRange(intervalo);
        return;
      }
    }, trecho);
    await expect(barra).toBeVisible();
    await barra.getByRole("button", { name: funcao }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Grifo salvo" }),
    ).toHaveText("Grifo salvo: " + funcao + ".");
  }
  await botao(page, "Salvar e sair").click();
  await botao(page, "Lei").click();
  const lentes = page.getByRole("group", { name: "Lentes da Lei" });
  await lentes.getByRole("button", { name: "Grifos", exact: true }).click();
  const visao = page.locator(".lei-meus-grifos");
  await expect(
    visao.getByRole("heading", { name: "Meus grifos" }),
  ).toBeVisible();
  await expect(visao.getByRole("status")).toHaveText("2 grifos");
  await expect(visao.getByRole("heading", { name: /^Regra/ })).toBeVisible();
  await expect(visao.getByRole("heading", { name: /^Quem age/ })).toBeVisible();
  await expect(visao.locator("mark.grifo-quem")).toHaveText(
    "herdeiros ou legatários",
  );
  // Filtrar por função mostra o que sobra e a contagem total.
  const filtro = visao.getByRole("group", { name: "Função do grifo" });
  await filtro.getByRole("button", { name: "Quem age (1)" }).click();
  await expect(
    filtro.getByRole("button", { name: "Quem age (1)" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(visao.getByRole("status")).toHaveText("1 grifo de 2");
  await expect(visao.locator("mark.grifo-regra")).toHaveCount(0);
  await visao.getByRole("button", { name: "Por artigo" }).click();
  await expect(
    visao.getByRole("heading", { name: /^CC, art\. 1\.814/ }),
  ).toBeVisible();
  // O retorno leva ao texto, no trecho marcado.
  await visao.getByRole("button", { name: /^Ver no texto/ }).click();
  await expect(
    lentes.getByRole("button", { name: "Texto", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const marca = page.locator('[data-lei-artigo="cc.1814.v1"] mark.grifo-quem');
  await expect(marca).toBeFocused();
  await expect(marca).toBeInViewport();
  // A visão sobrevive à recarga: os grifos estão no histórico salvo.
  await page.reload();
  await lentes.getByRole("button", { name: "Grifos", exact: true }).click();
  await expect(page.locator(".lei-meus-grifos").getByRole("status")).toHaveText(
    "2 grifos",
  );
});

test("a lente Unidades lista as unidades que estudam o artigo", async ({
  page,
}) => {
  await page.goto(
    "/#/lei/civil.sucessoes.aceitacao-renuncia?artigo=cc.1811.v1",
  );
  const lentes = page.getByRole("group", { name: "Lentes da Lei" });
  await lentes.getByRole("button", { name: "Unidades", exact: true }).click();
  const unidades = page.locator(".lei-unidades");
  await expect(
    unidades.getByRole("heading", {
      name: "Unidades que estudam CC, art. 1.811",
    }),
  ).toBeVisible();
  await expect(
    unidades.getByRole("heading", { name: "Aceitação e renúncia da herança" }),
  ).toBeVisible();
  await expect(
    unidades.getByRole("heading", { name: "Indignidade sucessória" }),
  ).toBeVisible();
});

test("E08/V10: Modo Oclusão na Lei oculta trechos grifados, filtra por função e revela por clique e teclado", async ({
  page,
}) => {
  const carga = Promise.withResolvers();
  await page.route(/\/assets\/CC-[\w-]+\.js$/, async (rota) => {
    await carga.promise;
    await rota.continue();
  });
  const campoGrifo = page.locator("[data-selecao-grifo]");
  const barra = page.getByRole("toolbar", { name: "Marca-texto" });
  try {
    await page.goto(
      "/#/lei/civil.sucessoes.aceitacao-renuncia?artigo=cc.1806.v1",
    );
    // A versão integral chega entre a seleção e o clique no marca-texto.
    await expect(page.locator("[data-carga]")).toBeVisible();
    await page.getByText("Grifar CC, art. 1.806 pelo teclado").click();
    await campoGrifo.evaluate((el) => {
      const alvo = "instrumento público ou termo judicial";
      const i = el.value.indexOf(alvo);
      el.focus();
      el.setSelectionRange(i, i + alvo.length);
      el.dispatchEvent(new globalThis.Event("select", { bubbles: true }));
    });
    await expect(barra).toBeVisible();
  } finally {
    carga.resolve();
  }
  await expect(page.locator("[data-carga]")).toBeHidden();
  await expect(campoGrifo).toBeFocused();
  await barra.getByRole("button", { name: "Regra" }).click();
  await expect(
    page.locator('[data-lei-artigo="cc.1806.v1"] mark.grifo-regra'),
  ).toHaveText("instrumento público ou termo judicial");

  const ativar = botao(page, "Modo oclusão");
  await expect(ativar).toHaveAttribute("aria-pressed", "false");
  await ativar.click();

  await expect(botao(page, "Sair da oclusão")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const tarja = page
    .locator('[data-lei-artigo="cc.1806.v1"] button.oclusao-tarja')
    .first();
  await expect(tarja).toBeVisible();
  await expect(tarja).toHaveAttribute("aria-pressed", "false");
  await expect(tarja).toContainText("instrumento público ou termo judicial");

  // Filtro "Prazo" não inclui grifo de "Regra"; "Todos" volta a exibir a tarja.
  const filtros = page.getByRole("group", { name: "Filtro de oclusão" });
  await filtros.getByRole("button", { name: "Prazo" }).click();
  await expect(page.locator("button.oclusao-tarja")).toHaveCount(0);
  await filtros.getByRole("button", { name: "Todos" }).click();
  await expect(tarja).toBeVisible();

  // Clique revela a tarja; Enter volta a ocultar.
  await tarja.click();
  await expect(tarja).toHaveAttribute("aria-pressed", "true");
  await expect(tarja).toHaveClass(/oclusao-revelada/);
  await tarja.press("Enter");
  await expect(tarja).toHaveAttribute("aria-pressed", "false");

  // Revelar todos / Ocultar todos funcionam em lote.
  await botao(page, "Revelar todos").click();
  await expect(tarja).toHaveAttribute("aria-pressed", "true");
  await botao(page, "Ocultar todos").click();
  await expect(tarja).toHaveAttribute("aria-pressed", "false");

  await botao(page, "Sair da oclusão").click();
  await expect(page.locator("button.oclusao-tarja")).toHaveCount(0);
});

test("E08/V10: grifo livre e nota marginal em artigo importado persistem após recarga e alimentam o Quadro", async ({
  page,
}) => {
  await page.goto("/#/lei/civil.sucessoes.indignidade");
  await botao(page, "Por diploma").click();
  const estrutura = page.getByRole("navigation", { name: "Estrutura da lei" });
  const cap1 = estrutura.getByRole("button", {
    name: /Da Personalidade e da Capacidade/,
  });
  await abrirLivroDe(estrutura, /Da Personalidade e da Capacidade/);
  await expect(cap1).toBeVisible();
  await cap1.click();

  const p = painel(page, "CC, art. 1º");
  await expect(p).toBeVisible();
  await expect(page.locator(".lei-importado")).toContainText(
    "grifado e anotado",
  );

  // Grifo livre direto na Lei (via teclado) em artigo importado da lei integral.
  await page.getByText("Grifar CC, art. 1º pelo teclado").click();
  const campoGrifo = page.locator("[data-selecao-grifo]");
  await expect(campoGrifo).toBeVisible();
  await campoGrifo.evaluate((el) => {
    const alvo = "direitos e deveres";
    const i = el.value.indexOf(alvo);
    el.focus();
    el.setSelectionRange(i, i + alvo.length);
    el.dispatchEvent(new globalThis.Event("select", { bubbles: true }));
  });
  const barra = page.getByRole("toolbar", { name: "Marca-texto" });
  await expect(barra).toBeVisible();
  await barra.getByRole("button", { name: "Prazo" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Grifo salvo" }),
  ).toHaveText("Grifo salvo: Prazo.");
  await expect(
    page.locator(".lei-artigo[aria-current='true'] mark.grifo-prazo"),
  ).toHaveText("direitos e deveres");

  // Nota marginal curta no painel do artigo importado.
  const campoNota = p.locator("#campo-nota-marginal");
  const textoNota = "Capacidade de direito vale para toda pessoa natural.";
  await campoNota.fill(textoNota);
  await expect(p.locator("[data-nota-contador]")).toHaveText(
    `${textoNota.length}/280`,
  );
  await p.getByRole("button", { name: "Salvar nota" }).click();
  await expect(p.locator("[data-status-nota]")).toHaveText(
    "Nota marginal salva.",
  );
  await expect(
    page.locator(".lei-artigo[aria-current='true'] .lei-tem-nota"),
  ).toHaveText("Com nota");

  // Recarga preserva tanto o grifo quanto a nota marginal no artigo importado.
  await page.reload();
  await expect(
    page.locator(".lei-artigo[aria-current='true'] mark.grifo-prazo"),
  ).toHaveText("direitos e deveres");
  await expect(
    painel(page, "CC, art. 1º").locator("#campo-nota-marginal"),
  ).toHaveValue(textoNota);

  // Quadro automático de Prazos, Exceções e Legitimados na lente Grifos.
  const lentes = page.getByRole("group", { name: "Lentes da Lei" });
  await lentes.getByRole("button", { name: "Grifos", exact: true }).click();
  await page
    .getByRole("button", { name: "Quadro de prazos, exceções e legitimados" })
    .click();
  const quadro = page.locator(".lei-meus-grifos");
  await expect(
    quadro.getByRole("heading", {
      name: "Quadro de prazos, exceções e legitimados",
    }),
  ).toBeVisible();
  await expect(quadro.locator(".quadro-tabela").first()).toContainText(
    "direitos e deveres",
  );
  await expect(quadro.locator(".quadro-tabela").first()).toContainText(
    "Seu grifo",
  );
  await quadro.getByRole("button", { name: "Por unidade" }).click();
  await expect(
    quadro.getByRole("button", { name: "Por unidade" }),
  ).toHaveAttribute("aria-pressed", "true");

  // Download offline do quadro.
  const esperaDownload = page.waitForEvent("download");
  await quadro.getByRole("button", { name: "Baixar quadro" }).click();
  const arquivo = await esperaDownload;
  expect(arquivo.suggestedFilename()).toBe("quadro-prazos-excecoes.html");
});
