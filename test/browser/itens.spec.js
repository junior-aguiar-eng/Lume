import { expect, test } from "@playwright/test";

// A32 na demonstração, onde os itens pendentes de conferência aparecem.
const botao = (page, name) => page.getByRole("button", { name, exact: true });
const titulo = (page) => page.getByRole("heading", { level: 1 });
const tema = "civil.sucessoes.indignidade";

async function abrirDeclaracao(page) {
  await page.goto("/#/lei/" + tema);
  await botao(page, "Iniciar leitura").click();
  await expect(titulo(page)).toHaveText("Condutas que dão causa à exclusão");
  await botao(page, "Modo livre").click();
  const item = page.locator('[data-a="ir-secao/' + tema + '.declaracao"]');
  if (!(await item.isVisible()))
    await page.getByText("Índice de seções", { exact: true }).click();
  await item.click();
  await expect(titulo(page)).toHaveText("Como se produz a exclusão");
  await botao(page, "Perguntas da seção").click();
  // As três perguntas abertas da seção vêm antes dos itens novos.
  for (let i = 0; i < 3; i++) {
    await botao(page, "Revelar resposta").click();
    await botao(page, "Acertei").click();
  }
}

test("lacuna e certo ou errado só mostram a letra da lei depois de revelar (A32)", async ({
  page,
}) => {
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await abrirDeclaracao(page);
  const pergunta = page.locator(".estudo-pergunta");
  await expect(pergunta).toContainText("Complete a lacuna");
  await expect(pergunta).toContainText(
    "O direito de demandar a exclusão do herdeiro ou legatário extingue-se em",
  );
  await expect(pergunta.locator(".lacuna")).toHaveCount(1);
  await expect(pergunta).toContainText("Item pendente de conferência humana");
  const antes = await page.locator("main").innerText();
  expect(antes).not.toMatch(/quatro anos|Pegadinha|CC, art\. 1\.815/);
  await botao(page, "Revelar resposta").click();
  const letra = page.locator(".letra-do-item");
  await expect(letra.getByRole("heading")).toHaveText("CC, art. 1.815");
  await expect(letra.locator("mark.decisivo")).toHaveText("quatro anos");
  await expect(page.locator(".item-pegadinha")).toContainText(
    "termo inicial é a abertura da sucessão",
  );
  await expect(letra.getByRole("button", { name: "Abrir na Lei" })).toHaveCount(
    0,
  );
  await botao(page, "Acertei").click();

  // Lacuna seguinte e o certo ou errado com a troca apontada.
  await botao(page, "Revelar resposta").click();
  await expect(page.locator("mark.decisivo")).toHaveText(
    "o trânsito em julgado da sentença penal condenatória",
  );
  await botao(page, "Acertei").click();
  await expect(pergunta).toContainText("Certo ou errado?");
  await expect(page.locator(".item-troca")).toHaveCount(0);
  await botao(page, "Revelar resposta").click();
  await expect(page.locator("[data-resposta] + p")).toContainText("Errado.");
  await expect(page.locator(".item-troca")).toContainText(
    "troca “Na hipótese do inciso I do art. 1.814” por “em qualquer das hipóteses do art. 1.814”",
  );
  await expect(page.locator("mark.decisivo")).toHaveText(
    "Na hipótese do inciso I do art. 1.814",
  );
  expect(erros).toEqual([]);
});

