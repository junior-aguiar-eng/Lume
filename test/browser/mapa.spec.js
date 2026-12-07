import { expect, test } from "@playwright/test";
import { avaliar } from "../../src/dominio/revisao.js";
import { chaveAtual, lerBanco, semearBanco } from "./banco.js";

test.use({ timezoneId: "America/Fortaleza" });
const botao = (page, nome) =>
  page.getByRole("button", { name: nome, exact: true });
const rota = "/#/lei/civil.sucessoes.aceitacao-renuncia?artigo=cc.1796.v1";
const etapa = "civil.sucessoes.mapa.abertura-inventario";

test("o mapa do instituto abre a lei dos dois diplomas e marca o que falta cadastrar (A33)", async ({
  page,
}) => {
  await page.goto(rota);
  // A margem do texto da lei marca o artigo que tem ponte.
  await expect(page.locator(".lei-ponte").first()).toBeVisible();
  await botao(page, "Instituto").click();
  await expect(page.getByRole("note")).toContainText("Mapa em demonstração");
  const alvo = page.locator(`.mapa-meio[data-a="etapa-mapa/${etapa}"]`);
  await alvo.click();
  await expect(alvo).toHaveAttribute("aria-pressed", "true");
  // A etapa mostra o CC e o CPC lado a lado, sem texto inventado.
  const corpo = page.locator(".mapa-corpo");
  await expect(corpo.locator(".mapa-coluna")).toHaveCount(2);
  await expect(corpo).toContainText("CC, art. 1.796");
  await expect(corpo).toContainText("CPC, art. 610");
  // A lei dos dois códigos segue como estava e nada é gravado.
  const { estado } = await lerBanco(page);
  expect(estado.historico).toEqual([]);
  expect(estado.casos).toEqual([]);
});

test("o caso integrado volta na fila de Revisar com o fundamento de cada diploma (A33)", async ({
  page,
}) => {
  await page.goto(rota);
  await botao(page, "Instituto").click();
  await page.locator(`.mapa-meio[data-a="etapa-mapa/${etapa}"]`).click();
  await page.locator(".mapa-solucao summary").click();
  await botao(page, "Errei algum").click();
  await expect(page.locator(".mapa-caso-status")).toContainText(
    "fila de Revisar",
  );
  const { estado } = await lerBanco(page);
  expect(Object.keys(estado.revisoesCasos)).toHaveLength(1);
  expect(estado.casos).toHaveLength(1);
  expect(estado.casos[0]).toMatchObject({ acerto: false, revisao: false });
  // Cinco dias depois, o caso está vencido e entra na rodada.
  await page.clock.setFixedTime(new Date(Date.now() + 5 * 86400000));
  await page.goto("/#/revisar");
  await expect(page.getByText("Caso integrado").first()).toBeVisible();
  await botao(page, "Iniciar revisões").click();
  await botao(page, "Revelar solução").click();
  await expect(page.locator(".mapa-resposta").first()).toBeVisible();
  await botao(page, "Acertei tudo").click();
  await expect(
    page.getByRole("heading", { name: "Revisão concluída" }),
  ).toBeVisible();
  const depois = (await lerBanco(page)).estado;
  expect(Object.values(depois.revisoesCasos)[0].historico).toHaveLength(2);
  expect(depois.casos.at(-1)).toMatchObject({ acerto: true, revisao: true });
});

