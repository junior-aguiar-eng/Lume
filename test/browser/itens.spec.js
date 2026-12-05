import { expect, test } from "@playwright/test";

// A32 na demonstração, onde os itens pendentes de conferência aparecem.
const botao = (page, name) => page.getByRole("button", { name, exact: true });
const titulo = (page) => page.getByRole("heading", { level: 1 });
const tema = "civil.sucessoes.indignidade";

async function abrirDeclaracao(page) {
  await page.goto("/#/lei/" + tema);
  await botao(page, "Iniciar leitura").click();
  await expect(titulo(page)).toHaveText("Condutas que dão causa à exclusão");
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
