import { expect, test } from "@playwright/test";
import { lerBanco } from "./banco.js";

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