test("mapa em consulta livre abre exatamente a unidade vinculada à etapa selecionada (A42)", async ({
  page,
}) => {
  // Parte da unidade Indignidade sucessória para garantir que o vínculo não usa a unidade em foco.
  await page.goto("/#/lei/civil.sucessoes.indignidade");
  await botao(page, "Instituto").click();
  await expect(page.locator(".mapa-etiqueta-modo")).toHaveText(
    "Consulta livre",
  );
  await expect(page.locator('[data-sugerida="true"]')).toHaveCount(1);

  // Etapa sem unidade vinculada não inventa atalho para outra unidade.
  await expect(botao(page, "Estudar unidade →")).toHaveCount(0);

  // Saltar livremente para Aceitação e credores e abrir a unidade ligada correta.
  await page
    .locator(
      '.mapa-meio[data-a="etapa-mapa/civil.sucessoes.mapa.aceitacao-credores"]',
    )
    .click();
  await expect(page.locator(".mapa-unidade-ligada")).toContainText(
    "Aceitação e renúncia da herança",
  );
  await botao(page, "Estudar unidade →").click();
  await expect(page.locator(".meta-estudo").first()).toContainText(
    "Aceitação e renúncia da herança",
  );
});

test("contraste orientado por dados exige previsão, compara hipóteses e preserva contador ao refazer (A42)", async ({
  page,
}) => {
  await page.goto(rota);
  await botao(page, "Instituto").click();
  await page
    .locator(
      '.mapa-meio[data-a="etapa-mapa/civil.sucessoes.mapa.aceitacao-credores"]',
    )
    .click();

  const contraste = page.locator(
    '[data-contraste="civil.sucessoes.mapa.contraste-renuncia-indignidade"]',
  );
  await expect(contraste).toBeVisible();
  await expect(page.locator(".lei-instituto > header")).toContainText(
    "Práticas: 0 de 2",
  );

  // Alternar hipóteses não marca progresso silenciosamente nem grava nada no banco.
  await contraste
    .getByRole("button", { name: "Hipótese B · Indignidade" })
    .click();
  await contraste
    .getByRole("button", { name: "Hipótese A · Renúncia" })
    .click();
  await expect(contraste).toContainText("0 de 2 hipóteses conferidas");
  const bancoAntes = (await lerBanco(page)).estado;
  expect(bancoAntes.historico).toEqual([]);
  expect(bancoAntes.casos).toEqual([]);

  // Conferir sem escolher uma previsão mostra aviso sem concluir.
  await botao(page, "Conferir previsão").click();
  await expect(contraste.getByRole("alert")).toContainText(
    "Escolha uma previsão antes de conferir.",
  );

  // Escolhe previsão na Hipótese A, escreve justificativa e confere.
  await contraste
    .getByRole("button", {
      name: "Carla recebe tudo (acréscimo na classe; Daniel nada recebe)",
    })
    .click();
  await contraste
    .getByLabel("Justificativa em uma frase (opcional)")
    .fill("Na renúncia não há representação.");
  await botao(page, "Conferir previsão").click();
  await expect(contraste).toContainText("Previsão correta");
  await expect(contraste).toContainText("1 de 2 hipóteses conferidas");

  // Avança para a Hipótese B, prevê e confere para liberar o quadro comparativo.
  await contraste
    .getByRole("button", { name: "Testar Hipótese B · Indignidade →" })
    .click();
  await contraste
    .getByRole("button", {
      name: "Carla recebe metade e Daniel recebe metade (por estirpe)",
    })
    .click();
  await botao(page, "Conferir previsão").click();
  await expect(contraste).toContainText(
    "2 de 2 hipóteses conferidas · Concluído",
  );
  await expect(contraste.locator(".contraste-comparacao")).toBeVisible();
  await expect(page.locator(".lei-instituto > header")).toContainText(
    "Práticas: 1 de 2",
  );

  // Refazer hipótese reabre a tentativa atual preservando o contador de práticas concluídas.
  await botao(page, "Refazer hipótese").click();
  await expect(botao(page, "Conferir previsão")).toBeVisible();
  await expect(page.locator(".lei-instituto > header")).toContainText(
    "Práticas: 1 de 2",
  );
});

