import { expect, test } from "@playwright/test";
import { lerBanco } from "./banco.js";
import { abrirSessoesGuiadas, abrirSucessoes } from "./indice.js";

// E20 (V28–V30): o instituto como microecossistema completo (D39).

const botao = (page, name, exact = true) =>
  page.getByRole("button", { name, exact });

async function piloto(page, nome) {
  await abrirSucessoes(page);
  await abrirSessoesGuiadas(page);
  const grupo = page.getByRole("region", { name: "Percursos piloto" });
  const cartao = grupo.locator("[data-unidade]").filter({
    has: page.getByRole("heading", { name: nome, exact: true }),
  });
  await expect(cartao).toContainText("1 caso");
  await cartao
    .getByRole("button", { name: "Iniciar leitura", exact: true })
    .click();
}

test("os pilotos abrem leituras próprias e retomam cada tema após recarga e troca de sessão", async ({
  page,
}) => {
  await piloto(page, "Aceitação e efeitos da renúncia");
  const titulo = page.getByRole("heading", { level: 1 });
  await expect(titulo).toHaveText("Transmissão e abertura da sucessão");
  await botao(page, "Perguntas da seção").click();
  await botao(page, "Revelar resposta").click();
  await botao(page, "Acertei").click();
  await expect(titulo).toHaveText("Como o herdeiro manifesta a escolha");
  const antes = await lerBanco(page);
  const id = "civil.sucessoes.aceitacao-renuncia.transmissao";
  expect(antes.estado.cards[id]).toBeTruthy();
  await page.reload();
  await expect(titulo).toHaveText("Como o herdeiro manifesta a escolha");
  await botao(page, "Salvar e sair").click();

  await piloto(page, "Renúncia e proteção dos credores");
  await expect(titulo).toHaveText("Quem pode requerer o inventário?");
  await botao(page, "Perguntas da seção").click();
  await expect(titulo).toHaveText("Pergunta 1 de 1");
  await page.reload();
  await expect(titulo).toHaveText("Pergunta 1 de 1");
  await expect(page.locator("main")).toContainText(
    "O credor particular de um herdeiro pode requerer a abertura do inventário?",
  );
  await botao(page, "Salvar e sair").click();
  await abrirSucessoes(page);
  await abrirSessoesGuiadas(page);
  const temas = page.getByRole("region", { name: "Percursos piloto" });
  await temas
    .locator("[data-unidade]")
    .filter({ hasText: "Aceitação e efeitos da renúncia" })
    .getByRole("button", { name: "Retomar sessão" })
    .click();
  await expect(titulo).toHaveText("Como o herdeiro manifesta a escolha");
  expect((await lerBanco(page)).estado.cards[id]).toEqual(
    antes.estado.cards[id],
  );
});

test("uma pergunta já avaliada conserva o cartão ao passar da unidade original para o piloto", async ({
  page,
}) => {
  await page.goto("/#/lei/civil.sucessoes.aceitacao-renuncia");
  await botao(page, "Iniciar leitura").click();
  await botao(page, "Perguntas da seção").click();
  await botao(page, "Revelar resposta").click();
  await botao(page, "Acertei").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Como o herdeiro manifesta a escolha",
  );
  const antes = (await lerBanco(page)).estado;
  expect(antes.historico).toHaveLength(1);
  await botao(page, "Salvar e sair").click();
  await piloto(page, "Aceitação e efeitos da renúncia");
  await botao(page, "Perguntas da seção").click();
  await botao(page, "Revelar resposta").click();
  await botao(page, "Continuar consulta").click();
  const depois = (await lerBanco(page)).estado;
  expect(depois.cards).toEqual(antes.cards);
  expect(depois.historico).toEqual(antes.historico);
});

test("o percurso de credores fecha com o caso original e o recupera após recarga", async ({
  page,
}) => {
  await piloto(page, "Renúncia e proteção dos credores");
  const titulo = page.getByRole("heading", { level: 1 });
  for (const [secao, total] of [
    ["Quem pode requerer o inventário?", 1],
    ["Como agir diante da renúncia?", 3],
    ["Quando a dívida é do espólio?", 1],
  ]) {
    await expect(titulo).toHaveText(secao);
    await botao(page, "Perguntas da seção").click();
    for (let i = 1; i <= total; i++) {
      await expect(titulo).toHaveText(`Pergunta ${i} de ${total}`);
      await botao(page, "Revelar resposta").click();
      await botao(page, "Acertei").click();
    }
  }
  await expect(page.locator("main")).toContainText(
    "Nair morreu deixando os filhos Rute e Caio",
  );
  expect((await lerBanco(page)).estado.sessao.casoId).toBe(
    "sucessoes.caso.duas-dividas",
  );
  await page.reload();
  await expect(page.locator("main")).toContainText(
    "Nair morreu deixando os filhos Rute e Caio",
  );
});

