import { expect, test } from "@playwright/test";
import { avaliar } from "../../src/dominio/revisao.js";
import { lerBanco, semearLegado } from "./banco.js";

test.use({ timezoneId: "America/Fortaleza" });
const piloto = "civil.sucessoes.aceitacao-renuncia";
const amostra = "civil.sucessoes.credores";
const pergunta = "renuncia.autorizacao";
const botao = (page, name) => page.getByRole("button", { name, exact: true });
const regiao = (page, name) => page.getByRole("region", { name, exact: true });
const h1 = (page) => page.getByRole("heading", { level: 1 });

async function historicoNativo(tentativas) {
  const cards = {},
    historico = [];
  for (const [id, data, nota] of tentativas) {
    const revisao = Object.hasOwn(cards, id);
    const { card, revlog } = await avaliar(cards[id], nota, new Date(data));
    cards[id] = card;
    historico.push({ id, revisao, registro: revlog });
  }
  return { cards, historico, casos: [] };
}

// A emulação controla o estado observado pela página e os eventos do navegador.
// Os temporizadores e as transações no IndexedDB continuam sendo os do aplicativo.
async function visibilidade(page, estado) {
  await page.evaluate((estado) => {
    const d = globalThis.document;
    Object.defineProperties(d, {
      hidden: { configurable: true, value: estado === "hidden" },
      visibilityState: { configurable: true, value: estado },
    });
    d.dispatchEvent(new globalThis.Event("visibilitychange"));
  }, estado);
}

test("Progresso distingue histórico vazio, falha inicial e unidade incompleta", async ({
  page,
}) => {
  await page.goto("/#/lei/" + amostra);
  const temas = page.locator('.lei-temas button[data-a^="selecionar/"]');
  await expect(temas.first()).toBeVisible();
  const totalTemas = await temas.count();
  await botao(page, "Progresso").click();
  await expect(h1(page)).toHaveText("Progresso");
  const cobertura = regiao(page, "Cobertura do acervo"),
    primeira = regiao(page, "Primeira recordação"),
    revisoes = regiao(page, "Recordação em revisão"),
    casos = regiao(page, "Aplicação em casos");
  await expect(cobertura).toContainText(`0 de ${totalTemas}`);
  for (const r of [primeira, revisoes, casos]) {
    await expect(r).toBeVisible();
    await expect(r).not.toContainText(/\d\s*%/);
  }
  await expect(revisoes).toContainText(
    "Ainda sem revisões suficientes para calcular.",
  );
  await expect(regiao(page, "Carga de revisões")).toContainText(
    "Ainda não há revisões agendadas.",
  );
  await page.goto("/#/lei/" + amostra);
  await botao(page, "Iniciar leitura").click();
  await botao(page, "Perguntas da seção").click();
  await botao(page, "Revelar resposta").click();
  await botao(page, "Errei ou faltou algo essencial").click();
  await expect(h1(page)).toHaveText("Pergunta 2 de 3");
  await botao(page, "Salvar e sair").click();
  await botao(page, "Progresso").click();
  await expect(cobertura).toContainText(`0 de ${totalTemas}`);
  await expect(primeira).toContainText("0 de 1");
  await expect(revisoes).toContainText(
    "Ainda sem revisões suficientes para calcular.",
  );
  await expect(casos).not.toContainText(/\d\s*%/);
  await expect(regiao(page, "Dificuldades recentes")).toContainText(
    "Se a renúncia o prejudica",
  );
});