test("V07 (E04): tensão normativa aparece na margem da Lei e Contraste persiste após reload e volta em Revisar", async ({
  page,
}) => {
  await page.goto(rota);
  // Tensão normativa registrada em CC, art. 1.796 aparece de forma sóbria na margem.
  await expect(page.locator(".lei-tensao").first()).toContainText(
    "Superado na prática · CPC 611",
  );

  await botao(page, "Instituto").click();
  await page
    .locator(
      '.mapa-meio[data-a="etapa-mapa/civil.sucessoes.mapa.aceitacao-credores"]',
    )
    .click();

  const contraste = page.locator(
    '[data-contraste="civil.sucessoes.mapa.contraste-renuncia-indignidade"]',
  );
  // Conclui as duas hipóteses errando uma delas para agendar revisão próxima.
  await contraste
    .getByRole("button", {
      name: "Carla recebe metade e Daniel recebe metade (por estirpe)",
    })
    .click();
  await botao(page, "Conferir previsão").click();
  await contraste
    .getByRole("button", { name: "Testar Hipótese B · Indignidade →" })
    .click();
  await contraste
    .getByRole("button", {
      name: "Carla recebe metade e Daniel recebe metade (por estirpe)",
    })
    .click();
  await botao(page, "Conferir previsão").click();

  await expect(contraste.locator(".mapa-contraste-status")).toContainText(
    "Na fila de Revisar",
  );
  const salvo = (await lerBanco(page)).estado;
  expect(Object.keys(salvo.revisoesContrastes ?? {})).toHaveLength(1);

  // Recarrega a página: a conclusão e o agendamento sobrevivem ao reload.
  await page.reload();
  await botao(page, "Instituto").click();
  await page
    .locator(
      '.mapa-meio[data-a="etapa-mapa/civil.sucessoes.mapa.aceitacao-credores"]',
    )
    .click();
  await expect(page.locator(".lei-instituto > header")).toContainText(
    "Práticas: 1 de 2",
  );
  await expect(contraste).toContainText("Concluído");
  await expect(contraste.locator(".mapa-contraste-status")).toContainText(
    "Na fila de Revisar",
  );

  // Cinco dias depois, o Contraste vence e entra na fila de Revisar.
  await page.clock.setFixedTime(new Date(Date.now() + 5 * 86400000));
  await page.goto("/#/revisar");
  await expect(page.getByText("1 contraste para revisar agora")).toBeVisible();
  await botao(page, "Iniciar revisões").click();
  await botao(page, "Revelar comparação").click();
  await expect(page.locator(".mapa-resposta").first()).toBeVisible();
  await botao(page, "Acertei a distinção").click();
  await expect(
    page.getByRole("heading", { name: "Revisão concluída" }),
  ).toBeVisible();
  await expect(page.locator("main")).toContainText(
    "Contrastes revisados nesta rodada · 1",
  );
  const depois = (await lerBanco(page)).estado;
  expect(Object.values(depois.revisoesContrastes)[0].historico).toHaveLength(2);
});