test("V29: a busca preserva o artigo do capítulo ao voltar e recarregar", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await botao(page, /Da Aceitação e Renúncia da Herança/).click();
  await botao(page, "Art. 1.806").click();
  const lugar = page.locator("[data-capitulo-posicao]");
  await expect(lugar).toHaveText("Artigo 3 de 10");
  const busca = page.getByRole("searchbox", {
    name: "Buscar instituto ou artigo",
  });
  await busca.fill("1813");
  const resultados = page.getByRole("heading", { name: /^Na lei/ });
  await expect(resultados).toBeVisible();
  await expect(page.locator(".lei")).toHaveAttribute("data-modo", "instituto");
  await page.reload();
  await expect(busca).toHaveValue("1813");
  await expect(resultados).toBeVisible();
  await page.locator('.lei-resultados [data-a="artigo/cc.1813.v1"]').click();
  await expect(page).toHaveURL(/artigo=cc\.1813\.v1$/);
  await expect(page.locator(".lei")).toHaveAttribute("data-modo", "instituto");
  await page.goBack();
  await expect(resultados).toBeVisible();
  await page.goBack();
  await expect(lugar).toHaveText("Artigo 3 de 10");
  await expect(busca).toHaveValue("");
  await page.reload();
  await expect(lugar).toHaveText("Artigo 3 de 10");
});

test("V28: Voltar e Avançar restauram o laboratório escolhido no instituto", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await page.locator('[data-a="instituto-laboratorio"]').click();
  await botao(page, "Prazos do inventário").click();
  await page.reload();
  await expect(page.getByLabel("Data do óbito")).toBeVisible();
  await page.goBack();
  await expect(page.locator("#titulo-instituto")).toBeVisible();
  await page.goForward();
  await expect(page.getByLabel("Data do óbito")).toBeVisible();
});

test("V28: ao consultar o CPC, o retorno restaura o Mapa no instituto", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await page.locator('[data-a="instituto-mapa"]').click();
  await page.locator('[data-a="artigo/cpc.48.v1"]:visible').first().click();
  await page.reload();
  await botao(page, /Voltar ao Mapa/).click();
  await expect(page.locator(".lei")).toHaveAttribute("data-modo", "instituto");
  await expect(botao(page, "Mapa conceitual")).toBeVisible();
});

test("V29: recarregar o caso preserva sua abertura e Voltar recupera o capítulo", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await botao(page, /Da Aceitação e Renúncia da Herança/).click();
  await page.locator('[data-a^="instituto-caso/"]').first().click();
  const titulo = page.locator("#titulo-caso");
  await expect(titulo).toBeVisible();
  const nome = await titulo.innerText();
  await page.reload();
  await expect(titulo).toHaveText(nome);
  await page.goBack();
  await expect(page.locator("[data-capitulo-barra]")).toBeVisible();
  await expect(page.locator("[data-fixar-capitulo]")).toBeVisible();
});

test("V28 (R03): o índice traz capítulos, Para fixar o que leu e as ferramentas complementares", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await expect(botao(page, "Por unidade")).toHaveCount(0);
  await expect(botao(page, "Por instituto")).toHaveCount(0);
  const capitulos = page.getByRole("region", { name: "Capítulos" });
  await expect(capitulos).toBeVisible();
  const fixar = page.getByRole("region", { name: "Para fixar o que leu" });
  await expect(
    fixar.getByRole("button", { name: /^Laboratório/ }),
  ).toBeVisible();
  await expect(
    fixar.getByRole("button", { name: /^Casos que cruzam capítulos/ }),
  ).toBeVisible();
  const complementares = page.getByRole("region", {
    name: "Ferramentas complementares",
  });
  for (const nome of [
    /^Lei seca completa/,
    /^Mapa do instituto/,
    /^Meus grifos/,
  ])
    await expect(
      complementares.getByRole("button", { name: nome }),
    ).toBeVisible();
  // As sessões guiadas ficam recolhidas, com os percursos piloto primeiro.
  const sessoes = page.locator(".indice-sessoes");
  await expect(sessoes).not.toHaveAttribute("open", "");
  await abrirSessoesGuiadas(page);
  await expect(
    sessoes.getByRole("heading", { name: "Temas de estudo" }),
  ).toBeVisible();
  await expect(
    page.locator(".lei-pilotos ~ .lei-sessoes [data-unidade]").first(),
  ).toBeVisible();

  await page.locator('[data-a="instituto-mapa"]').click();
  await expect(page.locator("#titulo-instituto")).toBeFocused();
  await page.locator('[data-a="instituto-voltar-capitulos"]').click();
  await expect(page.getByRole("heading", { name: "Sucessões" })).toBeVisible();

  await page.locator('[data-a="instituto-casos"]').click();
  await expect(botao(page, "Caso integrado")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator('[data-a="instituto-voltar-capitulos"]').click();

  await page.locator('[data-a="instituto-laboratorio"]').click();
  await expect(page.locator("#titulo-laboratorio")).toBeFocused();
  await page.locator('[data-a="instituto-voltar-capitulos"]').click();
  await expect(capitulos).toBeVisible();
});

