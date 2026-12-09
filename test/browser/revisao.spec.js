import { test, expect } from "@playwright/test";
import { DefaultScheduler } from "ts-fsrs";
import { lerBanco, semearLegado } from "./banco.js";

test.use({ timezoneId: "America/Fortaleza" });
const botao = (page, nome) =>
  page.getByRole("button", { name: nome, exact: true });
const revisoes = (page) =>
  page.getByRole("button", { name: "Iniciar revisões", exact: true });
// Em Hoje (R02), a fila vencida é a linha "Para revisar" com "Venceram: …".
const paraRevisar = (page) =>
  page.getByRole("button", { name: /^Para revisar.*Venceram/ });
const primeira = "renuncia.autorizacao";
const segunda = "renuncia.habilitacao";
const inicio = new Date("2026-12-15T02:59:30.000Z");

async function estadoComCartoes(tentativas) {
  const motor = await DefaultScheduler({ maximumInterval: 60 });
  const cards = {},
    historico = [];
  for (const { id, now, grade } of tentativas) {
    const { card, revlog } = motor.review({
      card: motor.newCard({ now }),
      grade,
      now,
    });
    // Como no app: a primeira volta fica em até um dia.
    const umDia = new Date(+now + 86400000);
    cards[id] =
      card.dueAt > umDia ? { ...card, dueAt: umDia, scheduledDays: 1 } : card;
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
      const esperado = (
        await DefaultScheduler({ maximumInterval: 60, enableFuzz: true })
      ).review({
        card: globalThis.structuredClone(card),
        grade: indice + 1,
        now,
      });
      await semearLegado(page, legado);
      await page.clock.setFixedTime(now);
      await page.goto("/");
      await paraRevisar(page).click();
      await expect(botao(page, rotulo)).toHaveCount(0);
      await botao(page, "Revelar resposta").click();
      await botao(page, rotulo).click();
      await expect(
        page.getByRole("heading", { name: "Revisão concluída" }),
      ).toBeVisible();
      const { estado } = await lerBanco(page);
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
          parametros: (
            await DefaultScheduler({ maximumInterval: 60, enableFuzz: true })
          ).config,
        },
      });
    },
  );
}

