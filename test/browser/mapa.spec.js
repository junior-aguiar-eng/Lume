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

test("mapa em consulta livre abre exatamente a unidade vinculada à etapa selecionada (A42)", async ({
  page,
}) => {
  // Parte da unidade Indignidade sucessória para garantir que o vínculo não usa a unidade em foco.
  await page.goto("/#/lei/civil.sucessoes.indignidade");
  await botao(page, "Instituto").click();
  await expect(page.locator(".mapa-etiqueta-modo")).toHaveText(
    "Consulta livre",
  );
  await expect(page.locator('[data-sugerida="true"]')).toHaveCount(1);

  // Etapa sem unidade vinculada não inventa atalho para outra unidade.
  await expect(botao(page, "Estudar unidade →")).toHaveCount(0);

  // Saltar livremente para Aceitação e credores e abrir a unidade ligada correta.
  await page
    .locator(
      '.mapa-meio[data-a="etapa-mapa/civil.sucessoes.mapa.aceitacao-credores"]',
    )
    .click();
  await expect(page.locator(".mapa-unidade-ligada")).toContainText(
    "Aceitação e renúncia da herança",
  );
  await botao(page, "Estudar unidade →").click();
  await expect(page.locator(".meta-estudo").first()).toContainText(
    "Aceitação e renúncia da herança",
  );
});

test("contraste orientado por dados exige previsão, compara hipóteses e preserva contador ao refazer (A42)", async ({
  page,
}) => {
  await page.goto(rota);
  await botao(page, "Instituto").click();
  await page
    .locator(
      '.mapa-meio[data-a="etapa-mapa/civil.sucessoes.mapa.aceitacao-credores"]',
    )
    .click();

  const contraste = page.locator(
    '[data-contraste="civil.sucessoes.mapa.contraste-renuncia-indignidade"]',
  );
  await expect(contraste).toBeVisible();
  await expect(page.locator(".lei-instituto > header")).toContainText(
    "Práticas: 0 de 2",
  );

  // Alternar hipóteses não marca progresso silenciosamente nem grava nada no banco.
  await contraste
    .getByRole("button", { name: "Hipótese B · Indignidade" })
    .click();
  await contraste
    .getByRole("button", { name: "Hipótese A · Renúncia" })
    .click();
  await expect(contraste).toContainText("0 de 2 hipóteses conferidas");
  const bancoAntes = (await lerBanco(page)).estado;
  expect(bancoAntes.historico).toEqual([]);
  expect(bancoAntes.casos).toEqual([]);

  // Conferir sem escolher uma previsão mostra aviso sem concluir.
  await botao(page, "Conferir previsão").click();
  await expect(contraste.getByRole("alert")).toContainText(
    "Escolha uma previsão antes de conferir.",
  );

  // Escolhe previsão na Hipótese A, escreve justificativa e confere.
  await contraste
    .getByRole("button", {
      name: "Carla recebe tudo (acréscimo na classe; Daniel nada recebe)",
    })
    .click();
  await contraste
    .getByLabel("Justificativa em uma frase (opcional)")
    .fill("Na renúncia não há representação.");
  await botao(page, "Conferir previsão").click();
  await expect(contraste).toContainText("Previsão correta");
  await expect(contraste).toContainText("1 de 2 hipóteses conferidas");

  // Avança para a Hipótese B, prevê e confere para liberar o quadro comparativo.
  await contraste
    .getByRole("button", { name: "Testar Hipótese B · Indignidade →" })
    .click();
  await contraste
    .getByRole("button", {
      name: "Carla recebe metade e Daniel recebe metade (por estirpe)",
    })
    .click();
  await botao(page, "Conferir previsão").click();
  await expect(contraste).toContainText(
    "2 de 2 hipóteses conferidas · Concluído",
  );
  await expect(contraste.locator(".contraste-comparacao")).toBeVisible();
  await expect(page.locator(".lei-instituto > header")).toContainText(
    "Práticas: 1 de 2",
  );

  // Refazer hipótese reabre a tentativa atual preservando o contador de práticas concluídas.
  await botao(page, "Refazer hipótese").click();
  await expect(botao(page, "Conferir previsão")).toBeVisible();
  await expect(page.locator(".lei-instituto > header")).toContainText(
    "Práticas: 1 de 2",
  );
});

test("V07 (E04): tensão normativa aparece na margem da Lei e Contraste persiste após reload e volta em Revisar", async ({
  page,
}) => {
  await page.goto(rota);
  // Tensão normativa registrada em CC, art. 1.796 aparece de forma sóbria na margem.
  await expect(page.locator(".lei-tensao").first()).toContainText(
    "Superado na prática · CPC 611",
  );

  await botao(page, "Instituto").click();
  await page
    .locator(
      '.mapa-meio[data-a="etapa-mapa/civil.sucessoes.mapa.aceitacao-credores"]',
    )
    .click();

  const contraste = page.locator(
    '[data-contraste="civil.sucessoes.mapa.contraste-renuncia-indignidade"]',
  );
  // Conclui as duas hipóteses errando uma delas para agendar revisão próxima.
  await contraste
    .getByRole("button", {
      name: "Carla recebe metade e Daniel recebe metade (por estirpe)",
    })
    .click();
  await botao(page, "Conferir previsão").click();
  await contraste
    .getByRole("button", { name: "Testar Hipótese B · Indignidade →" })
    .click();
  await contraste
    .getByRole("button", {
      name: "Carla recebe metade e Daniel recebe metade (por estirpe)",
    })
    .click();
  await botao(page, "Conferir previsão").click();

  await expect(contraste.locator(".mapa-contraste-status")).toContainText(
    "Na fila de Revisar",
  );
  const salvo = (await lerBanco(page)).estado;
  expect(Object.keys(salvo.revisoesContrastes ?? {})).toHaveLength(1);

  // Recarrega a página: a conclusão e o agendamento sobrevivem ao reload.
  await page.reload();
  await botao(page, "Instituto").click();
  await page
    .locator(
      '.mapa-meio[data-a="etapa-mapa/civil.sucessoes.mapa.aceitacao-credores"]',
    )
    .click();
  await expect(page.locator(".lei-instituto > header")).toContainText(
    "Práticas: 1 de 2",
  );
  await expect(contraste).toContainText("Concluído");
  await expect(contraste.locator(".mapa-contraste-status")).toContainText(
    "Na fila de Revisar",
  );

  // Cinco dias depois, o Contraste vence e entra na fila de Revisar.
  await page.clock.setFixedTime(new Date(Date.now() + 5 * 86400000));
  await page.goto("/#/revisar");
  await expect(page.getByText("1 contraste para revisar agora")).toBeVisible();
  await botao(page, "Iniciar revisões").click();
  await botao(page, "Revelar comparação").click();
  await expect(page.locator(".mapa-resposta").first()).toBeVisible();
  await botao(page, "Acertei a distinção").click();
  await expect(
    page.getByRole("heading", { name: "Revisão concluída" }),
  ).toBeVisible();
  await expect(page.locator("main")).toContainText(
    "Contrastes revisados nesta rodada · 1",
  );
  const depois = (await lerBanco(page)).estado;
  expect(Object.values(depois.revisoesContrastes)[0].historico).toHaveLength(2);
});