test("retoma diretamente a leitura interrompida por revisão e reabre a sessão correta", async ({
  page,
}) => {
  const db = await historicoNativo([[pergunta, "2027-01-01T14:00:00Z", 1]]);
  await semearLegado(page, db);
  await page.clock.setFixedTime(new Date("2027-01-02T14:00:00Z"));
  await page.goto("/#/lei/" + piloto);
  await botao(page, "Iniciar leitura").click();
  await botao(page, "Perguntas da seção").click();
  await botao(page, "Revelar resposta").click();
  await botao(page, "Acertei").click();
  const secao = "Como o herdeiro manifesta a escolha";
  await expect(h1(page)).toHaveText(secao);
  const leitura = (await lerBanco(page)).estado.sessao;
  await botao(page, "Salvar e sair").click();
  await expect(h1(page)).toHaveText("Hoje");
  await page.getByRole("button", { name: /^Para revisar/ }).click();
  await botao(page, "Revelar resposta").click();
  await botao(page, "Acertei").click();
  await expect(h1(page)).toHaveText("Revisão concluída");
  // A rodada acontece em Revisar, com a navegação principal disponível.
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("button", { name: "Hoje" })
    .click();
  await page.getByRole("button", { name: /^Ver resumo da revisão/ }).click();
  await botao(page, "Retomar estudo").click();
  await expect(h1(page)).toHaveText(secao);
  await expect(h1(page)).toBeFocused();
  await expect(page).toHaveURL(/#\/sessao$/);
  await page.reload();
  await expect(h1(page)).toHaveText(secao);
  // Voltar leva à área de onde o estudo foi retomado: Revisar, já sem rodada.
  await page.goBack();
  await expect(h1(page)).toHaveText("Revisar");
  await expect(
    page.getByRole("heading", { name: "Nada para revisar agora" }),
  ).toBeVisible();
  await page.goForward();
  await expect(h1(page)).toHaveText(secao);
  await expect(h1(page)).toBeFocused();
  const { estado } = await lerBanco(page);
  expect(estado.sessao).toEqual(leitura);
  expect(estado.pausa).toBeNull();
  // A pergunta da seção 1 do piloto entrou no histórico antes da revisão.
  expect(estado.historico.map((h) => [h.id, h.revisao])).toEqual([
    [pergunta, false],
    [piloto + ".transmissao", false],
    [pergunta, true],
  ]);
});

test("Progresso recalcula a janela local à meia-noite e ao voltar de uma aba oculta", async ({
  page,
}) => {
  const db = await historicoNativo([
    [pergunta, "2027-01-01T14:00:00Z", 3],
    [pergunta, "2027-01-02T14:00:00Z", 1],
    [pergunta, "2027-01-02T14:02:00Z", 3],
    [pergunta, "2027-01-03T14:00:00Z", 4],
  ]);
  await semearLegado(page, db);
  const noite = new Date("2027-02-01T02:59:50Z");
  await page.clock.install({ time: new Date(+noite - 60_000) });
  await page.clock.pauseAt(noite);
  await page.goto("/#/progresso");
  const revisoes = regiao(page, "Recordação em revisão");
  await expect(revisoes).toContainText("1 de 2");
  await expect(revisoes).toContainText(/30 dias/);
  await page.clock.runFor(9999);
  await expect(revisoes).toContainText("1 de 2");
  await page.clock.runFor(1);
  await expect(revisoes).toContainText("1 de 1");
  await visibilidade(page, "hidden");
  await page.clock.setSystemTime(new Date("2027-02-02T03:00:00Z"));
  await page.evaluate(() =>
    globalThis.dispatchEvent(new globalThis.Event("focus")),
  );
  await expect(revisoes).toContainText("1 de 1");
  await visibilidade(page, "visible");
  await expect(revisoes).toContainText(
    "Ainda sem revisões suficientes para calcular.",
  );
  await expect(revisoes).not.toContainText(/\d\s*%/);
});

test("Hoje recupera no foco o vencimento transcorrido com a aba suspensa", async ({
  page,
}) => {
  const db = await historicoNativo([[pergunta, "2027-02-01T02:59:30Z", 1]]);
  const vence = db.cards[pergunta].dueAt;
  await semearLegado(page, db);
  const antes = new Date(+vence - 1000);
  await page.clock.install({ time: new Date(+antes - 60_000) });
  await page.clock.pauseAt(antes);
  await page.goto("/");
  await expect(page.getByRole("main").locator("time").first()).toHaveAttribute(
    "datetime",
    vence.toISOString(),
  );
  const vencida = page.getByRole("button", { name: /^Para revisar.*Venceram/ });
  await expect(vencida).toHaveCount(0);
  await visibilidade(page, "hidden");
  await page.clock.setSystemTime(vence);
  await page.evaluate(() =>
    globalThis.dispatchEvent(new globalThis.Event("focus")),
  );
  await expect(vencida).toHaveCount(0);
  // Um browser pode entregar focus antes de visibilitychange. Só entregue
  // o evento de focus para verificar também esse caminho de atualização.
  await page.evaluate(() => {
    delete globalThis.document.hidden;
    delete globalThis.document.visibilityState;
    globalThis.dispatchEvent(new globalThis.Event("focus"));
  });
  await expect(vencida).toContainText("Venceram: 1 pergunta");
  await vencida.click();
  await expect(
    page.getByRole("heading", { name: "Item 1 de 1" }),
  ).toBeVisible();
  expect((await lerBanco(page)).estado.sessao.ids).toEqual([pergunta]);
});
