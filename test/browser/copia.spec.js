import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { limiteCopiaBytes } from "../../src/dados/copia.js";
import { lerBanco } from "./banco.js";

const amostra = "civil.sucessoes.credores";
const botao = (page, name) => page.getByRole("button", { name, exact: true });
const regiao = (page, name) => page.getByRole("region", { name, exact: true });
const h1 = (page) => page.getByRole("heading", { level: 1 });
const copia = (page) => regiao(page, "Cópia de segurança");
// A cópia fica no diálogo Ajustes desde a R09.
async function abrirAjustes(page) {
  await botao(page, "Ajustes").click();
  await expect(page.getByRole("dialog", { name: "Ajustes" })).toBeVisible();
}
// Dias estudados, o indicador do Progresso que a cópia restaura.
const diasEstudados = (page) =>
  page
    .locator(".progresso-indicadores li")
    .filter({ hasText: "Dias estudados" });

async function estudarUmaPergunta(page) {
  await page.goto("/#/lei/" + amostra);
  await botao(page, "Iniciar leitura").click();
  await botao(page, "Perguntas da seção").click();
  await botao(page, "Revelar resposta").click();
  await botao(page, "Errei ou faltou algo essencial").click();
  await expect(h1(page)).toHaveText("Pergunta 2 de 3");
  await botao(page, "Salvar e sair").click();
  await botao(page, "Progresso").click();
  await expect(h1(page)).toHaveText("Progresso");
  await abrirAjustes(page);
}

async function exportar(page) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    botao(page, "Exportar cópia").click(),
  ]);
  expect(download.suggestedFilename()).toMatch(
    /^lume-progresso-\d{4}-\d{2}-\d{2}\.json$/,
  );
  return readFileSync(await download.path(), "utf8");
}

function importar(page, nome, texto) {
  return page.locator('input[name="importar-copia"]').setInputFiles({
    name: nome,
    mimeType: "application/json",
    buffer: globalThis.Buffer.from(texto),
  });
}

test("exporta e restaura o progresso em um perfil limpo", async ({
  page,
  browser,
}) => {
  await estudarUmaPergunta(page);
  await expect(copia(page)).toContainText(
    "Nenhuma cópia exportada neste navegador.",
  );
  await expect(copia(page)).toContainText("Exporte uma cópia.");
  const texto = await exportar(page);
  await expect(copia(page)).toContainText("Cópia exportada:");
  await expect(copia(page)).toContainText("Última cópia exportada");
  await expect(copia(page)).not.toContainText("Exporte uma cópia.");
  const original = await lerBanco(page);

  const contexto = await browser.newContext();
  const limpo = await contexto.newPage();
  await limpo.goto("/");
  await botao(limpo, "Progresso").click();
  await expect(diasEstudados(limpo)).toContainText("0 de 7");
  await abrirAjustes(limpo);
  await limpo.waitForFunction(
    () => globalThis.navigator.serviceWorker.controller !== null,
  );
  await contexto.setOffline(true);
  await importar(limpo, "copia.json", texto);
  const confirmacao = limpo.getByRole("group", {
    name: "Substituir o progresso atual?",
  });
  await expect(
    confirmacao.getByRole("heading", { name: "Substituir o progresso atual?" }),
  ).toBeFocused();
  await expect(confirmacao).toContainText("1 avaliação, 1 cartão");
  await expect(confirmacao).toContainText(
    "Progresso atual neste navegador: 0 avaliações, 0 cartões",
  );
  await botao(limpo, "Substituir pelo da cópia").click();
  await expect(copia(limpo)).toContainText("Progresso restaurado da cópia");
  await expect(diasEstudados(limpo)).toContainText("1 de 7");
  const restaurado = await lerBanco(limpo);
  expect(restaurado.estado).toEqual(original.estado);
  expect(restaurado.revisao).toBe(1);

  await limpo.reload();
  await botao(limpo, "Progresso").click();
  await expect(diasEstudados(limpo)).toContainText("1 de 7");
  await botao(limpo, "Hoje").click();
  await expect(limpo.getByText("Escolher minha primeira unidade")).toHaveCount(
    0,
  );
  await contexto.close();
});

test("a importação aceita o limite exato e recusa um byte a mais antes de abrir o worker", async ({
  page,
}) => {
  await estudarUmaPergunta(page);
  const antes = await lerBanco(page);
  const texto = await exportar(page);
  const selecionar = (tamanho) =>
    page.locator('input[name="importar-copia"]').evaluate(
      (campo, { texto, tamanho }) => {
        const arquivo = new globalThis.File([texto], "copia.json");
        // Simula o tamanho informado pelo seletor sem materializar 32 MiB.
        Object.defineProperty(arquivo, "size", { value: tamanho });
        Object.defineProperty(campo, "files", {
          configurable: true,
          value: [arquivo],
        });
        campo.dispatchEvent(new globalThis.Event("change", { bubbles: true }));
        delete campo.files;
      },
      { texto, tamanho },
    );
  await selecionar(limiteCopiaBytes);
  const confirmacao = page.getByRole("group", {
    name: "Substituir o progresso atual?",
  });
  await expect(confirmacao).toBeVisible();

  let workerIniciado = false;
  page.on("worker", () => (workerIniciado = true));
  await selecionar(limiteCopiaBytes + 1);
  const mensagem = page.locator("[data-status-copia]");
  await expect(mensagem).toContainText(
    "O arquivo supera o limite de 32 MiB para importar uma cópia. Nada foi alterado.",
  );
  await expect(mensagem).toBeFocused();
  await expect(confirmacao).toHaveCount(0);
  expect(workerIniciado).toBe(false);
  expect(await lerBanco(page)).toEqual(antes);
});