test("V08 (E05): Cérebro Conceitual abre artigos completos abaixo, destaca chips, aplica dimming e troca visões", async ({
  page,
}) => {
  await page.goto(rota);
  await botao(page, "Instituto").click();

  const canvas = page.locator("[data-cerebro-canvas]");
  await expect(canvas).toBeVisible();
  await expect(canvas.locator("[data-conceito-no]")).toHaveCount(5);

  // Curvas Bézier desenhadas com coordenadas reais em desktop.
  await expect
    .poll(() =>
      canvas
        .locator(".cerebro-curva")
        .first()
        .getAttribute("d")
        .then((d) => (d ?? "").startsWith("M ")),
    )
    .toBe(true);

  // Clica no card conceitual 'Abertura da sucessão e foro' e abre os 3 artigos completos logo abaixo.
  await canvas.locator('[data-a="conceito-mapa/abertura-foro"]').click();
  const leitura = page.locator("#cerebro-leitura");
  await expect(leitura).toHaveAttribute("data-conceito-atual", "abertura-foro");
  await expect(leitura.locator(".cerebro-artigo")).toHaveCount(3);
  await expect(leitura).toContainText("CC, art. 1.784");
  await expect(leitura).toContainText("CC, art. 1.785");
  await expect(leitura).toContainText("CPC, art. 48");
  await expect(leitura.locator(".norma-integral").first()).toBeVisible();

  // Clicar no chip CPC 611 abre o conceito correspondente e destaca exatamente o artigo CPC 611.
  await canvas
    .locator('[data-a="conceito-artigo/via-prazo-inventario/cpc.611.v1"]')
    .click();
  await expect(leitura).toHaveAttribute(
    "data-conceito-atual",
    "via-prazo-inventario",
  );
  await expect(leitura.locator(".cerebro-artigo")).toHaveCount(5);
  await expect(
    leitura.locator('[data-conceito-artigo-card="cpc.611.v1"]'),
  ).toHaveAttribute("data-artigo-destaque", "true");
  await expect(leitura).toContainText("Superado na prática · CPC 611");

  // Hover em um card ativa dimming no canvas.
  await canvas.locator('[data-conceito-no="abertura-foro"]').hover();
  await expect(canvas).toHaveAttribute("data-hover-conceito", "abertura-foro");

  // Seletor limpo alterna visões e retorna ao Mapa conceitual.
  await botao(page, "Contraste").click();
  await expect(canvas).toHaveCount(0);
  await expect(page.locator("[data-contraste]").first()).toBeVisible();
  await botao(page, "Caso integrado").click();
  await expect(page.locator("[data-caso-id]").first()).toBeVisible();
  await botao(page, "Mapa conceitual").click();
  await expect(canvas).toBeVisible();
});

