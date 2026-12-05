import { test, expect } from "@playwright/test";
import { DefaultScheduler } from "ts-fsrs";
import { lerBanco, semearLegado } from "./banco.js";

test.use({ timezoneId: "America/Fortaleza" });
const botao = (page, nome) =>
  page.getByRole("button", { name: nome, exact: true });
const revisoes = (page) =>
  page.getByRole("button", { name: "Iniciar revisões", exact: true });
const primeira = "renuncia.autorizacao";
const segunda = "renuncia.habilitacao";
const inicio = new Date("2026-12-15T02:59:30.000Z");

async function estadoComCartoes(tentativas) {
  const motor = await DefaultScheduler();
  const cards = {},
    historico = [];
  for (const { id, now, grade } of tentativas) {
    const { card, revlog } = motor.review({
      card: motor.newCard({ now }),
      grade,
      now,
    });
    cards[id] = card;
    historico.push({ id, revisao: false, registro: revlog });
  }
  return { cards, historico, casos: [] };
}

const notas = [
  "Errei ou faltou algo essencial",
  "Acertei com dificuldade",
  "Acertei",
  "Acertei com facilidade",
];
for (const [indice, rotulo] of notas.entries()) {
  test(
    "a nota " + rotulo + " aplica a transição nativa ao mesmo cartão",
    async ({ page }) => {
      const legado = await estadoComCartoes([
        { id: primeira, now: inicio, grade: 1 },
      ]);
      const card = legado.cards[primeira];
      const now = card.dueAt;
      const esperado = (await DefaultScheduler()).review({
        card: globalThis.structuredClone(card),
        grade: indice + 1,
        now,
      });
      await semearLegado(page, legado);
      await page.clock.setFixedTime(now);
      await page.goto("/");
      await revisoes(page).click();
      await expect(botao(page, rotulo)).toHaveCount(0);
      await botao(page, "Revelar resposta").click();
      await expect(
        page.getByRole("heading", { name: "Salvar para revisão" }),
      ).toBeVisible();
      await botao(page, rotulo).click();
      await expect(
        page.getByRole("heading", { name: "Revisão concluída" }),
      ).toBeVisible();
      const { estado } = await lerBanco(page);
      const recibo = page.locator("[data-cartao-salvo]");
      await expect(recibo).toContainText(rotulo);
      await expect(recibo.locator("time")).toHaveAttribute(
        "datetime",
        estado.cards[primeira].dueAt.toISOString(),
      );
      // Node e Chromium podem arredondar a fração de dia no último bit.
      expect(estado.cards[primeira]).toEqual({
        ...esperado.card,
        scheduledDays: expect.closeTo(esperado.card.scheduledDays, 12),
      });
      expect(estado.historico).toHaveLength(2);
      expect(estado.historico[1]).toMatchObject({
        id: primeira,
        revisao: true,
        registro: esperado.revlog,
        motor: {
          biblioteca: "ts-fsrs",
          parametros: (await DefaultScheduler()).config,
        },
      });
    },
  );
}

test("cada primeira nota salva o cartão em um gesto e confirma o vencimento da pergunta avaliada", async ({
  page,
}) => {
  await page.clock.setFixedTime(inicio);
  await page.goto("/#/acervo/civil.sucessoes.credores");
  await page.locator('[data-a="ler"]').click();
  await page.locator('[data-a="perguntas"]').click();
  const recibo = page.locator("[data-cartao-salvo]");
  const ids = (await lerBanco(page)).estado.sessao.ids;
  for (const [i, id] of ids.entries()) {
    await botao(page, "Revelar resposta").click();
    const avaliacoes = page.getByRole("heading", {
      name: "Salvar para revisão",
    });
    await expect(avaliacoes).toBeVisible();
    await expect(
      page.locator(".estudo-avaliacao ~ .fundamentos-item"),
    ).toBeVisible();
    const antes = (await lerBanco(page)).estado;
    expect(antes.cards[id]).toBeUndefined();
    // As notas diferentes deixam explícito que o recibo é do cartão anterior.
    await botao(page, notas[i]).click();
    await expect(recibo).toHaveAttribute("data-cartao-salvo", id);
    const depois = (await lerBanco(page)).estado;
    expect(depois.historico.length).toBe(antes.historico.length + 1);
    const quando = depois.cards[id].dueAt;
    await expect(recibo.locator("time")).toHaveAttribute(
      "datetime",
      quando.toISOString(),
    );
    const local = new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "medium",
      timeZone: "America/Fortaleza",
    }).format(quando);
    await expect(recibo.locator("time")).toHaveText(local);
    await expect(recibo).toContainText(notas[i]);
    if (i === 0) {
      await page.reload();
      await expect(recibo).toHaveAttribute("data-cartao-salvo", id);
    }
  }
  const antesDoCaso = (await lerBanco(page)).estado;
  await page.locator('[data-a="abrir"]').click();
  await expect(
    page.getByRole("heading", { name: "Salvar para revisão" }),
  ).toHaveCount(0);
  await page.locator('[data-a="erro"]').click();
  await expect(
    page.getByRole("heading", { name: "Rodada concluída" }),
  ).toBeVisible();
  await expect(recibo).toHaveCount(0);
  const fim = (await lerBanco(page)).estado;
  expect(fim.cards).toEqual(antesDoCaso.cards);
  expect(fim.historico).toEqual(antesDoCaso.historico);
  expect(fim.casos.at(-1).acerto).toBe(false);
});

