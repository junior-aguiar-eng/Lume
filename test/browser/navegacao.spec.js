import { expect, test } from "@playwright/test";
import { avaliar } from "../../src/dominio/revisao.js";
import { lerBanco, semearLegado } from "./banco.js";
import { abrirLivroDe } from "./estrutura.js";

const piloto = "civil.sucessoes.aceitacao-renuncia";
const amostra = "civil.sucessoes.credores";
const botao = (page, name) => page.getByRole("button", { name, exact: true });
const busca = (page) =>
  page.getByRole("searchbox", { name: "Buscar instituto ou artigo" });
const previa = (page, id) =>
  page.locator(".acervo-previa[data-unidade='" + id + "']");

test("primeiro acesso mostra as linhas de Hoje e chega à Lei só pelo teclado (R02)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  // Sem leitura nem sessão, não há "Continuar lendo"; Hoje oferece as linhas.
  await expect(
    page.getByRole("heading", { name: "Continuar lendo" }),
  ).toHaveCount(0);
  const revisar = page.getByRole("button", { name: /^Para revisar/ });
  const iniciar = page.getByRole("button", {
    name: /^Escolher o que estudar/,
  });
  await expect(revisar).toBeVisible();
  await expect(iniciar).toBeVisible();
  const estado = (await lerBanco(page)).estado;
  expect(estado.historico).toEqual([]);
  expect(estado.cards).toEqual({});
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Pular para o conteúdo" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(revisar).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(iniciar).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/lei$/);
  await expect(
    page.getByRole("heading", { name: "Lei", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Hoje", exact: true }),
  ).toBeVisible();
  // As linhas de Hoje não dependem de ser o primeiro acesso.
  await expect(iniciar).toBeVisible();
});

test("busca de Hoje encontra os diplomas e preserva consulta e seleção no histórico", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Hoje", exact: true }),
  ).toBeVisible();
  await busca(page).fill("1813");
  await busca(page).press("Enter");
  await expect(busca(page)).toHaveValue("1813");
  await page.locator('[data-a="selecionar/' + piloto + '"]').click();
  await expect(page).toHaveURL(/#\/lei\/civil\.sucessoes\.aceitacao-renuncia$/);
  // A demonstração inclui os 4 itens pendentes de conferência.
  for (const texto of ["5 seções", "19 perguntas", "4 casos"]) {
    await expect(previa(page, piloto)).toContainText(texto);
  }
  // A Lei não traz remissões à fonte: o texto legal fica no centro.
  await expect(previa(page, piloto).locator(".fontes-unidade")).toHaveCount(0);
  await expect(page.locator(".lei")).not.toContainText(/fonte oficial/i);
  await expect(page.locator(".lei")).not.toContainText(/Conferido em/);
  await expect(
    page.locator(".lei").getByText("Dispositivos e fontes"),
  ).toHaveCount(0);
  await page.locator('[data-a="selecionar/' + amostra + '"]').click();
  await expect(previa(page, amostra)).toBeVisible();
  await botao(page, "Progresso").click();
  await page.goBack();
  await expect(previa(page, amostra)).toBeVisible();
  await expect(busca(page)).toHaveValue("1813");
  await page.reload();
  await expect(previa(page, amostra)).toBeVisible();
  await expect(busca(page)).toHaveValue("1813");
  await page.goBack();
  await expect(previa(page, piloto)).toBeVisible();
  await page.goForward();
  await expect(previa(page, amostra)).toBeVisible();
  await botao(page, "Iniciar leitura").click();
  await expect(page).toHaveURL(/#\/sessao$/);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "O que o credor pode pedir?" }),
  ).toBeVisible();
  await page.goBack();
  await expect(previa(page, amostra)).toBeVisible();
});