test("V08 (E05): popover contextual oferece Leitura Espelhada no painel direito sem perder posição", async ({
  page,
}) => {
  await page.goto(rota);
  const painel = page.getByRole("complementary", { name: "CC, art. 1.796" });
  await expect(painel).toBeVisible();

  // Abre o cartão contextual da ponte para CPC, art. 611.
  await painel
    .locator('a.remissao[data-remissao="cpc.611.v1"]')
    .first()
    .click();
  const dialogo = page.getByRole("dialog", { name: "CPC, art. 611" });
  await expect(dialogo).toBeVisible();
  await expect(dialogo.locator(".remissao-contexto")).toBeVisible();
  await expect(
    dialogo.getByRole("button", { name: "Comparar lado a lado" }),
  ).toBeVisible();

  const antesY = await page.evaluate(() => globalThis.scrollY);
  await dialogo.getByRole("button", { name: "Comparar lado a lado" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const espelhada = painel.locator('[data-espelhada="cpc.611.v1"]');
  await expect(espelhada).toBeVisible();
  await expect(espelhada).toContainText("Leitura espelhada");
  await expect(espelhada.locator(".norma-integral")).toBeVisible();
  // O artigo principal e a posição de rolagem permanecem preservados.
  await expect(painel.locator("#painel-titulo")).toHaveText("CC, art. 1.796");
  expect(await page.evaluate(() => globalThis.scrollY)).toBe(antesY);

  await espelhada.getByRole("button", { name: "Fechar comparação" }).click();
  await expect(espelhada).toHaveCount(0);
});

test("V08 (E05): Cérebro Conceitual e Mapa em raias cabem em 320px/390px nos temas claro e escuro sem emojis", async ({
  page,
}) => {
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
  for (const [largura, altura, tema] of [
    [320, 640, "claro"],
    [390, 844, "escuro"],
  ]) {
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto(rota);
    await page.evaluate((t) => {
      globalThis.document.documentElement.dataset.tema = t;
    }, tema);

    await botao(page, "Instituto").click();
    await expect(page.locator("[data-cerebro-canvas]")).toBeVisible();
    await expect(page.locator("#cerebro-leitura")).toBeVisible();
    const semEstouroInstituto = await page.evaluate(
      () =>
        globalThis.document.documentElement.scrollWidth <=
        globalThis.document.documentElement.clientWidth + 1,
    );
    expect(semEstouroInstituto).toBe(true);
    const textoInstituto = await page.locator("main").innerText();
    expect(emoji.test(textoInstituto)).toBe(false);

    await botao(page, "Mapa").click();
    await expect(
      page.locator(".mapa-svg-unidade .mapa-raia").first(),
    ).toBeVisible();
    const semEstouroMapa = await page.evaluate(
      () =>
        globalThis.document.documentElement.scrollWidth <=
        globalThis.document.documentElement.clientWidth + 1,
    );
    expect(semEstouroMapa).toBe(true);
  }
});

test("E06: Progresso mostra equilíbrio por camada, aponta etapa mais frágil e Reforçar etapa abre o mapa na etapa", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  const envelope = await lerBanco(page);
  const { card } = await avaliar(null, 3, new Date());
  envelope.estado.cards["civil.sucessoes.aceitacao-renuncia.transmissao"] =
    card;
  await semearBanco(page, chaveAtual, envelope);

  await page.goto("/#/progresso");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  const camadas = page.locator(".integracao-camadas");
  await expect(camadas).toBeVisible();
  await expect(camadas).toContainText("CC");
  await expect(camadas).toContainText("%");
  await expect(camadas).toContainText("CPC");
  await expect(camadas).toContainText("sem medida");

  const fragil = page.locator(".integracao-fragil");
  await expect(fragil).toBeVisible();
  await fragil.getByRole("button", { name: "Reforçar etapa" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lei");
  await expect(page.locator(".lei-instituto")).toBeVisible();
  await expect(page.locator("#titulo-etapa")).toBeVisible();
});

test("E06: Caderno do Microecossistema baixa como HTML completo a partir da lente Instituto", async ({
  page,
}) => {
  await page.goto(rota);
  await botao(page, "Instituto").click();

  const download = page.waitForEvent("download");
  await botao(page, "Baixar caderno do mapa").click();
  const arquivo = await download;
  expect(arquivo.suggestedFilename()).toBe(
    "caderno-mapa-civil.sucessoes.mapa.html",
  );
  const caminho = await arquivo.path();
  const { readFileSync } = await import("node:fs");
  const conteudo = readFileSync(caminho, "utf8");
  expect(conteudo).toContain("Quadro comparativo entre diplomas");
  expect(conteudo).toContain("Mapa conceitual do instituto");
  expect(conteudo).toContain("Superado na prática · CPC 611");
  expect(conteudo).toContain("Exercícios de Contraste");
  expect(conteudo).toContain("Casos integrados");
});

test("E06: degustação do primeiro acesso exibe ponte interdiploma e mini-contraste sem gravar no banco", async ({
  page,
}) => {
  await page.goto("/");
  const caixa = page.locator("[data-degustacao]");
  await expect(caixa).toBeVisible();
  await caixa.getByRole("button", { name: "Ponte entre diplomas" }).click();
  await expect(caixa).toContainText("Superado na prática · CPC 611");
  await caixa
    .getByRole("button", { name: "Revelar conexão na amostra" })
    .click();

  await expect(caixa.locator(".degustacao-lado")).toHaveCount(2);
  await expect(
    caixa.getByRole("heading", { level: 3, name: "CC, art. 1.796" }),
  ).toBeVisible();
  await expect(caixa).toContainText("CC, art. 1.796");
  await expect(caixa).toContainText("CPC, art. 611");
  await expect(caixa.locator(".degustacao-contraste")).toContainText(
    "Mini-contraste",
  );
  await expect(caixa.getByRole("status")).toContainText("Nada foi salvo");

  const { estado } = await lerBanco(page);
  expect(estado.historico).toEqual([]);
  expect(estado.cards).toEqual({});
  expect(estado.revisoesContrastes ?? {}).toEqual({});
});
