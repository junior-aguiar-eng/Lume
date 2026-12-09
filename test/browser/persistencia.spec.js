import { expect, test } from "@playwright/test";
import { avaliar } from "../../src/dominio/revisao.js";
import { chaveAtual, lerBanco, semearLegado } from "./banco.js";

const tituloAmostra = "Proteção dos credores na renúncia à herança";
const botao = (page, name) => page.getByRole("button", { name, exact: true });
const rascunho = (page) => page.getByRole("textbox", { name: "Seu rascunho" });

async function abrirLeitura(page) {
  await page.goto("/");
  await botao(page, "Lei").click();
  await page.getByRole("searchbox").fill(tituloAmostra);
  // A busca espera uma pausa curta antes de atualizar a tela.
  await expect(
    page.getByRole("heading", { name: tituloAmostra, exact: true }),
  ).toBeVisible();
  await botao(page, "Iniciar leitura").click();
  await expect(botao(page, "Perguntas da seção")).toBeVisible();
}

async function escrever(page, valor) {
  if (!(await rascunho(page).isVisible()))
    await page.getByText("Escrever resposta", { exact: true }).click();
  await rascunho(page).fill(valor);
}

// O abort cancela um put já enfileirado. A quota simula a recusa de um novo put.
function interceptarEscrita(chave) {
  const proto = globalThis.IDBObjectStore.prototype;
  const original = proto.put;
  proto.put = function (valor, destino) {
    const falha = globalThis.sessionStorage.getItem("falha-f04");
    if (destino === chave && falha === "quota")
      throw new globalThis.DOMException(
        "Quota simulada no teste",
        "QuotaExceededError",
      );
    const pedido = original.call(this, valor, destino);
    if (destino === chave && falha === "abort") this.transaction.abort();
    return pedido;
  };
}

async function definirFalha(page, tipo) {
  await page.evaluate((tipo) => {
    if (tipo) globalThis.sessionStorage.setItem("falha-f04", tipo);
    else globalThis.sessionStorage.removeItem("falha-f04");
  }, tipo);
}

