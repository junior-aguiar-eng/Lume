import { expect, test } from "@playwright/test";
import { lerBanco } from "./banco.js";
import { abrirSucessoes } from "./indice.js";

// E17 (V21, V22): fixar o capítulo com os casos que o tocam. Roda no build
// público, onde o mapa em amostra e o caso integrado da Ana não aparecem.

const botao = (page, name) => page.getByRole("button", { name, exact: true });

async function abrirCapitulo(page, nome) {
  await abrirSucessoes(page);
  await page.getByRole("button", { name: nome }).click();
  await expect(page.locator("[data-capitulo-barra]")).toBeVisible();
}

// Os casos de cada grupo do bloco, pelo ID do caso e na ordem do acervo.
async function casosDoBloco(page) {
  const bloco = page.locator("[data-fixar-capitulo]");
  await expect(bloco).toBeVisible();
  const grupo = async (titulo) => {
    const secao = bloco.locator("h3", { hasText: titulo });
    if (!(await secao.count())) return [];
    return bloco
      .locator(`h3:has-text("${titulo}") ~ ul.lei-casos`)
      .first()
      .locator("[data-caso]")
      .evaluateAll((itens) =>
        itens.map((item) => item.dataset.caso.split("/")[1]),
      );
  };
  return {
    proprios: await grupo("Deste capítulo"),
    cruzam: await grupo("Cruzam capítulos"),
  };
}

test("V21 (R04): cada capítulo do piloto mostra os casos que o tocam, e os que cruzam abrem depois da leitura", async ({
  page,
}) => {
  await abrirCapitulo(page, /Da Aceitação e Renúncia da Herança/);
  const aceitacao = await casosDoBloco(page);
  expect(aceitacao.proprios.sort()).toEqual([
    "sucessoes.caso.duas-filhas",
    "sucessoes.caso.duas-sucessoes",
    "sucessoes.caso.guarda-e-silencio",
  ]);
  expect(aceitacao.cruzam.sort()).toEqual([
    "civil.sucessoes.indignidade.caso-bia",
    "sucessoes.caso.duas-dividas",
  ]);
  // O que cruza fica trancado e diz o que falta ler fora do capítulo.
  const dividas = page.locator('[data-caso$="/sucessoes.caso.duas-dividas"]');
  await expect(dividas).toContainText(
    "Libera quando você ler também Código de Processo Civil, arts. 615, 616 e 642.",
  );
  await expect(dividas).toHaveAttribute("data-trancado", "");
  await expect(dividas.getByRole("button")).toHaveCount(0);

  await page.getByRole("button", { name: /← Sucessões/ }).click();
  await page.getByRole("button", { name: /Dos Excluídos da Sucessão/ }).click();
  const excluidos = await casosDoBloco(page);
  expect(excluidos.proprios.sort()).toEqual([
    "civil.sucessoes.indignidade.caso-alice",
    "civil.sucessoes.indignidade.caso-elisa",
    "civil.sucessoes.indignidade.caso-luisa",
    "civil.sucessoes.indignidade.caso-otavio",
  ]);
  expect(excluidos.cruzam).toEqual(["civil.sucessoes.indignidade.caso-bia"]);
  await expect(
    page.locator('[data-caso$="/civil.sucessoes.indignidade.caso-bia"]'),
  ).toContainText("Libera quando você ler também Código Civil, art. 1.811.");

  // Capítulo que nenhum caso cita diz isso, sem inventar caso.
  await page.getByRole("button", { name: /← Sucessões/ }).click();
  // Há mais de um "Disposições Gerais" no código; o primeiro é o do início.
  await page
    .getByRole("button", { name: /Disposições Gerais/ })
    .first()
    .click();
  await expect(page.locator("[data-fixar-capitulo]")).toContainText(
    "Este capítulo ainda não tem caso.",
  );
  await expect(page.locator("[data-caso]")).toHaveCount(0);
});