test.describe("rodada de Revisar com os três tipos", () => {
  test.use({ timezoneId: "America/Fortaleza" });
  const lacuna = tema + ".lacuna-prazo-exclusao";
  const certoErrado = tema + ".ce-legitimidade-mp";
  const aberta = tema + ".prazo";
  const tardia = tema + ".ministerio-publico";
  const inicio = new Date("2026-12-15T12:00:00.000Z");

  test("fila fixa, atalhos, intervalos e retomada após recarga", async ({
    page,
  }) => {
    const { DefaultScheduler } = await import("ts-fsrs");
    const { semearLegado, lerBanco } = await import("./banco.js");
    const motor = await DefaultScheduler();
    const cards = {},
      historico = [];
    [lacuna, certoErrado, aberta, tardia].forEach((id, i) => {
      // A última tentativa só vence uma hora depois do início da rodada.
      const now = new Date(+inicio + i * 1000 + (id === tardia ? 3600000 : 0));
      const { card, revlog } = motor.review({
        card: motor.newCard({ now }),
        grade: 1,
        now,
      });
      cards[id] = card;
      historico.push({ id, revisao: false, registro: revlog });
    });
    const agora = new Date(+cards[aberta].dueAt + 1000);
    const erros = [];
    page.on("pageerror", (e) => erros.push(e.message));
    await semearLegado(page, { cards, historico, casos: [] });
    await page.clock.setFixedTime(agora);
    await page.goto("/#/revisar");
    await expect(
      page.getByRole("heading", { name: "3 perguntas para revisar agora" }),
    ).toBeVisible();
    const fila = page.locator("[data-fila-item]");
    await expect(fila).toHaveCount(3);
    await expect(fila.nth(0)).toContainText("Lacuna");
    await expect(fila.nth(1)).toContainText("Certo ou errado");
    await expect(fila.nth(2)).toContainText("Pergunta");
    await botao(page, "Iniciar revisões").click();

    // Lacuna: nada revelado e atalhos inertes antes da tentativa.
    const item = page.locator(".revisar-item");
    await expect(page.locator("#titulo-item")).toHaveText("Item 1 de 3");
    await expect(item.locator(".lacuna")).toHaveCount(1);
    await expect(item.locator("mark.decisivo, .intervalo")).toHaveCount(0);
    await page.keyboard.press("3");
    await expect(page.locator("#titulo-item")).toHaveText("Item 1 de 3");
    await expect(page.locator(".revisar-motivo")).toContainText(
      "Primeira tentativa no estudo",
    );
    await botao(page, "Revelar resposta").click();
    await expect(item.locator("mark.decisivo")).toHaveText("quatro anos");
    await expect(
      item.getByRole("button", { name: "Abrir na Lei" }),
    ).toBeVisible();
    // Cada nota mostra quando o item volta, pelo mesmo agendador.
    const previsto = [...motor.preview({ card: cards[lacuna], now: agora })];
    const textos = await item.locator(".avaliacoes .intervalo").allInnerTexts();
    expect(textos).toHaveLength(4);
    const minutos = (+previsto[0].card.dueAt - +agora) / 60000;
    expect(textos[0]).toBe("Volta em " + Math.round(minutos) + " min.");
    for (const t of textos) expect(t).toMatch(/^Volta em \d+ (min|h|dias?)\.$/);
    await expect(page.locator("[data-resposta]")).toBeFocused();
    await page.keyboard.press("3");
    await expect(page.locator("#titulo-item")).toHaveText("Item 2 de 3");

    // Recarga mais tarde: a rodada retoma no item 2 e não ganha o vencido novo.
    await page.clock.setFixedTime(new Date(+agora + 2 * 3600000));
    await page.reload();
    await expect(page).toHaveURL(/#\/revisar$/);
    await expect(page.locator("#titulo-item")).toHaveText("Item 2 de 3");
    await expect(fila).toHaveCount(3);
    await expect(fila.nth(0)).toContainText("Feito");
    await expect(item).toContainText("Certo ou errado?");
    await expect(page.locator(".item-troca")).toHaveCount(0);
    await botao(page, "Revelar resposta").click();
    await expect(page.locator(".item-troca")).toBeVisible();
    await expect(page.locator("[data-resposta]")).toBeFocused();
    await page.keyboard.press("1");
    await expect(page.locator("#titulo-item")).toHaveText("Item 3 de 3");
    await botao(page, "Revelar resposta").click();
    await botao(page, "Acertei").click();
    await expect(
      page.getByRole("heading", { name: "Revisão concluída" }),
    ).toBeVisible();

    const { estado } = await lerBanco(page);
    const revisoes = estado.historico.filter((h) => h.revisao);
    expect(revisoes.map((h) => [h.id, h.registro.rating])).toEqual([
      [lacuna, 3],
      [certoErrado, 1],
      [aberta, 3],
    ]);
    // Os itens que venceram durante a rodada ficam para a próxima.
    await expect(page.locator("[data-agenda]")).toContainText(
      "2 perguntas para revisar agora.",
    );
    await botao(page, "Ver a fila atualizada").click();
    await expect(
      page.getByRole("heading", { name: "2 perguntas para revisar agora" }),
    ).toBeVisible();
    expect(erros).toEqual([]);
  });
});