test("Hoje atualiza no instante do vencimento e a rodada conserva sua lista", async ({
  page,
}) => {
  const legado = await estadoComCartoes([
    { id: primeira, now: inicio, grade: 1 },
    { id: segunda, now: new Date(+inicio + 20_000), grade: 1 },
  ]);
  const vencePrimeira = legado.cards[primeira].dueAt;
  const venceSegunda = legado.cards[segunda].dueAt;
  await semearLegado(page, legado);
  await page.clock.install({ time: inicio });
  const antesDaVirada = new Date(+inicio + 25_000);
  await page.clock.pauseAt(antesDaVirada);
  await page.goto("/");
  await expect(page.getByText(/Próxima revisão/)).toBeVisible();
  const dataLocal = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Fortaleza",
  }).format(vencePrimeira);
  await expect(page.locator("main time")).toHaveAttribute(
    "datetime",
    vencePrimeira.toISOString(),
  );
  await expect(page.locator("main time")).toHaveText(dataLocal);
  await page.clock.runFor(+vencePrimeira - +antesDaVirada - 1);
  await expect(revisoes(page)).toHaveCount(0);
  const busca = page.getByRole("searchbox");
  await busca.fill("renúncia");
  await busca.evaluate((campo) => campo.setSelectionRange(1, 5, "backward"));
  await page.clock.runFor(1);
  await expect(busca).toBeFocused();
  await expect(busca).toHaveValue("renúncia");
  expect(
    await busca.evaluate((campo) => [
      campo.selectionStart,
      campo.selectionEnd,
      campo.selectionDirection,
    ]),
  ).toEqual([1, 5, "backward"]);
  await expect(revisoes(page)).toBeVisible();
  await revisoes(page).click();
  await expect(
    page.getByRole("heading", { name: "Pergunta 1 de 1" }),
  ).toBeVisible();
  await page.clock.runFor(+venceSegunda - +vencePrimeira);
  expect((await lerBanco(page)).estado.sessao.ids).toEqual([primeira]);
  await botao(page, "Revelar resposta").click();
  await botao(page, "Errei ou faltou algo essencial").click();
  await expect(
    page.getByRole("heading", { name: "Revisão concluída" }),
  ).toBeVisible();
  await expect(
    page.getByText("1 pergunta para revisar agora.", { exact: true }),
  ).toBeVisible();
  const novoVencimento = (await lerBanco(page)).estado.cards[primeira].dueAt;
  await botao(page, "Voltar para Hoje").click();
  await expect(revisoes(page)).toBeVisible();
  await revisoes(page).click();
  await expect(
    page.getByRole("heading", { name: "Pergunta 1 de 1" }),
  ).toBeVisible();
  expect((await lerBanco(page)).estado.sessao.ids).toEqual([segunda]);
  await botao(page, "Revelar resposta").click();
  await botao(page, "Acertei com facilidade").click();
  await expect(
    page.getByRole("heading", { name: "Revisão concluída" }),
  ).toBeVisible();
  await expect(page.getByText(/Próxima revisão/)).toBeVisible();
  await botao(page, "Voltar para Hoje").click();
  // O avanço do relógio do sistema simula o tempo decorrido sem timers em uma aba suspensa.
  await page.clock.setSystemTime(novoVencimento);
  await page.evaluate(() =>
    globalThis.document.dispatchEvent(new globalThis.Event("visibilitychange")),
  );
  await expect(revisoes(page)).toBeVisible();
  await revisoes(page).click();
  await expect(
    page.getByRole("heading", { name: "Pergunta 1 de 1" }),
  ).toBeVisible();
  expect((await lerBanco(page)).estado.sessao.ids).toEqual([primeira]);
});

test("reler uma pergunta já avaliada permite conferir sem alterar o histórico ou o vencimento", async ({
  page,
}) => {
  const legado = await estadoComCartoes(
    [primeira, segunda, "inventario.legitimidade"].map((id) => ({
      id,
      now: inicio,
      grade: 4,
    })),
  );
  await semearLegado(page, legado);
  await page.clock.setFixedTime(new Date(+inicio + 60_000));
  await page.goto("/");
  await botao(page, "Acervo").click();
  await page
    .getByRole("searchbox")
    .fill("Proteção dos credores na renúncia à herança");
  await botao(page, "Reler unidade").click();
  await botao(page, "Iniciar recuperação ativa").click();
  await botao(page, "Revelar resposta").click();
  for (const rotulo of notas) await expect(botao(page, rotulo)).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Salvar para revisão" }),
  ).toHaveCount(0);
  await botao(page, "Continuar consulta").click();
  await expect(
    page.getByRole("heading", { name: "Pergunta 2 de 3" }),
  ).toBeVisible();
  await expect(botao(page, "Revelar resposta")).toBeVisible();
  const { estado } = await lerBanco(page);
  await expect(page.locator("[data-cartao-salvo]")).toHaveCount(0);
  expect(estado.cards).toEqual(legado.cards);
  expect(estado.historico.map((h) => h.registro)).toEqual(
    legado.historico.map((h) => h.registro),
  );
});

test("a conclusão de rodada com item retirado informa ausência de agenda", async ({
  page,
}) => {
  await semearLegado(page, {
    cards: {},
    historico: [],
    casos: [],
    sessao: {
      revisao: true,
      etapa: "recuperação",
      ids: ["pergunta.retirada"],
      i: 0,
      aberta: false,
    },
  });
  await page.goto("/");
  await botao(page, "Retomar revisão").click();
  await botao(page, "Continuar com o item disponível").click();
  await expect(
    page.getByRole("heading", { name: "Revisão concluída" }),
  ).toBeVisible();
  await expect(
    page.getByText("Ainda não há revisões agendadas.", { exact: true }),
  ).toBeVisible();
  await expect(page.locator("main time")).toHaveCount(0);
  await expect(page.getByRole("main")).not.toContainText(/amanhã/i);
  expect((await lerBanco(page)).estado.historico).toEqual([]);
});