test("ao abrir, cartões agendados antes dos limites voltam em um dia", async ({
  page,
}) => {
  // Agenda antiga: o primeiro "Acertei" podia levar a volta a quase cinco dias.
  const motor = await DefaultScheduler();
  const { card, revlog } = motor.review({
    card: motor.newCard({ now: inicio }),
    grade: 3,
    now: inicio,
  });
  expect(card.dueAt - inicio).toBeGreaterThan(86400000);
  await semearLegado(page, {
    cards: { [primeira]: card },
    historico: [{ id: primeira, revisao: false, registro: revlog }],
    casos: [],
  });
  await page.clock.setFixedTime(new Date(+inicio + 86400000));
  await page.goto("/#/revisar");
  await expect(
    page.getByRole("heading", { name: "1 pergunta para revisar agora" }),
  ).toBeVisible();
  const { estado } = await lerBanco(page);
  // Estabilidade, dificuldade e histórico ficam como estavam.
  expect(estado.cards[primeira]).toEqual({
    ...card,
    dueAt: new Date(+inicio + 86400000),
    scheduledDays: 1,
  });
  expect(estado.historico).toEqual([
    { id: primeira, revisao: false, registro: revlog },
  ]);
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
  await expect(paraRevisar(page)).toHaveCount(0);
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
  await expect(paraRevisar(page)).toBeVisible();
  await paraRevisar(page).click();
  await expect(
    page.getByRole("heading", { name: "Item 1 de 1" }),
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
  await expect(paraRevisar(page)).toBeVisible();
  await paraRevisar(page).click();
  await expect(
    page.getByRole("heading", { name: "Item 1 de 1" }),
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
  await expect(paraRevisar(page)).toBeVisible();
  await paraRevisar(page).click();
  await expect(
    page.getByRole("heading", { name: "Item 1 de 1" }),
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
  await botao(page, "Lei").click();
  await page
    .getByRole("searchbox")
    .fill("Proteção dos credores na renúncia à herança");
  await botao(page, "Reler unidade").click();
  await botao(page, "Perguntas da seção").click();
  await botao(page, "Revelar resposta").click();
  for (const rotulo of notas) await expect(botao(page, rotulo)).toHaveCount(0);
  await botao(page, "Continuar consulta").click();
  await expect(
    page.getByRole("heading", { name: "Pergunta 2 de 3" }),
  ).toBeVisible();
  await expect(botao(page, "Revelar resposta")).toBeVisible();
  const { estado } = await lerBanco(page);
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
  await page.getByRole("button", { name: /^Retomar revisão/ }).click();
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

test("Revisar mostra abas contadas que filtram a fila sem alterá-la", async ({
  page,
}) => {
  const legado = await estadoComCartoes([
    { id: primeira, now: new Date("2026-12-10T12:00:00.000Z"), grade: 3 },
    { id: segunda, now: new Date("2026-12-14T12:00:00.000Z"), grade: 3 },
  ]);
  await semearLegado(page, legado);
  await page.clock.setFixedTime(new Date("2026-12-15T15:00:00.000Z"));
  await page.goto("/#/revisar");
  const abas = page.getByRole("tablist", { name: "Grupos da fila" });
  const aba = (nome) => abas.getByRole("tab", { name: new RegExp("^" + nome) });
  await expect(aba("Todos")).toContainText("2");
  await expect(aba("Atrasadas")).toContainText("1");
  await expect(aba("De hoje")).toContainText("1");
  await expect(aba("Artigos")).toContainText("0");
  const itens = page.locator("[data-fila-item]:visible");
  await expect(itens).toHaveCount(2);
  await aba("Atrasadas").click();
  await expect(aba("Atrasadas")).toHaveAttribute("aria-selected", "true");
  await expect(itens).toHaveCount(1);
  // As setas movem entre as abas, como em qualquer lista de abas.
  await aba("Atrasadas").press("ArrowRight");
  await expect(aba("De hoje")).toBeFocused();
  await expect(aba("De hoje")).toHaveAttribute("aria-selected", "true");
  await expect(itens).toHaveCount(1);
  await aba("De hoje").press("End");
  await expect(aba("Artigos")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Nenhum item neste grupo.")).toBeVisible();
  await aba("Todos").click();
  await expect(itens).toHaveCount(2);
  // Filtrar não muda a rodada: ela começa com as duas perguntas.
  await revisoes(page).click();
  await expect(
    page.getByRole("heading", { name: "Item 1 de 2" }),
  ).toBeVisible();
});

test("fila clicável e abas em Revisar sincronizam o item ao centro sem perder a rodada (A44)", async ({
  page,
}) => {
  const legado = await estadoComCartoes([
    { id: primeira, now: new Date("2026-12-10T12:00:00.000Z"), grade: 3 },
    { id: segunda, now: new Date("2026-12-14T12:00:00.000Z"), grade: 3 },
  ]);
  await semearLegado(page, legado);
  await page.clock.setFixedTime(new Date("2026-12-15T15:00:00.000Z"));
  await page.goto("/#/revisar");
  await revisoes(page).click();
  await expect(
    page.getByRole("heading", { name: "Item 1 de 2" }),
  ).toBeVisible();

  // O primeiro item é atrasado; trocar para a aba "De hoje" sincroniza o item ao centro.
  const abas = page.getByRole("tablist", { name: "Grupos da fila" });
  const aba = (nome) => abas.getByRole("tab", { name: new RegExp("^" + nome) });
  await aba("De hoje").click();
  await expect(aba("De hoje")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(`[data-fila-item="${segunda}"]`)).toHaveAttribute(
    "aria-current",
    "step",
  );

  // Voltar para "Todos" e clicar diretamente no item pendente puxa-o ao centro.
  await aba("Todos").click();
  await page
    .locator(`[data-fila-item="${primeira}"] button.fila-botao`)
    .click();
  await expect(page.locator(`[data-fila-item="${primeira}"]`)).toHaveAttribute(
    "aria-current",
    "step",
  );
  await expect(
    page.getByRole("heading", { name: "Item 1 de 2" }),
  ).toBeVisible();
});

test("V09 (E07): Desfazer em Revisar reverte cartão, histórico e posição em 5s e exibe orientação de ponto crítico", async ({
  page,
}) => {
  const legado = await estadoComCartoes([
    { id: primeira, now: new Date("2026-12-10T12:00:00.000Z"), grade: 3 },
    { id: segunda, now: new Date("2026-12-14T12:00:00.000Z"), grade: 3 },
  ]);
  legado.cards[primeira].lapses = 4;
  await semearLegado(page, legado);
  await page.clock.install({ time: new Date("2026-12-15T15:00:00.000Z") });
  await page.goto("/#/revisar");
  await revisoes(page).click();

  // Orientação sóbria de ponto crítico (4 lapsos) aparece no painel direito.
  await expect(page.locator("[data-ponto-critico]")).toContainText(
    "Ponto crítico (4 lapsos)",
  );
  const antes = (await lerBanco(page)).estado;
  const cartaoAntes = globalThis.structuredClone(antes.cards[primeira]);
  const totalHistoricoAntes = antes.historico.length;

  await botao(page, "Revelar resposta").click();
  await botao(page, "Acertei").click();
  await expect(
    page.getByRole("heading", { name: "Item 2 de 2" }),
  ).toBeVisible();
  await expect(page.locator("[data-desfazer-revisao]")).toBeVisible();

  // Aciona "Desfazer" dentro da janela de 5 segundos.
  await botao(page, "Desfazer").click();
  await expect(
    page.getByRole("heading", { name: "Item 1 de 2" }),
  ).toBeVisible();
  await expect(page.locator("[data-desfazer-revisao]")).toHaveCount(0);

  const depoisUndo = (await lerBanco(page)).estado;
  expect(depoisUndo.cards[primeira]).toEqual(cartaoAntes);
  expect(depoisUndo.historico).toHaveLength(totalHistoricoAntes);
  expect(depoisUndo.sessao.i).toBe(0);
  expect(depoisUndo.sessao.perguntaId).toBe(primeira);

  // Reavalia sem duplicar e verifica que a faixa some após 5 segundos.
  await botao(page, "Acertei com dificuldade").click();
  await expect(
    page.getByRole("heading", { name: "Item 2 de 2" }),
  ).toBeVisible();
  await expect(page.locator("[data-desfazer-revisao]")).toBeVisible();
  const aposReavaliar = (await lerBanco(page)).estado;
  expect(aposReavaliar.historico).toHaveLength(totalHistoricoAntes + 1);
  await page.clock.runFor(5100);
  await expect(page.locator("[data-desfazer-revisao]")).toHaveCount(0);
});
