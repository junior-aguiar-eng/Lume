import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { avaliar } from "../../src/dominio/revisao.js";
import { chaveAtual, lerBanco, semearBanco, semearLegado } from "./banco.js";

// O estudo publica só itens conferidos; os pendentes ficam na demonstração.
const publicado = JSON.parse(
  readFileSync(
    new globalThis.URL(
      "../../acervo/civil/sucessoes/aceitacao-renuncia.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const unidade = {
  ...publicado,
  perguntas: publicado.perguntas.filter((p) => p.situacao !== "pendente"),
};
const botao = (page, name) => page.getByRole("button", { name, exact: true });
const titulo = (page) => page.getByRole("heading", { level: 1 });

const idRecorte = "cpc.642.v1";
function artigo(id) {
  return JSON.parse(
    readFileSync(
      new globalThis.URL(
        "../../acervo/dispositivos/" + id + ".json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
}

async function conferirFundamentos(solucao, fontes, aberto = false) {
  const detalhes = solucao
    .locator("details")
    .filter({ hasText: "Ver fundamento" });
  await expect(detalhes).toHaveJSProperty("open", aberto);
  if (!aberto) await detalhes.locator("summary").click();
  const artigos = fontes.map(artigo);
  for (const a of artigos) {
    const inteiro = a.contexto ?? a.texto;
    for (const paragrafo of inteiro.split(/\n\s*\n/))
      await expect(
        detalhes.getByText(paragrafo, { exact: true }),
      ).toBeVisible();
  }
  const links = await detalhes
    .getByRole("link")
    .evaluateAll((lista) => lista.map((link) => link.href));
  expect([...new Set(links)].sort()).toEqual(artigos.map((a) => a.url).sort());
}

async function iniciar(page) {
  await page.goto("/#/lei/" + unidade.id);
  await botao(page, "Iniciar leitura").click();
  await expect(titulo(page)).toHaveText(unidade.secoes[0].titulo);
}

test("a leitura apresenta a conexão e o papel dos dispositivos antes da lei seca", async ({
  page,
}) => {
  await iniciar(page);
  const [primeira] = unidade.secoes;
  await expect(page.locator(".estudo-titulo + .correlacao")).toContainText(
    primeira.conexao,
  );
  const primeiraNorma = page.locator(".dispositivo").first();
  await expect(
    primeiraNorma.locator(".papel-normativo + [data-grifos]"),
  ).toBeVisible();
  await expect(primeiraNorma.locator(".papel-normativo")).toHaveText(
    primeira.referencias[0].papel,
  );
  await expect(primeiraNorma.locator("[data-texto-grifavel]")).toBeVisible();
});

async function irParaSecao(page, indice) {
  const item = page.locator(
    '[data-a="ir-secao/' + unidade.secoes[indice].id + '"]',
  );
  if (!(await item.isVisible()))
    await page.getByText("Índice de seções", { exact: true }).click();
  if ((await item.getAttribute("data-bloqueada")) === "true")
    await botao(page, "Modo livre").click();
  await item.click();
  await expect(titulo(page)).toHaveText(unidade.secoes[indice].titulo);
}

async function focarPorTab(page, item, tecla = "Tab") {
  for (let i = 0; i < 24; i++) {
    if (await item.evaluate((el) => el.ownerDocument.activeElement === el))
      return;
    await page.keyboard.press(tecla);
  }
  await expect(item).toBeFocused();
}

const perguntasDa = (indice) =>
  unidade.perguntas.filter((p) => p.secaoId === unidade.secoes[indice].id);

// A leitura de cada seção leva às suas perguntas (percurso por seção).
async function lerAteRecuperacao(page) {
  await botao(page, "Perguntas da seção").click();
  await expect(titulo(page)).toHaveText(
    "Pergunta 1 de " + perguntasDa(0).length,
  );
}

async function responderSecao(page, indice) {
  await botao(page, "Perguntas da seção").click();
  for (const p of perguntasDa(indice)) {
    await expect(page.getByText(p.texto, { exact: true })).toBeVisible();
    await botao(page, "Revelar resposta").click();
    await botao(page, "Acertei").click();
  }
}

test("o índice visita seções sem concluí-las e quatro das cinco correspondem a 80%", async ({
  page,
}) => {
  await iniciar(page);
  await expect(
    page.getByRole("navigation", { name: "Navegação principal" }),
  ).toHaveCount(0);
  const progresso = page.getByRole("progressbar", {
    name: "Seções concluídas",
  });
  const percentual = () => progresso.evaluate((p) => (100 * p.value) / p.max);
  expect(await percentual()).toBe(0);
  await irParaSecao(page, 4);
  expect(await percentual()).toBe(0);
  // Saltar pelo índice não confirma a leitura; a seção ainda oferece as
  // suas perguntas.
  await expect(botao(page, "Perguntas da seção")).toBeVisible();
  await irParaSecao(page, 0);
  for (let i = 1; i <= 4; i++) {
    await responderSecao(page, i - 1);
    await expect(titulo(page)).toHaveText(unidade.secoes[i].titulo);
    expect(await percentual()).toBe(i * 20);
  }
  await expect(page.locator("main")).toContainText("80%");
  // Uma seção concluída, revisitada pelo índice, segue para a pendente.
  await irParaSecao(page, 2);
  await botao(page, "Próxima seção").click();
  await expect(titulo(page)).toHaveText(unidade.secoes[4].titulo);
  expect(await percentual()).toBe(80);
  await botao(page, "Salvar e sair").click();
  await botao(page, "Continuar de onde parei").click();
  await expect(titulo(page)).toHaveText(unidade.secoes[4].titulo);
  expect(await percentual()).toBe(80);
  await expect(botao(page, "Perguntas da seção")).toBeVisible();
  const { estado } = await lerBanco(page);
  expect(estado.historico.map((h) => h.id)).toEqual(
    [0, 1, 2, 3].flatMap((i) => perguntasDa(i).map((p) => p.id)),
  );
});

test("atalhos respeitam tentativa, escrita, modificadores e foco após revelar e avançar", async ({
  page,
}) => {
  await iniciar(page);
  await lerAteRecuperacao(page);
  const primeira = unidade.perguntas[0];
  await expect(titulo(page)).toBeFocused();
  await page.keyboard.press("3");
  const antes = await page.getByRole("main").ariaSnapshot();
  expect(antes).not.toContain(primeira.resposta);
  expect(antes).not.toContain(unidade.secoes[0].titulo);
  await expect(
    page.locator("main a, main mark, main [data-contexto-abrir]"),
  ).toHaveCount(0);
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await focarPorTab(page, botao(page, "Revelar resposta"));
  await page.keyboard.press("Enter");
  const resposta = page.locator("h2[data-resposta]").first();
  await expect(resposta).toBeFocused();
  await expect(
    page.getByText(primeira.resposta, { exact: true }),
  ).toBeVisible();
  await focarPorTab(
    page,
    page.getByText("Escrever resposta", { exact: true }),
    "Shift+Tab",
  );
  await page.keyboard.press("Enter");
  const rascunho = page.getByRole("textbox", { name: "Seu rascunho" });
  await page.keyboard.press("Tab");
  await expect(rascunho).toBeFocused();
  await page.keyboard.type("1234");
  await expect(rascunho).toHaveValue("1234");
  await page.keyboard.press("Tab");
  await expect(rascunho).not.toBeFocused();
  await page.keyboard.press("Alt+3");
  await resposta.dispatchEvent("keydown", { key: "3", isComposing: true });
  await resposta.dispatchEvent("keydown", { key: "3", repeat: true });
  expect((await lerBanco(page)).estado.historico).toHaveLength(0);
  await page.keyboard.press("3");
  // A seção 1 tem uma pergunta: a nota leva à leitura da seção 2.
  await expect(titulo(page)).toHaveText(unidade.secoes[1].titulo);
  await expect(titulo(page)).toBeFocused();
  const { estado } = await lerBanco(page);
  expect(estado.historico).toHaveLength(1);
  expect(estado.historico[0]).toMatchObject({
    id: primeira.id,
    registro: { rating: 3 },
  });
});

test("percurso mental do piloto revela cada solução e encerra somente depois do último caso", async ({
  page,
}) => {
  await iniciar(page);
  await expect(
    page
      .locator(".etapas-estudo li")
      .evaluateAll((els) =>
        els.map((el) => el.textContent.replace(/^[✓\d\s]+/, "").trim()),
      ),
  ).resolves.toEqual(["Seções", "Aplicação", "Conclusão"]);
  const respondidas = [];
  for (const [indice, secao] of unidade.secoes.entries()) {
    await expect(titulo(page)).toHaveText(secao.titulo);
    // A leitura da seção mostra a lei; as perguntas vêm depois dela.
    await expect(
      page.locator("main [data-texto-grifavel]").first(),
    ).toBeVisible();
    await botao(page, "Perguntas da seção").click();
    await expect(
      page.locator('.etapas-estudo li[aria-current="step"]'),
    ).toContainText("Seções");
    for (const [ordem, p] of perguntasDa(indice).entries()) {
      respondidas.push(p.id);
      await expect(page.getByText(p.texto, { exact: true })).toBeVisible();
      if (ordem > 0) {
        // A nota anterior gravou o cartão e informa quando ele volta.
        const salvo = page.locator(
          `[data-cartao-salvo="${respondidas.at(-2)}"]`,
        );
        await expect(salvo).toContainText("Cartão salvo para revisão.");
        await expect(salvo).toContainText("“Acertei”");
        await expect(salvo.locator("time")).toHaveAttribute(
          "datetime",
          /^\d{4}-\d{2}-\d{2}T/,
        );
      }
      await expect(page.getByText(p.resposta, { exact: true })).toHaveCount(0);
      if (p.fontes.includes(idRecorte)) {
        await expect(page.locator("main .solucao")).toHaveCount(0);
        await expect(
          page.getByText("Ver fundamento", { exact: true }),
        ).toHaveCount(0);
      }
      await botao(page, "Revelar resposta").click();
      if (p.fontes.includes(idRecorte))
        await conferirFundamentos(page.locator(".solucao"), p.fontes);
      await botao(page, "Acertei").click();
    }
  }
  await expect(titulo(page)).toHaveText("Aplicação prática");
  await expect(page.getByText("Avaliação anterior registrada.")).toBeVisible();
  await expect(
    page.locator('.etapas-estudo li[aria-current="step"]'),
  ).toContainText("Aplicação");
  const quarto = page.locator(
    '[data-a="ir-caso/' + unidade.casos.at(-1).id + '"]',
  );
  if (!(await quarto.isVisible()))
    await page.getByText("Índice de casos", { exact: true }).click();
  await quarto.click();
  // Resolver primeiro o caso de número quatro ainda deixa outros três pendentes.
  const ordem = [unidade.casos.at(-1), ...unidade.casos.slice(0, -1)];
  for (const [i, caso] of ordem.entries()) {
    await expect(page.getByText(caso.fatos, { exact: true })).toBeVisible();
    const ultimo = i === unidade.casos.length - 1;
    for (const q of caso.quesitos) {
      await expect(page.getByText(q.texto, { exact: true })).toBeVisible();
      await expect(page.getByText(q.resposta, { exact: true })).toHaveCount(0);
    }
    await expect(page.locator("main a")).toHaveCount(0);
    await botao(page, "Conferir solução").click();
    for (const q of caso.quesitos)
      await expect(page.getByText(q.resposta, { exact: true })).toBeVisible();
    if (caso.quesitos.some((q) => q.fontes.includes(idRecorte))) {
      for (const [indice, q] of caso.quesitos.entries()) {
        const solucao = page.locator(".solucao").filter({
          has: page.getByRole("heading", {
            name: "Resposta ao quesito " + (indice + 1),
            exact: true,
          }),
        });
        await conferirFundamentos(solucao, q.fontes, true);
      }
    }
    if (ultimo)
      await expect(page.locator("main")).toContainText(/último caso|resumo/i);
    await botao(
      page,
      ultimo ? "Preciso rever · concluir" : "Acertei · próximo caso",
    ).click();
  }
  await expect(titulo(page)).toHaveText("Rodada concluída");
  const { estado } = await lerBanco(page);
  expect(estado.historico.map((h) => h.id)).toEqual(respondidas);
  expect(respondidas.toSorted()).toEqual(
    unidade.perguntas.map((q) => q.id).toSorted(),
  );
  expect(estado.casos).toHaveLength(4);
  expect(estado.casos.at(-1).acerto).toBe(false);
  expect(
    estado.historico
      .concat(estado.casos)
      .some((x) => Object.hasOwn(x, "rascunho")),
  ).toBe(false);
});

test("a revisão revela o artigo completo do CPC dentro da solução somente após a tentativa", async ({
  page,
}) => {
  const p = unidade.perguntas.find((p) => p.fontes.includes(idRecorte));
  const primeira = new Date("2027-01-02T12:00:00Z");
  const { card, revlog } = await avaliar(null, 1, primeira);
  await semearLegado(page, {
    cards: { [p.id]: card },
    historico: [{ id: p.id, revisao: false, registro: revlog }],
    casos: [],
  });
  await page.clock.setFixedTime(card.dueAt);
  await page.goto("/");
  await page.getByRole("button", { name: /^Para revisar/ }).click();
  await expect(page.getByText(p.texto, { exact: true })).toBeVisible();
  await expect(page.locator("main .solucao, main a")).toHaveCount(0);
  const a = artigo(idRecorte);
  const arvore = await page.locator("main").ariaSnapshot();
  expect(arvore).not.toContain(p.resposta);
  expect(arvore).not.toContain(a.contexto.split("\n\n").at(-1));
  await botao(page, "Revelar resposta").click();
  // Em Revisar, a letra da lei fica aberta depois da tentativa.
  const letra = page.locator("main .solucao .letra-do-item");
  for (const paragrafo of a.contexto.split(/\n\s*\n/))
    await expect(letra.getByText(paragrafo, { exact: true })).toBeVisible();
  await expect(
    letra.getByRole("link", { name: /Fonte oficial/ }),
  ).toHaveAttribute("href", a.url);
  await expect(page).toHaveURL(/#\/revisar$/);
  const estado = (await lerBanco(page)).estado;
  expect(estado.historico).toHaveLength(1);
  expect(estado.sessao.perguntaId).toBe(p.id);
});

test("uma redação alterada no mesmo artigo impede reaplicar o grifo guardado", async ({
  page,
}) => {
  await iniciar(page);
  const id = "cc.1784.v1";
  const bloco = page.locator('[data-grifos="' + id + '"]');
  const texto = await bloco.locator("[data-texto-grifavel]").textContent();
  const trecho = "herança";
  // O trecho e os deslocamentos continuam iguais nas duas redações.
  const anterior = texto.replace("legítimos e testamentários", "legítimos");
  expect(anterior).not.toBe(texto);
  const inicio = anterior.indexOf(trecho);
  expect(inicio).toBeGreaterThan(0);
  expect(texto.indexOf(trecho)).toBe(inicio);
  const hash = (valor) => createHash("sha256").update(valor).digest("hex");
  await expect(bloco).toHaveAttribute("data-versao-texto", hash(texto));
  const envelope = await lerBanco(page);
  envelope.estado.grifos = [
    {
      referenciaId: id,
      versaoNormativa: await bloco.getAttribute("data-versao-normativa"),
      versaoTexto: hash(anterior),
      inicio,
      fim: inicio + trecho.length,
      trecho,
    },
  ];
  await semearBanco(page, chaveAtual, envelope);
  await page.goto("/#/sessao");
  await expect(titulo(page)).toHaveText(unidade.secoes[0].titulo);
  await expect(bloco.locator("mark")).toHaveCount(0);
  expect((await lerBanco(page)).estado.grifos).toEqual(envelope.estado.grifos);
});

test.describe("leitura em celular", () => {
  test.use({
    viewport: { width: 390, height: 690 },
    isMobile: true,
    hasTouch: true,
  });

  test("as escolhas na leitura são independentes e o artigo vencido pode ser lido e reagendado em Revisar", async ({
    page,
  }) => {
    const agora = new Date("2027-04-10T12:00:00Z");
    const pergunta = unidade.perguntas[0].id;
    const { card, revlog } = await avaliar(null, 4, agora);
    await semearLegado(page, {
      cards: { [pergunta]: card },
      historico: [{ id: pergunta, revisao: false, registro: revlog }],
      casos: [],
    });
    await page.clock.install({ time: new Date(+agora - 60_000) });
    await page.clock.pauseAt(agora);
    await iniciar(page);
    const antes = (await lerBanco(page)).estado;
    const fontes = unidade.secoes[0].referencias.map((r) => r.id);
    const controles = (id) =>
      page.locator('.dispositivo [data-avaliacao-artigo="' + id + '"]');
    const escolha = (grupo, nome) =>
      grupo.getByRole("button", { name: nome, exact: true });
    for (const id of fontes) {
      for (const nome of ["Entendi", "Preciso revisar"]) {
        const acao = escolha(controles(id), nome);
        await expect(acao).toBeVisible();
        await expect(acao).toBeEnabled();
        await expect(acao).toHaveAttribute("aria-pressed", "false");
      }
    }
    await expect(page.locator(".dispositivo mark")).toHaveCount(0);
    expect(
      await page.evaluate(() => globalThis.getSelection().toString()),
    ).toBe("");
    const [a, b] = fontes;
    const entendiA = escolha(controles(a), "Entendi");
    const revisarA = escolha(controles(a), "Preciso revisar");
    const entendiB = escolha(controles(b), "Entendi");
    const chaveArtigo = async (id) =>
      id +
      "@" +
      (await escolha(controles(id), "Entendi").getAttribute("data-versao"));
    const chaveA = await chaveArtigo(a),
      chaveB = await chaveArtigo(b);
    await entendiA.tap();
    await expect(entendiA).toHaveAttribute("aria-pressed", "true");
    await expect(entendiB).toHaveAttribute("aria-pressed", "false");
    await entendiB.tap();
    await expect(entendiB).toHaveAttribute("aria-pressed", "true");
    const originais = (await lerBanco(page)).estado.revisoesArtigos;
    await revisarA.tap();
    await expect(revisarA).toHaveAttribute("aria-pressed", "true");
    await expect(entendiA).toHaveAttribute("aria-pressed", "false");
    await page.reload();
    await expect(titulo(page)).toHaveText(unidade.secoes[0].titulo);
    await expect(revisarA).toHaveAttribute("aria-pressed", "true");
    await expect(entendiB).toHaveAttribute("aria-pressed", "true");
    const salvo = (await lerBanco(page)).estado;
    expect(salvo.cards).toEqual(antes.cards);
    expect(salvo.historico).toEqual(antes.historico);
    expect(salvo.sessao.secaoId).toBe(antes.sessao.secaoId);
    expect(salvo.sessao.secoesConcluidas).toEqual(
      antes.sessao.secoesConcluidas,
    );
    expect(salvo.revisoesArtigos[chaveB]).toEqual(originais[chaveB]);
    const anterior = salvo.revisoesArtigos[chaveA];
    expect(anterior.card.cardId).toBe(originais[chaveA].card.cardId);
    expect(anterior.historico).toHaveLength(1);
    const vence = anterior.card.dueAt;
    expect(+vence).toBeGreaterThan(+agora);
    await expect(controles(a).locator("time")).toHaveAttribute(
      "datetime",
      vence.toISOString(),
    );
    await botao(page, "Salvar e sair").tap();
    await expect(titulo(page)).toHaveText("Hoje");
    const aviso = page.getByRole("button", {
      name: /^Para revisar.*Na fila: 1 artigo/,
    });
    await page.clock.fastForward(+vence - +agora - 1);
    await expect(aviso).toHaveCount(0);
    await page.clock.runFor(1);
    await expect(aviso).toBeVisible();
    // O artigo vencido entra na contagem do cabeçalho e na fila de Revisar.
    const cabecalho = page.locator("header");
    await expect(
      cabecalho.getByRole("button", { name: "Revisar agora" }),
    ).toHaveAttribute("data-a", "revisar");
    await cabecalho.getByRole("button", { name: "Revisar 1 pendente" }).tap();
    await expect(titulo(page)).toHaveText("Revisar");
    await expect(
      page.locator('.revisar-fila [data-fila-item="' + chaveA + '"]'),
    ).toContainText("Prioridade");
    await botao(page, "Iniciar revisões").tap();
    await expect(
      page.getByRole("heading", { name: "Item 1 de 1" }),
    ).toBeVisible();
    const lei = artigo(a);
    const letra = page.locator(".letra-do-item");
    await expect(letra).toHaveCount(0);
    await botao(page, "Revelar artigo").tap();
    await expect(letra.getByText(lei.texto, { exact: true })).toBeVisible();
    await expect(page.locator(".avaliacoes-artigo .intervalo")).toHaveCount(2);
    await botao(page, "Entendi").tap();
    await expect(titulo(page)).toHaveText("Revisão concluída");
    await expect(
      page.getByText(/^Artigos relidos nesta rodada · 1 /),
    ).toBeVisible();
    const atualizado = (await lerBanco(page)).estado;
    const novo = atualizado.revisoesArtigos[chaveA];
    expect(novo.escolha).toBe("entendi");
    expect(novo.card.cardId).toBe(anterior.card.cardId);
    expect(+novo.card.dueAt).toBeGreaterThan(+vence);
    expect(novo.historico).toHaveLength(2);
    expect(atualizado.revisoesArtigos[chaveB]).toEqual(originais[chaveB]);
    expect(atualizado.cards).toEqual(antes.cards);
    expect(atualizado.historico).toEqual(antes.historico);
    await page.reload();
    await expect(titulo(page)).toHaveText("Revisão concluída");
    await botao(page, "Voltar para Hoje").tap();
    await expect(titulo(page)).toHaveText("Hoje");
    await expect(aviso).toHaveCount(0);
    await botao(page, "Continuar de onde parei").tap();
    await expect(titulo(page)).toHaveText(unidade.secoes[0].titulo);
    await expect(entendiA).toHaveAttribute("aria-pressed", "true");
    await expect(controles(a).locator("time")).toHaveAttribute(
      "datetime",
      novo.card.dueAt.toISOString(),
    );
  });

  test("a 320 px o rodapé permite avançar por toque e o título recebe foco no topo", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await iniciar(page);
    const indice = page.locator("details[data-indice]");
    await expect(indice).toHaveJSProperty("open", false);
    await expect(botao(page, "Modo livre")).toBeHidden();
    await expect(titulo(page)).toBeInViewport();
    const proxima = botao(page, "Perguntas da seção");
    await expect(proxima).toBeInViewport();
    const documento = await page.evaluate(() => ({
      largura: globalThis.document.documentElement.clientWidth,
      conteudo: globalThis.document.documentElement.scrollWidth,
    }));
    expect(documento.conteudo).toBeLessThanOrEqual(documento.largura + 1);
    await proxima.tap();
    await expect(titulo(page)).toHaveText("Pergunta 1 de 1");
    await expect(titulo(page)).toBeFocused();
    await expect(titulo(page)).toBeInViewport();
    expect(await page.evaluate(() => globalThis.scrollY)).toBe(0);
    await botao(page, "Salvar e sair").tap();
    await botao(page, "Continuar de onde parei").tap();
    await expect(titulo(page)).toHaveText("Pergunta 1 de 1");
  });

  test("o toque confirma e remove o grifo selecionado, preservado na retomada", async ({
    page,
  }) => {
    await iniciar(page);
    const bloco = page.locator("[data-grifos]").first();
    const texto = bloco.locator("[data-texto-grifavel]");

    // As alças pertencem ao sistema móvel. Reproduza a seleção resultante e
    // confirme com um toque, que no navegador pode desfazer a seleção original.
    await texto.evaluate((el) => {
      const documento = el.ownerDocument;
      const arvore = documento.createTreeWalker(
        el,
        globalThis.NodeFilter.SHOW_TEXT,
      );
      const palavra = "herança";
      for (let no = arvore.nextNode(); no; no = arvore.nextNode()) {
        const inicio = no.textContent.indexOf(palavra);
        if (inicio < 0) continue;
        const intervalo = documento.createRange();
        intervalo.setStart(no, inicio);
        intervalo.setEnd(no, inicio + palavra.length);
        const selecao = documento.getSelection();
        selecao.removeAllRanges();
        selecao.addRange(intervalo);
        return;
      }
      throw Error("Palavra ausente na referência");
    });
    const barra = page.getByRole("toolbar", { name: "Marca-texto" });
    await expect(barra).toBeVisible();
    await expect(
      barra.getByRole("button", { name: "Remover grifo" }),
    ).toBeHidden();
    await barra.getByRole("button", { name: "Regra" }).tap();
    await expect(texto.locator("mark.grifo-regra")).toHaveText("herança");
    await expect(barra).toBeHidden();
    await page.reload();
    await expect(texto.locator("mark.grifo-regra")).toHaveText("herança");
    const registro = (await lerBanco(page)).estado.grifos[0];
    expect(registro).toMatchObject({
      referenciaId: "cc.1784.v1",
      trecho: "herança",
      funcao: "regra",
    });
    // Selecionar um trecho grifado oferece a remoção na mesma barra.
    await texto.locator("mark").evaluate((el) => {
      const intervalo = el.ownerDocument.createRange();
      intervalo.selectNodeContents(el);
      const selecao = el.ownerDocument.getSelection();
      selecao.removeAllRanges();
      selecao.addRange(intervalo);
    });
    await barra.getByRole("button", { name: "Remover grifo" }).tap();
    await expect(page.locator("[data-status-grifo]")).toHaveText(
      "Grifo removido.",
    );
    await page.reload();
    await expect(titulo(page)).toHaveText(unidade.secoes[0].titulo);
    await expect(texto.locator("mark.grifo")).toHaveCount(0);
    expect((await lerBanco(page)).estado.grifos).toEqual([]);
    // Um único acesso por teclado na seção, não um por artigo.
    await expect(page.locator(".grifo-teclado")).toHaveCount(1);
    await page.locator(".grifo-teclado > summary").tap();
    const campo = page.locator("[data-selecao-grifo]");
    await campo.tap();
    await page.keyboard.press("Control+Home");
    for (let i = 0; i < 3; i++) await page.keyboard.press("Shift+ArrowRight");
    await page.keyboard.press("Tab");
    await expect(barra.getByRole("button", { name: "Regra" })).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(barra.getByRole("button", { name: "Prazo" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(texto.locator("mark.grifo-prazo")).toHaveText("Art");
    await expect(campo).toBeFocused();
    await lerAteRecuperacao(page);
    await expect(
      page.locator(
        "main mark,main [data-grifos],main [data-grifo-secao],main [data-contexto-abrir]",
      ),
    ).toHaveCount(0);
    expect(
      (await lerBanco(page)).estado.grifos.map((g) => [g.trecho, g.funcao]),
    ).toEqual([["Art", "prazo"]]);
  });

  test("o contexto integral do recorte mantém a seção, a rolagem e o foco de origem", async ({
    page,
  }) => {
    await iniciar(page);
    await irParaSecao(page, 4);
    const abrir = page.locator(
      '[data-contexto-abrir][data-dispositivo="cpc.616.v1"]',
    );
    await abrir.evaluate((b) => b.scrollIntoView({ block: "center" }));
    const y = await page.evaluate(() => globalThis.scrollY);
    expect(y).toBeGreaterThan(100);
    const main = page.getByRole("main");
    const arvore = await main.ariaSnapshot();
    expect(arvore).toContain("Têm, contudo, legitimidade concorrente");
    expect(arvore).toContain("VI - o credor do herdeiro");
    expect(arvore).toMatch(/recorte/i);
    expect(arvore).not.toContain("VII - o Ministério Público");
    for (const sair of ["botão", "Escape", "Voltar"]) {
      await abrir.tap();
      const dialogo = page.getByRole("dialog");
      await expect(dialogo).toBeVisible();
      await expect(dialogo).toContainText("VII - o Ministério Público");
      await expect(dialogo).toContainText("IX - o administrador judicial");
      if (sair === "Escape") await page.keyboard.press("Escape");
      else if (sair === "Voltar") await page.goBack();
      else await dialogo.locator("[data-contexto-fechar]").tap();
      await expect(dialogo).toHaveCount(0);
      await expect(abrir).toBeFocused();
      await expect(titulo(page)).toHaveText(unidade.secoes[4].titulo);
      expect(
        Math.abs((await page.evaluate(() => globalThis.scrollY)) - y),
      ).toBeLessThanOrEqual(2);
    }
    await expect(botao(page, "Salvar e sair")).toBeVisible();
  });
});

test("alternar entre sessão e Lei preserva seção, pergunta, revelação e rascunho; Rever seção reinicia (A41)", async ({
  page,
}) => {
  await iniciar(page);
  const idx = unidade.secoes.findIndex((_, i) => perguntasDa(i).length >= 2);
  expect(idx).toBeGreaterThanOrEqual(0);
  if (idx > 0) await irParaSecao(page, idx);
  const total = perguntasDa(idx).length;
  const resumo = `Seção ${idx + 1} de ${unidade.secoes.length} · Pergunta 2 de ${total}`;

  await botao(page, "Perguntas da seção").click();
  await expect(titulo(page)).toHaveText("Pergunta 1 de " + total);
  // Avança para a segunda pergunta da seção.
  await botao(page, "Revelar resposta").click();
  await botao(page, "Acertei").click();
  await expect(titulo(page)).toHaveText("Pergunta 2 de " + total);

  // Escreve rascunho e revela a resposta antes de consultar a Lei.
  await page.getByText("Escrever resposta", { exact: true }).click();
  const rascunho =
    "A aceitação e a renúncia produzem efeitos desde a abertura.";
  const campo = page.getByRole("textbox", { name: "Seu rascunho" });
  await campo.fill(rascunho);
  await botao(page, "Revelar resposta").click();
  await expect(page.locator("h2[data-resposta]").first()).toBeVisible();

  // Sai para a Lei direto do cabeçalho da sessão e retorna sem perder estado.
  await botao(page, "Consultar na Lei").click();
  await expect(
    page.getByRole("heading", { name: "Lei", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".acervo-previa")).toContainText(resumo);
  await botao(page, "Retomar sessão").click();
  await expect(titulo(page)).toHaveText("Pergunta 2 de " + total);
  await expect(page.locator("h2[data-resposta]").first()).toBeVisible();
  await expect(campo).toHaveValue(rascunho);

  // Também preserva ao sair para Hoje e retomar.
  await botao(page, "Salvar e sair").click();
  await expect(page.locator("main")).toContainText(resumo);
  await botao(page, "Continuar de onde parei").click();
  await expect(titulo(page)).toHaveText("Pergunta 2 de " + total);
  await expect(page.locator("h2[data-resposta]").first()).toBeVisible();
  await expect(campo).toHaveValue(rascunho);

  // Reset explícito via Rever seção volta à leitura e reinicia na pergunta 1,
  // preservando cartões e histórico já gravados.
  const antes = await lerBanco(page);
  await botao(page, "Rever seção").click();
  await expect(titulo(page)).toHaveText(unidade.secoes[idx].titulo);
  await botao(page, "Perguntas da seção").click();
  await expect(titulo(page)).toHaveText("Pergunta 1 de " + total);
  await expect(botao(page, "Revelar resposta")).toBeVisible();
  await expect(page.locator("main")).toContainText(
    "Consulta · a agenda será preservada.",
  );
  const depois = await lerBanco(page);
  expect(depois.estado.historico).toHaveLength(antes.estado.historico.length);
  expect(Object.keys(depois.estado.cards)).toEqual(
    Object.keys(antes.estado.cards),
  );
});

test("trilha guiada bloqueia seção futura com aviso reversível e alterna para Modo livre (A41)", async ({
  page,
}) => {
  await iniciar(page);
  await expect(botao(page, "Trilha guiada")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const segunda = page.locator(
    '[data-a="ir-secao/' + unidade.secoes[1].id + '"]',
  );
  if (!(await segunda.isVisible()))
    await page.getByText("Índice de seções", { exact: true }).click();
  await expect(segunda).toHaveAttribute("data-bloqueada", "true");
  await expect(segunda).toContainText("Bloqueada");

  // Clicar em seção bloqueada mantém a seção atual e exibe aviso discreto.
  await segunda.click();
  await expect(titulo(page)).toHaveText(unidade.secoes[0].titulo);
  const aviso = page.locator("[data-aviso-trilha]");
  await expect(aviso).toBeVisible();
  await expect(aviso).toContainText(unidade.secoes[1].titulo);

  // Fechar o aviso mantém na trilha guiada.
  await botao(page, "Continuar na trilha").click();
  await expect(aviso).toHaveCount(0);
  await expect(titulo(page)).toHaveText(unidade.secoes[0].titulo);

  // Ativar modo livre pelo aviso libera e abre diretamente a seção clicada.
  if (!(await segunda.isVisible()))
    await page.getByText("Índice de seções", { exact: true }).click();
  await segunda.click();
  await botao(page, "Ativar modo livre e abrir").click();
  await expect(titulo(page)).toHaveText(unidade.secoes[1].titulo);
  await expect(botao(page, "Modo livre")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Preferência persiste após recarga e pode ser revertida para Trilha guiada.
  await page.reload();
  await expect(botao(page, "Modo livre")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await botao(page, "Trilha guiada").click();
  await expect(botao(page, "Trilha guiada")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const quinta = page.locator(
    '[data-a="ir-secao/' + unidade.secoes[4].id + '"]',
  );
  if (!(await quinta.isVisible()))
    await page.getByText("Índice de seções", { exact: true }).click();
  await expect(quinta).toHaveAttribute("data-bloqueada", "true");
});

test("aplicação exige conferir solução antes de autoavaliar e preserva estado ao consultar a Lei (A41)", async ({
  page,
}) => {
  await iniciar(page);
  for (let i = 0; i < unidade.secoes.length; i++) await responderSecao(page, i);
  await expect(titulo(page)).toHaveText("Aplicação prática");

  // Antes de conferir, os botões de autoavaliação não ficam disponíveis.
  await expect(botao(page, "Conferir solução")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Acertei ·/ })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /^Preciso rever ·/ }),
  ).toHaveCount(0);

  await page.getByText("Escrever resposta", { exact: true }).click();
  const rascunho = "Aplicar as regras da aceitação e da renúncia ao caso.";
  const campo = page.getByRole("textbox", { name: "Seu rascunho" });
  await campo.fill(rascunho);
  await botao(page, "Conferir solução").click();
  await expect(page.locator(".solucao").first()).toBeVisible();
  await expect(botao(page, "Acertei · próximo caso")).toBeVisible();
  await expect(botao(page, "Preciso rever · próximo caso")).toBeVisible();

  // Consultar a Lei e retomar mantém solução revelada e rascunho.
  await botao(page, "Consultar na Lei").click();
  await botao(page, "Retomar sessão").click();
  await expect(titulo(page)).toHaveText("Aplicação prática");
  await expect(page.locator(".solucao").first()).toBeVisible();
  await expect(campo).toHaveValue(rascunho);
  await botao(page, "Acertei · próximo caso").click();
  const { estado } = await lerBanco(page);
  expect(estado.casos).toHaveLength(1);
  expect(estado.casos[0].acerto).toBe(true);
});
