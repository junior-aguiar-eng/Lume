import { expect, test } from "@playwright/test";
import { lerBanco } from "./banco.js";

// E18 (V23, V25): o laboratório de partilha e legítima. Roda na demonstração,
// onde os laboratórios em amostra aparecem; o build público os esconde (V24).

test.use({ timezoneId: "America/Fortaleza" });
const botao = (page, name) => page.getByRole("button", { name, exact: true });
const valor = (page, linha) =>
  page.locator(`[data-lab-linha="${linha}"] .lab-valor`);

// Desde a R03, o laboratório abre pelo índice: "Para fixar o que leu".
async function abrir(page) {
  await page.goto("/#/lei");
  await page
    .locator(".indice")
    .getByRole("button", { name: /Sucessões/ })
    .click();
  await page.getByRole("button", { name: /^Laboratório/ }).click();
  await expect(page.locator("[data-laboratorio]")).toBeVisible();
}

test("V23 (R07): a partilha mostra a meação à parte e o porquê das regras aplicadas", async ({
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
  // "Por quê?" reúne as regras aplicadas, com a fonte da lei (R07).
  await expect(page.getByText("Ver fundamento")).toHaveCount(0);
  const porque = page.locator("[data-lab-porque]");
  await porque.getByText("Por quê?").click();
  await expect(porque).toContainText(
    "concorre com os descendentes só nos bens particulares",
  );
  await expect(
    porque.getByRole("link", { name: "CC, art. 1.829" }).first(),
  ).toBeVisible();
  await expect(porque).toContainText("pendente de conferência");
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
  await page
    .getByLabel("Filhos comuns (do falecido e do cônjuge)", { exact: true })
    .fill("4");
  await expect(valor(page, "conjuge")).toHaveText("R$ 250.000,00");
  await expect(valor(page, "filho-comum").first()).toHaveText("R$ 187.500,00");
  await expect(
    porque.locator('[data-regra="reserva-quarta-parte"]'),
  ).toBeVisible();

  // Trocar o regime esconde o que não se aplica; sem herdeiros, avisa.
  await page
    .getByLabel("Regime de bens do casamento")
    .selectOption("sem-conjuge");
  await expect(page.getByLabel("Bens comuns (R$)")).toHaveCount(0);
  await page.getByLabel("Filhos só do falecido", { exact: true }).fill("0");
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

test("R07: Ocultar valores para prever esconde os valores até o estudante mostrar, sem gravar nada", async ({
  page,
}) => {
  await abrir(page);
  await expect(page.getByLabel("Arriscar antes de ver")).toHaveCount(0);
  const ocultar = botao(page, "Ocultar valores para prever");
  await expect(ocultar).toHaveAttribute("aria-pressed", "false");
  await ocultar.click();
  const mostrar = botao(page, "Mostrar valores");
  await expect(mostrar).toBeFocused();
  await expect(mostrar).toHaveAttribute("aria-pressed", "true");
  // As linhas continuam, mas sem os valores: o estudante prevê de cabeça.
  await expect(page.locator('[data-lab-linha="conjuge"]')).toBeVisible();
  await expect(valor(page, "conjuge")).toHaveText("•••valor oculto");
  // Mudar a hipótese mantém os valores ocultos.
  await page
    .getByLabel("Pais vivos do falecido (0 a 2)", { exact: true })
    .fill("1");
  await expect(valor(page, "conjuge")).toHaveText("•••valor oculto");
  await mostrar.click();
  await expect(valor(page, "conjuge")).toHaveText(/^R\$ /);
  const { estado } = await lerBanco(page);
  expect(estado.casos).toEqual([]);
});

test("R07: o contador − + muda o número dentro do intervalo e mantém o foco", async ({
  page,
}) => {
  await abrir(page);
  const filhos = page.getByLabel("Filhos comuns (do falecido e do cônjuge)", {
    exact: true,
  });
  const mais = botao(page, "Aumentar Filhos comuns (do falecido e do cônjuge)");
  await expect(filhos).toHaveValue("2");
  await mais.click();
  await expect(filhos).toHaveValue("3");
  await expect(mais).toBeFocused();
  await expect(page.locator('[data-lab-linha="filho-comum"]')).toHaveCount(3);
  // No mínimo, o "−" fica desativado e o foco vai ao número.
  const pais = page.getByLabel("Pais vivos do falecido (0 a 2)", {
    exact: true,
  });
  const menosPais = botao(page, "Diminuir Pais vivos do falecido (0 a 2)");
  await expect(menosPais).toBeDisabled();
  const maisPais = botao(page, "Aumentar Pais vivos do falecido (0 a 2)");
  await maisPais.press("Enter");
  await maisPais.press("Enter");
  await expect(pais).toHaveValue("2");
  await expect(maisPais).toBeDisabled();
  await expect(pais).toBeFocused();
  await expect(menosPais).toBeEnabled();
});

test("V25 (R07): recalcular mantém o Por quê? aberto e o foco no campo", async ({
  page,
}) => {
  await abrir(page);
  const porque = page.locator("[data-lab-porque]");
  await porque.locator("summary").click();
  await expect(porque.locator(".lab-regras")).toBeVisible();
  const campo = page.getByLabel("Bens particulares do falecido (R$)");
  await campo.fill("600.000,00");
  await expect(valor(page, "conjuge")).toHaveText("R$ 200.000,00");
  await expect(porque.locator(".lab-regras")).toBeVisible();
  await expect(campo).toBeFocused();
  await page
    .getByLabel("Filhos comuns (do falecido e do cônjuge)", { exact: true })
    .fill("3");
  await expect(page.locator('[data-lab-linha="filho-comum"]')).toHaveCount(3);
  await expect(porque.locator(".lab-regras")).toBeVisible();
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
  // O "Por quê?" abre por teclado.
  const resumo = page.locator("[data-lab-porque] summary");
  await resumo.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".lab-regras").first()).toBeVisible();
  expect(await semRolagem()).toBe(true);
});

// E21 (V31, V32): foro, via e prazo do inventário, nos modelos genéricos.

test("V31: o enquadramento muda o foro e a via conforme os fatos, com o porquê e a nota", async ({
  page,
}) => {
  await abrir(page);
  await botao(page, "Foro e via do inventário").click();
  const via = valor(page, "via");
  // Caso I1 da ficha 1c.
  await expect(valor(page, "foro")).toHaveText(
    "Foro do último domicílio do falecido no Brasil.",
  );
  await expect(via).toContainText("Escritura pública");
  // Caso I2: o testamento leva ao juízo e a nota do CNJ fica à vista no fundamento.
  await page.getByLabel("Há testamento?").selectOption("sim");
  await expect(via).toHaveText("Inventário judicial.");
  await page.locator("[data-lab-porque] summary").click();
  await expect(
    page.locator("[data-lab-porque] .lab-nota").first(),
  ).toContainText("pendente de conferência");
  // Caso I8: domicílio no exterior pede os imóveis e avisa da jurisdição.
  await expect(page.getByLabel("Imóveis no Brasil")).toHaveCount(0);
  await page
    .getByLabel("Último domicílio do falecido")
    .selectOption("exterior");
  await page.getByLabel("Imóveis no Brasil").selectOption("varios");
  await expect(valor(page, "foro")).toContainText("Qualquer dos foros");
  await expect(page.locator('[data-aviso="so-bens-no-brasil"]')).toBeVisible();
  await expect(page.locator(".lab-nao-cobre")).toBeVisible();
});

test("V32: a linha do tempo conta os meses pelo CC, avisa do atraso e recusa datas invertidas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await abrir(page);
  await botao(page, "Prazos do inventário").click();
  // Caso T1.
  await expect(valor(page, "prazo-abrir")).toHaveText("15/05/2026");
  await expect(valor(page, "prazo-concluir")).toHaveText("15/05/2027");
  // Caso T2: falta o dia 31 em fevereiro.
  await page.getByLabel("Data do óbito").fill("2025-12-31");
  await expect(valor(page, "prazo-abrir")).toHaveText("01/03/2026");
  // Caso T4: aberto depois dos 2 meses.
  await page.getByLabel("Data do óbito").fill("2026-03-15");
  await page.getByLabel("O inventário já foi aberto?").selectOption("sim");
  await page
    .getByLabel("Data em que o inventário foi aberto")
    .fill("2026-06-20");
  await expect(valor(page, "prazo-concluir")).toHaveText("20/06/2027");
  await expect(
    page.locator('[data-aviso="aberto-fora-do-prazo"]'),
  ).toBeVisible();
  // Caso T5: abertura antes do óbito não calcula.
  await page
    .getByLabel("Data em que o inventário foi aberto")
    .fill("2026-03-01");
  await expect(
    page.locator('[data-aviso="abertura-antes-do-obito"]'),
  ).toBeVisible();
  await expect(page.locator("[data-lab-linha]")).toHaveCount(0);
  const largura = await page.evaluate(
    () => globalThis.document.documentElement.scrollWidth,
  );
  expect(largura).toBe(320);
  // Nada do laboratório é gravado.
  const { estado } = await lerBanco(page);
  expect(estado.historico).toEqual([]);
});