test("recusa arquivos inválidos e cancela sem alterar o progresso", async ({
  page,
}) => {
  await estudarUmaPergunta(page);
  const antes = await lerBanco(page);
  const valida = JSON.parse(await exportar(page));

  await importar(page, "notas.json", "{ isto não é JSON");
  await expect(copia(page)).toContainText(
    "O arquivo não é uma cópia do Lume. Nada foi alterado.",
  );
  await importar(
    page,
    "futura.json",
    JSON.stringify({ ...valida, esquema: 3 }),
  );
  await expect(copia(page)).toContainText("versão mais nova do Lume");
  const corrompida = globalThis.structuredClone(valida);
  corrompida.estado.historico[0].registro.rating = 9;
  await importar(page, "corrompida.json", JSON.stringify(corrompida));
  await expect(copia(page)).toContainText("está corrompido");

  await importar(page, "valida.json", JSON.stringify(valida));
  await botao(page, "Cancelar").click();
  await expect(page.locator('input[name="importar-copia"]')).toBeFocused();
  await expect(
    page.getByRole("group", { name: "Substituir o progresso atual?" }),
  ).toHaveCount(0);
  expect(await lerBanco(page)).toEqual(antes);
});

test("a importação respeita a gravação feita em outra aba", async ({
  page,
  context,
}) => {
  await estudarUmaPergunta(page);
  const texto = await exportar(page);
  await importar(page, "copia.json", texto);
  await expect(botao(page, "Substituir pelo da cópia")).toBeVisible();

  const outra = await context.newPage();
  await outra.goto("/#/lei/" + amostra);
  await botao(outra, "Retomar sessão").click();
  await botao(outra, "Revelar resposta").click();
  await botao(outra, "Acertei").click();
  await expect(h1(outra)).toHaveText("Pergunta 3 de 3");
  const depois = await lerBanco(outra);

  await botao(page, "Substituir pelo da cópia").click();
  await expect(page.getByRole("alert")).toContainText(
    "Outra aba alterou o progresso",
  );
  expect(await lerBanco(page)).toEqual(depois);
  await botao(page, "Carregar versão salva").click();
  await expect(botao(page, "Substituir pelo da cópia")).toHaveCount(0);
  expect(await lerBanco(page)).toEqual(depois);
});

test("pede armazenamento persistente e oferece instalação na tela inicial", async ({
  page,
}) => {
  await page.addInitScript(() => {
    let concedida = false;
    Object.defineProperty(globalThis.navigator, "storage", {
      configurable: true,
      value: {
        persisted: async () => concedida,
        persist: async () => (concedida = true),
      },
    });
  });
  await page.goto("/");
  await abrirAjustes(page);
  await expect(copia(page)).toContainText("ainda pode apagar os dados");
  await botao(page, "Pedir para manter os dados").click();
  await expect(copia(page)).toContainText(
    "O navegador passou a manter os dados deste site.",
  );
  await expect(botao(page, "Pedir para manter os dados")).toHaveCount(0);

  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifesto = await (await page.request.get(href)).json();
  expect(manifesto).toMatchObject({
    short_name: "Lume",
    display: "standalone",
  });
  for (const { src } of manifesto.icons)
    expect((await page.request.get(src)).ok()).toBe(true);
  const toque = await page
    .locator('link[rel="apple-touch-icon"]')
    .getAttribute("href");
  expect((await page.request.get(toque)).ok()).toBe(true);
});

test("importação migra percurso legado e alternar tema atualiza theme-color", async ({
  page,
  browser,
}) => {
  await estudarUmaPergunta(page);
  const valida = JSON.parse(await exportar(page));
  // Remove marcação do percurso por seção para simular cópia anterior à F13.
  delete valida.estado.sessao.percurso;
  valida.estado.sessao.etapa = "leitura";
  valida.estado.sessao.secaoId = "aquisicao";
  delete valida.estado.sessao.i;
  delete valida.estado.sessao.perguntaId;
  delete valida.estado.sessao.ids;

  const contexto = await browser.newContext();
  const limpo = await contexto.newPage();
  await limpo.goto("/");
  const metaTema = limpo.locator('meta[name="theme-color"]');
  await expect(metaTema).toHaveAttribute("content", /^#(ffffff|1b1c1b)$/);
  const ajustes = limpo.getByRole("dialog", { name: "Ajustes" });
  await botao(limpo, "Ajustes").click();
  await ajustes.getByRole("radio", { name: "Escuro" }).check();
  const corDepois = await metaTema.getAttribute("content");
  await ajustes.getByRole("radio", { name: "Claro" }).check();
  expect(await metaTema.getAttribute("content")).not.toBe(corDepois);
  await ajustes.getByRole("button", { name: "Fechar" }).click();

  await abrirAjustes(limpo);
  await importar(limpo, "legado.json", JSON.stringify(valida));
  await botao(limpo, "Substituir pelo da cópia").click();
  await expect(copia(limpo)).toContainText("Progresso restaurado da cópia");
  const { estado } = await lerBanco(limpo);
  expect(estado.sessao.percurso).toBe("secao");
  await contexto.close();
});