test("estrutura troca diploma e capítulo, e URL inválida permite voltar à Lei", async ({
  page,
}) => {
  await page.goto("/#/lei/" + piloto);
  const estrutura = page.getByRole("navigation", { name: "Estrutura da lei" });
  const capitulo = (name) =>
    page.getByRole("heading", { level: 2, name, exact: true });
  await expect(capitulo("Disposições Gerais")).toBeVisible();
  await expect(page.locator(".lei")).toHaveAttribute("data-modo", "unidade");
  // Da leitura da unidade à Lei seca completa (R03: sem seletor de modos).
  await botao(page, "Ver na estrutura do CC").click();
  await expect(page.locator(".lei")).toHaveAttribute("data-modo", "diploma");
  await expect(botao(page, "‹ Índice da lei seca")).toBeFocused();
  await estrutura
    .getByLabel("Diploma")
    .selectOption({ label: "CPC · Código de Processo Civil" });
  await expect(estrutura.getByLabel("Diploma")).toBeFocused();
  await expect(
    estrutura.getByRole("heading", { name: "Código de Processo Civil" }),
  ).toBeVisible();
  const pagamento = estrutura.getByRole("button", {
    name: /Do Pagamento das Dívidas/,
  });
  await abrirLivroDe(estrutura, /Do Pagamento das Dívidas/);
  await pagamento.click();
  await expect(capitulo("Do Pagamento das Dívidas")).toBeFocused();
  await expect(pagamento).toHaveAttribute("aria-current", "location");
  await expect(
    page.getByRole("complementary", { name: "CPC, art. 642" }),
  ).toBeVisible();
  await page.goBack();
  // O CPC abre no seu primeiro artigo, o art. 1º, agora que o código vem inteiro.
  await expect(
    page.getByRole("complementary", { name: "CPC, art. 1º" }),
  ).toBeVisible();
  await page.goBack();
  await expect(capitulo("Disposições Gerais")).toBeVisible();
  await expect(previa(page, piloto)).toBeVisible();
  await page.goForward();
  await page.goForward();
  await expect(capitulo("Do Pagamento das Dívidas")).toBeVisible();
  await page.goto("/#/rota-desconhecida");
  await page
    .locator("main")
    .getByRole("button", { name: "Abrir a Lei" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Lei", exact: true }),
  ).toBeVisible();
});

test("tema acompanha o sistema e a escolha manual em Ajustes persiste após recarga (R01)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  // Sem botão fixo de tema: a escolha fica em Ajustes.
  await expect(page.locator("#alternar-tema")).toHaveCount(0);
  const html = page.locator("html");
  const fundo = () =>
    html.evaluate((el) => globalThis.getComputedStyle(el).backgroundColor);
  const fundoEscuro = await fundo();
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(fundo).not.toBe(fundoEscuro);
  const ajustes = page.getByRole("dialog", { name: "Ajustes" });
  const escolher = async (nome) => {
    await botao(page, "Ajustes").click();
    await ajustes.getByRole("radio", { name: nome }).check();
    await ajustes.getByRole("button", { name: "Fechar" }).click();
    await expect(ajustes).toBeHidden();
  };
  await botao(page, "Ajustes").click();
  await expect(
    ajustes.getByRole("radio", { name: "Do sistema" }),
  ).toBeChecked();
  await ajustes.getByRole("button", { name: "Fechar" }).click();
  // Ao fechar, o foco volta para a entrada de Ajustes.
  await expect(botao(page, "Ajustes")).toBeFocused();
  await escolher("Escuro");
  await expect(html).toHaveAttribute("data-tema", "escuro");
  await page.reload();
  await expect(html).toHaveAttribute("data-tema", "escuro");
  await botao(page, "Lei").click();
  await escolher("Claro");
  await expect(html).toHaveAttribute("data-tema", "claro");
  await escolher("Do sistema");
  await expect(html).not.toHaveAttribute("data-tema", /./);
});

test("Hoje prioriza a rodada interrompida e informa posição e unidades reais", async ({
  page,
}) => {
  const ids = ["renuncia.autorizacao", piloto + ".transmissao"];
  const anterior = new Date("2027-03-01T12:00:00Z"),
    cards = {},
    historico = [];
  for (const id of ids) {
    const { card, revlog } = await avaliar(null, 1, anterior);
    cards[id] = card;
    historico.push({ id, revisao: false, registro: revlog });
  }
  await semearLegado(page, { cards, historico, casos: [] });
  await page.clock.setFixedTime(
    new Date(Math.max(...Object.values(cards).map((c) => +c.dueAt))),
  );
  await page.goto("/");
  const linha = page.getByRole("button", { name: /^Para revisar/ });
  await expect(linha).toContainText("Na fila: 2 perguntas");
  await expect(linha).toContainText("2 itens");
  await linha.click();
  await botao(page, "Revelar resposta").click();
  await botao(page, "Acertei").click();
  await expect(
    page.getByRole("heading", { name: "Item 2 de 2" }),
  ).toBeVisible();
  // A rodada fica em Revisar; a navegação principal continua disponível.
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("button", { name: "Hoje" })
    .click();
  const retomar = page.getByRole("button", { name: /^Retomar revisão/ });
  await expect(retomar).toBeVisible();
  await expect(retomar).toContainText(/2 de 2/);
  await expect(page.getByRole("button", { name: /^Para revisar/ })).toHaveCount(
    0,
  );
  await retomar.click();
  await botao(page, "Revelar resposta").click();
  await botao(page, "Acertei").click();
  await botao(page, "Voltar para Hoje").click();
  await expect(
    page.getByRole("button", { name: /^Para revisar/ }),
  ).toContainText("Em dia");
  await expect(page.locator("main time").first()).toBeVisible();
});

