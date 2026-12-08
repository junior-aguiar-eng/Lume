import { expect, test } from "@playwright/test";
import { lerBanco } from "./banco.js";

// E18 (V23, V25): o laboratório de partilha e legítima. Roda na demonstração,
// onde os laboratórios em amostra aparecem; o build público os esconde (V24).

test.use({ timezoneId: "America/Fortaleza" });
const botao = (page, name) => page.getByRole("button", { name, exact: true });
const rota = "/#/lei/civil.sucessoes.aceitacao-renuncia?artigo=cc.1796.v1";
const valor = (page, linha) =>
  page.locator(`[data-lab-linha="${linha}"] .lab-valor`);

async function abrir(page) {
  await page.goto(rota);
  await botao(page, "Laboratório").click();
  await expect(page.locator("[data-laboratorio]")).toBeVisible();
}

test("V23: a partilha mostra a meação à parte e o fundamento de cada linha", async ({
  page,
}) => {
  await abrir(page);
  await expect(
    page.getByRole("heading", { name: "Laboratório", level: 2 }),
  ).toBeVisible();
  // Os valores iniciais são o caso P1 da ficha 1b.
  await expect(valor(page, "meacao")).toHaveText("R$ 300.000,00");
  await expect(valor(page, "conjuge")).toHaveText("R$ 100.000,00");
  await expect(page.locator('[data-lab-linha="filho-comum"]')).toHaveCount(2);
  await expect(valor(page, "filho-comum").first()).toHaveText("R$ 250.000,00");
  // A meação fica em tabela própria, fora da herança.
  await expect(
    page.locator('[data-lab-grupo="meacao"] [data-lab-linha]'),
  ).toHaveCount(1);
  await expect(
    page.locator('[data-lab-grupo="heranca"] [data-lab-linha="meacao"]'),
  ).toHaveCount(0);
  // Cada linha explica por que vale o que vale, com a fonte da lei.
  const conjuge = page.locator('[data-lab-linha="conjuge"]');
  await conjuge.getByText("Ver fundamento").click();
  await expect(conjuge).toContainText(
    "concorre com os descendentes só nos bens particulares",
  );
  await expect(
    conjuge.getByRole("link", { name: "CC, art. 1.829" }).first(),
  ).toBeVisible();
  await expect(conjuge).toContainText("pendente de conferência");
  // O que não foi considerado fica sempre à vista.
  await expect(page.locator(".lab-nao-cobre")).toContainText("União estável");
  await expect(page.locator("[data-lab-situacao]")).toContainText(
    "pendentes de conferência",
  );

  // P2: a reserva de um quarto (4 filhos comuns, só bens particulares).
  await page.getByLabel("Bens comuns (R$)").fill("0");
  await page
    .getByLabel("Bens particulares do falecido (R$)")
    .fill("1.000.000,00");
  await page.getByLabel("Filhos comuns (do falecido e do cônjuge)").fill("4");
  await expect(valor(page, "conjuge")).toHaveText("R$ 250.000,00");
  await expect(valor(page, "filho-comum").first()).toHaveText("R$ 187.500,00");
  await expect(
    page.locator('[data-regra="reserva-quarta-parte"]'),
  ).toBeHidden();
  await page
    .locator('[data-lab-linha="conjuge"]')
    .getByText("Ver fundamento")
    .click();
  await expect(
    page.locator('[data-regra="reserva-quarta-parte"]'),
  ).toBeVisible();

  // Trocar o regime esconde o que não se aplica; sem herdeiros, avisa.
  await page
    .getByLabel("Regime de bens do casamento")
    .selectOption("sem-conjuge");
  await expect(page.getByLabel("Bens comuns (R$)")).toHaveCount(0);
  await page.getByLabel("Filhos só do falecido").fill("0");
  await expect(
    page.locator("[data-aviso='colaterais-nao-cobertos']"),
  ).toContainText("colaterais");
  await expect(page.locator("[data-lab-linha]")).toHaveCount(0);

  // Nada foi gravado.
  const { estado } = await lerBanco(page);
  expect(estado.historico).toEqual([]);
  expect(estado.casos).toEqual([]);
  expect(Object.keys(estado.revisoesArtigos ?? {})).toEqual([]);
});