test("reabre as etapas com posição e marcação HTML literal nos rascunhos da pergunta e do caso", async ({
  page,
}) => {
  await abrirLeitura(page);
  await page.reload();
  await botao(page, "Perguntas da seção").click();

  const tentativa =
    'O texto <em data-exemplo="pergunta">permanece literal</em> & legível.';
  const tentativaCaso =
    'Minha leitura do caso:\n<strong data-exemplo="caso">prova & prazo</strong>.';
  async function conferirTextoLiteral(valor) {
    await expect(rascunho(page)).toHaveValue(valor);
    await expect(page.locator("main [data-exemplo]")).toHaveCount(0);
  }
  await escrever(page, tentativa);
  // Ao navegar imediatamente, a aplicação precisa concluir a escrita pendente.
  await botao(page, "Salvar e sair").click();
  await expect(
    page.getByRole("heading", { name: "Hoje", exact: true }),
  ).toBeVisible();
  await page.reload();
  await botao(page, "Continuar de onde parei").click();
  await conferirTextoLiteral(tentativa);
  await expect(botao(page, "Revelar resposta")).toBeVisible();
  await botao(page, "Revelar resposta").click();
  await expect(botao(page, "Acertei")).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("De autorização judicial.", { exact: true }),
  ).toBeVisible();
  await conferirTextoLiteral(tentativa);
  await botao(page, "Acertei").click();

  for (let i = 2; i <= 3; i++) {
    await expect(
      page.getByRole("heading", { name: "Pergunta " + i + " de 3" }),
    ).toBeVisible();
    await botao(page, "Revelar resposta").click();
    await botao(page, "Acertei").click();
  }
  await escrever(page, tentativaCaso);
  await expect(
    page.getByText("Rascunho salvo.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await conferirTextoLiteral(tentativaCaso);
  await botao(page, "Conferir solução").click();
  await expect(botao(page, "Preciso rever · concluir")).toBeVisible();
  await page.reload();
  await conferirTextoLiteral(tentativaCaso);
  await botao(page, "Preciso rever · concluir").click();
  await expect(
    page.getByRole("heading", { name: "Rodada concluída" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Rodada concluída" }),
  ).toBeVisible();
  const { estado } = await lerBanco(page);
  expect(estado.casos).toHaveLength(1);
  expect(estado.historico).toHaveLength(3);
  expect(estado.historico[0].rascunho).toBe(tentativa);
  expect(estado.casos[0].rascunho).toBe(tentativaCaso);
});

test("duas abas e clique duplicado registram apenas uma avaliação", async ({
  page,
  context,
}) => {
  await abrirLeitura(page);
  await botao(page, "Perguntas da seção").click();
  await botao(page, "Revelar resposta").click();
  const outra = await context.newPage();
  await outra.goto("/");
  await botao(outra, "Continuar de onde parei").click();

  await botao(outra, "Acertei").evaluate((botao) => {
    botao.click();
    botao.click();
  });
  await expect(
    outra.getByRole("heading", { name: "Pergunta 2 de 3" }),
  ).toBeVisible();
  const confirmado = await lerBanco(outra);
  expect(confirmado.estado.historico).toHaveLength(1);
  expect(Object.keys(confirmado.estado.cards)).toEqual([
    "renuncia.autorizacao",
  ]);

  await escrever(page, "Tentativa local da primeira aba.");
  await botao(page, "Acertei").click();
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await lerBanco(page)).toEqual(confirmado);
  await botao(page, "Carregar versão salva").click();
  await expect(
    page.getByRole("heading", { name: "Pergunta 2 de 3" }),
  ).toBeVisible();
  await expect(botao(page, "Revelar resposta")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Rascunho desta aba" }),
  ).toHaveValue("Tentativa local da primeira aba.");
});

test("falha de quota mantém o texto local e o último estado confirmado até nova tentativa", async ({
  page,
}) => {
  await page.addInitScript(interceptarEscrita, chaveAtual);
  await abrirLeitura(page);
  await botao(page, "Perguntas da seção").click();
  await escrever(page, "Texto confirmado.");
  await expect(
    page.getByText("Rascunho salvo.", { exact: true }),
  ).toBeVisible();
  const antes = await lerBanco(page);
  await definirFalha(page, "quota");
  await escrever(page, "Texto ainda sem confirmação.");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(rascunho(page)).toHaveValue("Texto ainda sem confirmação.");
  expect(await lerBanco(page)).toEqual(antes);
  await definirFalha(page, null);
  await botao(page, "Tentar novamente").click();
  await expect(
    page.getByText("Rascunho salvo.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(rascunho(page)).toHaveValue("Texto ainda sem confirmação.");
});

test("abortar a avaliação preserva o cartão e a pergunta até repetir a gravação", async ({
  page,
}) => {
  await page.addInitScript(interceptarEscrita, chaveAtual);
  await abrirLeitura(page);
  await botao(page, "Perguntas da seção").click();
  await botao(page, "Revelar resposta").click();
  await expect(botao(page, "Acertei")).toBeVisible();
  const antes = await lerBanco(page);
  await definirFalha(page, "abort");
  await botao(page, "Acertei").click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Pergunta 1 de 3" }),
  ).toBeVisible();
  expect(await lerBanco(page)).toEqual(antes);

  await botao(page, "Salvar e sair").click();
  await expect(page.getByRole("alert")).toBeVisible();
  await definirFalha(page, null);
  await botao(page, "Tentar novamente").click();
  await expect(
    page.getByRole("heading", { name: "Pergunta 2 de 3" }),
  ).toBeVisible();
  const { estado } = await lerBanco(page);
  expect(estado.historico).toHaveLength(1);
  expect(Object.keys(estado.cards)).toEqual(["renuncia.autorizacao"]);
});

test("migração abortada preserva o legado e outra abertura não reaplica a conversão", async ({
  page,
}) => {
  const data = new Date("2025-07-02T18:00:00.000Z");
  const { card, revlog } = await avaliar(null, 3, data);
  const id = "renuncia.autorizacao";
  const legado = {
    cards: { [id]: card },
    historico: [{ id, revisao: false, registro: revlog }],
    casos: [{ acerto: true, data }],
    sessao: {
      etapa: "recuperação",
      revisao: true,
      ids: [id],
      i: 0,
      aberta: true,
    },
    pausa: { etapa: "leitura" },
  };
  await semearLegado(page, legado);
  const original = await lerBanco(page, "lume.amostra.1");
  await definirFalha(page, "abort");
  await page.addInitScript(interceptarEscrita, chaveAtual);
  await page.goto("/");
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await lerBanco(page)).toBeUndefined();
  expect(await lerBanco(page, "lume.amostra.1")).toEqual(original);

  await definirFalha(page, null);
  await page.reload();
  await expect(
    page.getByRole("button", { name: /^Retomar revisão/ }),
  ).toBeVisible();
  const restaurado = await lerBanco(page);
  expect(restaurado.estado.cards[id].dueAt).toEqual(card.dueAt);
  expect(restaurado.estado.historico).toHaveLength(1);
  expect(restaurado.estado.casos).toHaveLength(1);
  expect(restaurado.estado.pausa.etapa).toBe("leitura");
  await page.reload();
  await expect(
    page.getByRole("button", { name: /^Retomar revisão/ }),
  ).toBeVisible();
  expect(await lerBanco(page)).toEqual(restaurado);
  expect(await lerBanco(page, "lume.amostra.1")).toEqual(original);
});

test("armazenamento indisponível é comunicado antes de permitir uma avaliação", async ({
  page,
}) => {
  await page.addInitScript(() => {
    globalThis.IDBFactory.prototype.open = () => {
      throw new globalThis.DOMException("Acesso indisponível", "SecurityError");
    };
  });
  await page.goto("/");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(botao(page, "Iniciar leitura")).toHaveCount(0);
  await expect(botao(page, "Acertei")).toHaveCount(0);
});

test("uma pergunta retirada não é substituída por posição ao retomar", async ({
  page,
}) => {
  await semearLegado(page, {
    cards: {},
    historico: [],
    casos: [],
    sessao: {
      etapa: "recuperação",
      ids: ["pergunta.retirada", "renuncia.habilitacao"],
      i: 0,
      aberta: true,
    },
  });
  await page.goto("/");
  await botao(page, "Continuar de onde parei").click();
  await expect(
    page.getByRole("heading", { name: "Conteúdo indisponível" }),
  ).toBeVisible();
  await expect(botao(page, "Acertei")).toHaveCount(0);
  await botao(page, "Continuar com o item disponível").click();
  await expect(botao(page, "Revelar resposta")).toBeVisible();
  expect((await lerBanco(page)).estado.historico).toHaveLength(0);
});

test("uma unidade retirada permite voltar à Lei com a sessão preservada", async ({
  page,
}) => {
  await semearLegado(page, {
    cards: {},
    historico: [],
    casos: [],
    sessao: {
      unidadeId: "tema.retirado",
      etapa: "leitura",
      secaoId: "tema.retirado.secao",
    },
  });
  await page.goto("/");
  await botao(page, "Continuar de onde parei").click();
  await expect(
    page.getByRole("heading", { name: "Conteúdo indisponível" }),
  ).toBeVisible();
  await botao(page, "Abrir a Lei").click();
  await expect(
    page.getByRole("heading", { name: "Lei", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("searchbox", { name: "Buscar instituto ou artigo" }),
  ).toBeVisible();
  expect((await lerBanco(page)).estado.sessao.unidadeId).toBe("tema.retirado");
});

test("Voltar do navegador aguarda o rascunho e recupera o destino após falha de quota", async ({
  page,
}) => {
  await page.addInitScript(interceptarEscrita, chaveAtual);
  await abrirLeitura(page);
  await botao(page, "Perguntas da seção").click();
  await expect(botao(page, "Revelar resposta")).toBeVisible();
  const ultimo = await lerBanco(page);
  const texto = "rascunho-pessoal-de-teste";
  await definirFalha(page, "quota");
  await escrever(page, texto);
  await page.goBack();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Pergunta 1 de 3" }),
  ).toBeVisible();
  await expect(rascunho(page)).toHaveValue(texto);
  expect(page.url()).not.toContain(texto);
  expect(await lerBanco(page)).toEqual(ultimo);
  await definirFalha(page, null);
  await botao(page, "Tentar novamente").click();
  await expect(
    page.getByRole("heading", { name: "Lei", exact: true }),
  ).toBeVisible();
  expect(page.url()).not.toContain(texto);
  const gravado = (await lerBanco(page)).estado.sessao;
  expect(gravado.rascunhos[gravado.perguntaId]).toBe(texto);
  expect(gravado.aberta).toBe(false);
});