test("Hoje e Lei cabem de 320 a 1920 px com controles alcançáveis", async ({
  page,
}) => {
  for (const width of [320, 390, 768, 1366, 1920]) {
    await page.setViewportSize({ width, height: 820 });
    for (const caminho of ["/#/hoje", "/#/lei/" + piloto]) {
      await page.goto(caminho);
      await expect(
        page.getByRole("heading", {
          name: caminho.includes("lei") ? "Lei" : "Hoje",
          exact: true,
        }),
      ).toBeVisible();
      await page.evaluate(() =>
        globalThis.document.fonts.ready.then(() => true),
      );
      const dim = await page.evaluate(() => ({
        visivel: globalThis.document.documentElement.clientWidth,
        conteudo: globalThis.document.documentElement.scrollWidth,
      }));
      expect(dim.conteudo, caminho + " em " + width + "px").toBeLessThanOrEqual(
        dim.visivel + 1,
      );
      for (const controle of [
        botao(page, "Hoje"),
        botao(page, "Lei"),
        botao(page, "Revisar"),
        botao(page, "Progresso"),
        busca(page),
      ]) {
        await expect(controle).toBeVisible();
        const caixa = await controle.boundingBox();
        expect(caixa.x, caminho + " em " + width + "px").toBeGreaterThanOrEqual(
          -1,
        );
        expect(
          caixa.x + caixa.width,
          caminho + " em " + width + "px",
        ).toBeLessThanOrEqual(width + 1);
      }
      if (width <= 640) {
        // No celular, a navegação fica embaixo, na largura toda (R01, D40).
        const barra = await page
          .getByRole("navigation", { name: "Navegação principal" })
          .boundingBox();
        expect(barra.y + barra.height).toBeCloseTo(820, 0);
        expect(barra.x).toBeCloseTo(0, 0);
        expect(barra.width).toBeCloseTo(width, 0);
      }
      if (caminho.includes("lei")) {
        await botao(page, "Ver na estrutura do CC").click();
        await page
          .getByLabel("Diploma")
          .selectOption({ label: "CPC · Código de Processo Civil" });
        await expect(
          page.getByRole("complementary", { name: "CPC, art. 1º" }),
        ).toBeVisible();
        await botao(page, "Progresso").click();
        await expect(
          page.getByRole("heading", { name: "Progresso", exact: true }),
        ).toBeVisible();
      }
    }
  }
});

