import { expect, test } from "@playwright/test";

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

const busca = (page) => page.getByRole("searchbox", { name: "Buscar na lei" });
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
    await expect(resultados.getByRole("button")).toHaveCount(1);
    const achado = resultados.getByRole("button", {
      name: new RegExp(`^${sigla} Art\\. ${artigo.replace(".", "\\.")} `),
    });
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
  await expect(painel(page, "CC, art. 1.814")).toContainText("Não estudado");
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
  await expect(p.locator(".lei-situacao")).toHaveText("Não estudado");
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
  ).toContainText("Leitura avaliada");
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
  await expect(capituloV).toContainText("Não estudado");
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
  ).toHaveText(/^Domínio \d+%$/);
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

test("a coluna da Lei abre por tema e o artigo leva à estrutura do diploma", async ({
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
  await botao(page, "Por tema").click();
  await expect(
    estrutura.getByRole("heading", { name: "Unidades de estudo" }),
  ).toBeVisible();
});