test("V22 (R06): o caso do capítulo segue quesito a quesito e registra como na sessão, sem tocar a sessão aberta", async ({
  page,
}) => {
  const erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  // Uma sessão aberta na leitura da unidade que o capítulo cobre.
  await page.goto("/#/lei/civil.sucessoes.aceitacao-renuncia");
  await botao(page, "Iniciar leitura").click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const antes = (await lerBanco(page)).estado;
  expect(antes.sessao?.etapa).toBe("leitura");

  await botao(page, "Consultar na Lei").click();
  await abrirSucessoes(page, { ir: false });
  await page
    .getByRole("button", { name: /Da Aceitação e Renúncia da Herança/ })
    .click();
  await page
    .locator('[data-caso$="/sucessoes.caso.guarda-e-silencio"]')
    .click();

  // Um quesito por vez (R06): a resposta e Acertei/Errei só depois de conferir.
  await expect(page.getByRole("heading", { name: "Caso" })).toBeFocused();
  const posicao = page.locator("[data-caso-posicao]");
  await expect(posicao).toHaveText("Quesito 1 de 2");
  await expect(page.locator(".lei-caso-quesito")).toContainText(
    "Antes da intimação",
  );
  await expect(page.getByText("Qual é o efeito do silêncio")).toHaveCount(0);
  await expect(botao(page, "Acertei")).toHaveCount(0);
  await expect(page.locator("[data-resposta]")).toHaveCount(0);
  await botao(page, "Responda de cabeça e confira").click();
  await expect(page.locator("[data-resposta]")).toBeFocused();
  await expect(botao(page, "Conferir solução")).toHaveCount(0);
  await botao(page, "Errei").click();
  // Errei pergunta o motivo (R09); a escolha leva ao quesito seguinte.
  const porque = page.getByRole("group", { name: "Por quê?" });
  await expect(porque.getByRole("button")).toHaveText([
    "Não sabia o artigo",
    "Não liguei a outra norma",
    "Apliquei errado",
    "Pular",
  ]);
  await expect(porque.getByRole("button").first()).toBeFocused();
  await expect(botao(page, "Acertei")).toHaveCount(0);
  await porque
    .getByRole("button", { name: "Não liguei a outra norma" })
    .click();
  // O primeiro quesito não grava nada: o caso segue ao segundo.
  await expect(posicao).toHaveText("Quesito 2 de 2");
  await expect(page.locator(".lei-caso-quesito")).toBeFocused();
  await expect(page.locator(".lei-caso-quesito")).toContainText(
    "Qual é o efeito do silêncio",
  );
  await expect(page.locator("[data-resposta]")).toHaveCount(0);
  expect((await lerBanco(page)).estado.casos).toEqual([]);
  // Recarregar mantém o quesito em que o caso está.
  await page.reload();
  await expect(posicao).toHaveText("Quesito 2 de 2");
  await botao(page, "Responda de cabeça e confira").click();
  await botao(page, "Acertei").click();

  // De volta ao bloco, com o resultado à mostra.
  await expect(
    page.getByRole("heading", { name: "Fixar este capítulo" }),
  ).toBeFocused();
  await expect(page.locator("[data-aviso-instituto]")).toContainText(
    "Resultado registrado: preciso rever (1 de 2 quesitos certos).",
  );
  await expect(
    page.locator('[data-caso$="/sucessoes.caso.guarda-e-silencio"]'),
  ).toContainText("último resultado: preciso rever");

  await expect
    .poll(async () => (await lerBanco(page)).estado.casos.length)
    .toBe(1);
  const depois = (await lerBanco(page)).estado;
  const [evento] = depois.casos;
  expect(evento).toMatchObject({
    unidadeId: "civil.sucessoes.aceitacao-renuncia",
    casoId: "sucessoes.caso.guarda-e-silencio",
    acerto: false,
    revisao: false,
    motivos: ["norma"],
  });
  // Sem sessão: o evento não conta como caso respondido da sessão aberta nem
  // como conclusão da unidade, e a sessão segue exatamente como estava.
  expect(evento.sessaoId).toBeUndefined();
  expect(evento.fundamentacaoEsperada.length).toBeGreaterThan(0);
  expect(depois.sessao).toEqual(antes.sessao);
  expect(depois.conclusoes ?? []).toEqual([]);
  expect(erros).toEqual([]);
});

test("V26 (E19): errar e pular o motivo grava o erro sem motivo", async ({
  page,
}) => {
  await page.goto("/#/lei");
  await abrirSucessoes(page, { ir: false });
  await page
    .getByRole("button", { name: /Da Aceitação e Renúncia da Herança/ })
    .click();
  await page
    .locator('[data-caso$="/sucessoes.caso.guarda-e-silencio"]')
    .click();
  const posicao = page.locator("[data-caso-posicao]");
  const porque = page.getByRole("group", { name: "Por quê?" });
  for (const n of [1, 2]) {
    await expect(posicao).toHaveText(`Quesito ${n} de 2`);
    await botao(page, "Responda de cabeça e confira").click();
    await botao(page, "Errei").click();
    await porque.getByRole("button", { name: "Pular" }).click();
  }
  await expect
    .poll(async () => (await lerBanco(page)).estado.casos.length)
    .toBe(1);
  const [evento] = (await lerBanco(page)).estado.casos;
  expect(evento).toMatchObject({
    casoId: "sucessoes.caso.guarda-e-silencio",
    acerto: false,
  });
  expect(evento.motivos).toBeUndefined();
  // O Progresso conta o caso errado e não inventa motivo.
  await page.goto("/#/progresso");
  await expect(page.locator("#indicadores")).toContainText("0 de 1");
  await expect(page.locator("#motivos")).toContainText(
    "Quando você errar um quesito de caso",
  );
});

test.describe("320 px", () => {
  test.use({ viewport: { width: 320, height: 700 } });

  test("o capítulo, o bloco de casos e o caso aberto cabem sem rolagem horizontal", async ({
    page,
  }) => {
    const estoura = () =>
      page.evaluate(
        () =>
          globalThis.document.documentElement.scrollWidth >
          globalThis.innerWidth,
      );
    await abrirCapitulo(page, /Da Aceitação e Renúncia da Herança/);
    expect(await estoura()).toBe(false);
    await page
      .locator('[data-caso$="/sucessoes.caso.guarda-e-silencio"]')
      .click();
    await botao(page, "Responda de cabeça e confira").click();
    await expect(botao(page, "Acertei")).toBeVisible();
    expect(await estoura()).toBe(false);
    // Acertei e Errei ficam acima do menu inferior, nunca sob ele (R06).
    const acertei = await botao(page, "Acertei").boundingBox();
    const menu = await page
      .getByRole("navigation", { name: "Navegação principal" })
      .boundingBox();
    expect(acertei.y + acertei.height).toBeLessThanOrEqual(menu.y);
  });
});