test("Voltar distingue duas sessões com a mesma rota e conserva as posições", async ({
  page,
}) => {
  // A leitura da unidade só abre pelo endereço antigo (D39).
  await page.goto("/#/lei/" + piloto);
  const selecionar = (id) =>
    page.locator('[data-a="selecionar/' + id + '"]').click();
  await selecionar(piloto);
  await expect(page).toHaveURL(/#\/lei\/civil\.sucessoes\.aceitacao-renuncia$/);
  const tamanho = await page.evaluate(() => globalThis.history.length);
  await selecionar(piloto);
  expect(await page.evaluate(() => globalThis.history.length)).toBe(tamanho);
  await botao(page, "Iniciar leitura").click();
  await botao(page, "Perguntas da seção").click();
  await botao(page, "Revelar resposta").click();
  await botao(page, "Acertei").click();
  await expect(
    page.getByRole("heading", { name: "Como o herdeiro manifesta a escolha" }),
  ).toBeVisible();
  await botao(page, "Salvar e sair").click();
  await botao(page, "Lei").click();
  await selecionar(amostra);
  await botao(page, "Iniciar leitura").click();
  await expect(
    page.getByRole("heading", { name: "O que o credor pode pedir?" }),
  ).toBeVisible();
  await page.goBack();
  await expect(previa(page, amostra)).toBeVisible();
  await page.goBack();
  await expect(previa(page, piloto)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#\/hoje$/);
  await page.goBack();
  await expect(page).toHaveURL(/#\/sessao$/);
  await expect(
    page.getByRole("heading", { name: "Como o herdeiro manifesta a escolha" }),
  ).toBeVisible();
  const { estado } = await lerBanco(page);
  expect(estado.sessao.unidadeId).toBe(piloto);
  expect(estado.sessoesGuardadas.map((s) => s.unidadeId)).toContain(amostra);
});

test("rota antiga do Acervo chega à Lei com a seleção e o retorno preservados (A29)", async ({
  page,
}) => {
  await page.goto("/#/hoje");
  await page.goto("/#/acervo/" + amostra);
  await expect(page).toHaveURL(/#\/lei\/civil\.sucessoes\.credores$/);
  await expect(
    page.getByRole("heading", { name: "Lei", exact: true }),
  ).toBeVisible();
  await expect(previa(page, amostra)).toBeVisible();
  await expect(botao(page, "Lei")).toHaveAttribute("aria-current", "page");
  await botao(page, "Progresso").click();
  await page.goBack();
  await expect(page).toHaveURL(/#\/lei\/civil\.sucessoes\.credores$/);
  await expect(previa(page, amostra)).toBeVisible();
  // A troca de endereço não cria entrada: Voltar sai da Lei para Hoje.
  await page.goBack();
  await expect(page).toHaveURL(/#\/hoje$/);
  await page.goto("/#/acervo");
  await expect(page).toHaveURL(/#\/lei$/);
  await expect(
    page.getByRole("heading", { name: "Lei", exact: true }),
  ).toBeVisible();
  await page.goto("/#/acervo/tema.inexistente");
  await expect(
    page.getByRole("heading", { name: "Página indisponível" }),
  ).toBeVisible();
});

test("cabeçalho conta pendentes, oferece Revisar agora e leva a busca à Lei", async ({
  page,
}) => {
  const ids = ["renuncia.autorizacao", piloto + ".transmissao"];
  const anterior = new Date("2027-03-01T12:00:00Z"),
    cards = {},
    historico = [];
  for (const id of ids) {
    const { card, revlog } = await avaliar(null, 1, anterior);
    cards[id] = card;
    historico.push({ id, revisao: false, registro: revlog });
  }
  await semearLegado(page, { cards, historico, casos: [] });
  await page.clock.setFixedTime(
    new Date(Math.max(...Object.values(cards).map((c) => +c.dueAt))),
  );
  await page.goto("/#/progresso");
  const cabecalho = page.locator("header");
  const revisar = cabecalho.getByRole("button", {
    name: "Revisar 2 pendentes",
  });
  await expect(revisar).toBeVisible();
  await revisar.click();
  await expect(page).toHaveURL(/#\/revisar$/);
  await expect(
    page.getByRole("heading", { name: "Revisar", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "2 perguntas para revisar agora" }),
  ).toBeVisible();
  await expect(botao(page, "Revisar agora")).toHaveCount(0);

  await botao(page, "Lei").click();
  await botao(page, "Revisar agora").click();
  await expect(
    page.getByRole("heading", { name: "Item 1 de 2" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/#\/revisar$/);
  // A rodada acontece em Revisar, com a navegação e a busca do cabeçalho.
  await expect(cabecalho.getByRole("search")).toBeVisible();
  await expect(botao(page, "Revisar agora")).toBeHidden();
  await botao(page, "Revelar resposta").click();
  await botao(page, "Acertei").click();
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("button", { name: "Hoje" })
    .click();
  await expect(
    cabecalho.getByRole("button", { name: "Revisar 1 pendente" }),
  ).toBeVisible();
  // Com a rodada aberta, a retomada fica em Hoje e em Revisar.
  await expect(botao(page, "Revisar agora")).toBeHidden();
  await expect(
    page.getByRole("button", { name: /^Retomar revisão/ }),
  ).toBeVisible();
  await page.locator("main").click({ position: { x: 1, y: 1 } });
  await page.keyboard.press("/");
  await expect(busca(page)).toBeFocused();
  await page.keyboard.type("1813");
  await expect(page).toHaveURL(/#\/hoje$/);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/lei$/);
  await expect(previa(page, piloto)).toBeVisible();
  await expect(busca(page)).toHaveValue("1813");
  await busca(page).fill("Proteção dos credores na renúncia à herança");
  await expect(previa(page, amostra)).toBeVisible();
  await botao(page, "Hoje").click();
  await expect(busca(page)).toHaveValue("");
  await page.goBack();
  await expect(busca(page)).toHaveValue(
    "Proteção dos credores na renúncia à herança",
  );
});