test("V23: a legítima separa a colação da parte disponível e mostra o excesso", async ({
  page,
}) => {
  await abrir(page);
  await botao(
    page,
    "Legítima, parte disponível e redução do testamento",
  ).click();
  // Valores iniciais: caso L1.
  await expect(valor(page, "heranca-liquida")).toHaveText("R$ 900.000,00");
  await expect(valor(page, "legitima")).toHaveText("R$ 650.000,00");
  await expect(valor(page, "disponivel")).toHaveText("R$ 450.000,00");
  await expect(valor(page, "excesso")).toHaveText("R$ 150.000,00");
  await page
    .getByLabel("Valor deixado em testamento a terceiro (R$)")
    .fill("200.000,00");
  await expect(valor(page, "excesso")).toHaveText("R$ 0,00");
  // L3: dívidas maiores que os bens não calculam e dizem por quê.
  await page
    .getByLabel("Dívidas e despesas do funeral (R$)")
    .fill("2.000.000,00");
  await expect(page.locator("[data-aviso='heranca-insolvente']")).toBeVisible();
  await expect(page.locator("[data-lab-linha]")).toHaveCount(0);
  // Valor fora do formato é recusado no campo, sem calcular.
  await page.getByLabel("Dívidas e despesas do funeral (R$)").fill("12,345");
  await expect(
    page.getByLabel("Dívidas e despesas do funeral (R$)"),
  ).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator(".lab-erro")).toContainText(
    "Digite um valor em reais",
  );
  await expect(page.locator("[data-lab-linha]")).toHaveCount(0);
});

test("o estudante pode arriscar antes de ver, sem que isso seja gravado", async ({
  page,
}) => {
  await abrir(page);
  await page.getByLabel("Arriscar antes de ver").check();
  await expect(page.locator("[data-lab-linha]")).toHaveCount(0);
  await page
    .getByLabel(/Quanto você acha que o cônjuge vai herdar/)
    .fill("100.000,00");
  await botao(page, "Ver resultado").click();
  await expect(valor(page, "conjuge")).toHaveText("R$ 100.000,00");
  await expect(page.locator("[data-lab-comparacao]")).toContainText(
    "Você arriscou R$ 100.000,00; o resultado é R$ 100.000,00: acertou.",
  );
  // Uma hipótese nova esconde o resultado e apaga o palpite.
  await page.getByLabel("Pais vivos do falecido (0 a 2)").fill("1");
  await expect(page.locator("[data-lab-linha]")).toHaveCount(0);
  await page.getByLabel(/Quanto você acha que o cônjuge vai herdar/).fill("1");
  await botao(page, "Ver resultado").click();
  await expect(page.locator("[data-lab-comparacao]")).toContainText(
    "Você arriscou R$ 1,00",
  );
  await page.getByLabel("Arriscar antes de ver").uncheck();
  await expect(page.locator("[data-lab-comparacao]")).toHaveCount(0);
  const { estado } = await lerBanco(page);
  expect(estado.casos).toEqual([]);
});

test("V25: em 320 px não há rolagem lateral, e o foco fica no campo ao recalcular", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await abrir(page);
  // O laboratório cabe na largura da tela: nem ele nem seus filhos sobram.
  const semRolagem = () =>
    page.evaluate(() => {
      const lab = globalThis.document.querySelector("[data-laboratorio]");
      return (
        lab.scrollWidth <= lab.clientWidth &&
        lab.getBoundingClientRect().right <= globalThis.innerWidth
      );
    });
  expect(await semRolagem()).toBe(true);
  // Digitar caractere a caractere mantém o foco e o cursor no mesmo campo.
  const campo = page.getByLabel("Bens particulares do falecido (R$)");
  await campo.click();
  await page.keyboard.press("Control+A");
  await page.keyboard.type("1234567");
  await expect(campo).toBeFocused();
  await expect(campo).toHaveValue("1234567");
  await expect(valor(page, "conjuge")).toHaveText(/R\$ [\d.]+,\d\d/);
  // Trocar o regime pelo teclado também preserva o foco, mesmo ocultando campos.
  const regime = page.getByLabel("Regime de bens do casamento");
  await regime.focus();
  await page.keyboard.press("ArrowDown");
  await expect(regime).toBeFocused();
  await expect(regime).toHaveValue("universal");
  await expect(
    page.getByLabel("Bens particulares do falecido (R$)"),
  ).toHaveCount(0);
  expect(await semRolagem()).toBe(true);
  // O fundamento abre por teclado.
  const resumo = page.locator("summary", { hasText: "Ver fundamento" }).first();
  await resumo.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".lab-regras").first()).toBeVisible();
  expect(await semRolagem()).toBe(true);
});