test("V29 (R04): sem Recordar no capítulo, a pergunta do capítulo lido entra em Revisar", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await page
    .getByRole("button", { name: /Da Aceitação e Renúncia da Herança/ })
    .click();
  // O capítulo não tem mais abas nem perguntas com nota.
  await expect(page.locator('[data-a^="instituto-aba/"]')).toHaveCount(0);
  await expect(page.locator('[data-a^="instituto-nota/"]')).toHaveCount(0);
  await expect(page.locator("[data-pergunta-item]")).toHaveCount(0);

  // Lido o capítulo inteiro, suas perguntas entram em Revisar como novas.
  for (let n = 1; n <= 10; n++) {
    await page
      .locator("[data-cartao-artigo]")
      .getByRole("button", { name: /^Entendi/ })
      .click();
    if (n < 10) await botao(page, "Próximo ›").click();
  }
  await expect(page.locator("[data-capitulo-barra]")).toContainText(
    "10 de 10 artigos estudados",
  );
  await page
    .locator('header [data-a="Revisar"], nav [data-a="Revisar"]')
    .first()
    .click();
  await botao(page, "Iniciar revisões").click();
  const atual = page.locator(".revisar-motivo");
  await expect(atual).toContainText("Primeira vez em Revisar");
  const id = await page.locator('[data-a="abrir"]').getAttribute("data-item");
  expect(id).toBeTruthy();
  expect((await lerBanco(page)).estado.cards[id]).toBeUndefined();
  await page.locator('[data-a="abrir"]').click();
  await page.locator('[data-a="3"]').click();

  await expect
    .poll(async () => Boolean((await lerBanco(page)).estado.cards[id]))
    .toBe(true);
  const { estado } = await lerBanco(page);
  const evento = estado.historico.find((e) => e.perguntaId === id);
  expect(evento.revisao).toBe(true);
  expect(evento.sessaoId).toBe(estado.sessao.id);
});

test("V30: unidade escolhida fora da Lei abre destacada no instituto e a rota antiga segue por unidade", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Control+K");
  const paleta = page.getByRole("dialog", { name: "Paleta de comandos" });
  await paleta.getByRole("searchbox").fill("credores");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Sucessões" })).toBeVisible();
  await expect(
    page.locator(
      '[data-sessao-destaque] [data-unidade="civil.sucessoes.credores"]',
    ),
  ).toBeVisible();

  await page.goto("/#/lei/civil.sucessoes.credores");
  await expect(page.locator('.lei[data-modo="unidade"]')).toBeVisible();
  await expect(botao(page, "Iniciar leitura")).toBeVisible();
});

test("R05: o artigo em foco mostra a tensão do mapa, o selo de cada norma e a nota editorial", async ({
  page,
}) => {
  await abrirSucessoes(page);
  await page
    .getByRole("button", { name: /Da Herança e de sua Administração/ })
    .click();
  await page.locator('[data-a="capitulo-artigo/cc.1796.v1"]').click();
  await page
    .locator('[data-cartao-artigo] [data-a="instituto-artigo/cc.1796.v1"]')
    .click();
  await expect(page.locator("[data-lei-posicao]")).toContainText(
    "CC, art. 1.796",
  );
  const cartao = page.locator('[data-lei-artigo="cc.1796.v1"]');
  await expect(cartao.locator("[data-tensao]")).toHaveText(
    "Superado na prática · CPC 611",
  );
  await expect(
    page.getByRole("heading", { name: "O que mexe neste artigo" }),
  ).toBeVisible();
  await expect(page.locator(".lei-liga-topo small")).toHaveText(
    "4 normas · 2 notas",
  );
  const ligas = page.locator(".lei-ligas");
  await expect(
    ligas
      .locator("details:not(.lei-liga-nota)")
      .filter({
        has: page.locator("summary strong", { hasText: /^Art\. 611$/ }),
      })
      .locator("summary .lei-selo"),
  ).toHaveText("altera");
  const nota = ligas.locator("details.lei-liga-nota").first();
  await expect(nota.locator(".lei-selo")).toHaveText("nota");
  await nota.locator("summary").click();
  await expect(nota).toContainText("Resumo editorial, não é texto de lei.");
  await expect(botao(page, "Revisar depois")).toBeVisible();
  await expect(page.locator("svg.mapa-svg")).toHaveCount(0);
});
