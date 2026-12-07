import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { URL } from "node:url";

const { Response } = globalThis;
import { criarAgenda } from "../src/app/agenda.js";
import { criarLeis, dependeDaLeiIntegral } from "../src/app/leis.js";

// Roda o src/sw.js num contexto isolado, com cache e rede simulados.
function servico({ rede, guardados = {} }) {
  const chamadas = [];
  const cache = {
    match: async (pedido) => guardados[pedido.url ?? String(pedido)],
    addAll: async () => {},
  };
  const ouvintes = {};
  const sandbox = {
    URL,
    Response,
    caches: {
      open: async () => cache,
      keys: async () => [],
      delete: async () => {},
    },
    registration: { scope: "https://lume.test/Lume/" },
    location: { origin: "https://lume.test" },
    clients: { claim: async () => {} },
    fetch: async (pedido) => {
      chamadas.push(pedido.url);
      return rede(pedido);
    },
    addEventListener: (nome, funcao) => (ouvintes[nome] = funcao),
  };
  vm.createContext(sandbox);
  vm.runInContext(
    readFileSync("src/sw.js", "utf8")
      .replace("__VERSAO__", "teste")
      .replace('"__ATIVOS__"', "[]"),
    sandbox,
  );
  return {
    chamadas,
    async pedir(url, modo = "no-cors") {
      let resposta;
      ouvintes.fetch({
        request: { url, method: "GET", mode: modo },
        respondWith: (promessa) => (resposta = promessa),
      });
      return resposta;
    },
  };
}

const abertura = "https://lume.test/Lume/index.html";

test("o worker da raiz não serve seu HTML para a demonstração", async () => {
  const sw = servico({
    rede: async () => {
      throw new TypeError("sem rede");
    },
    guardados: { [abertura]: new Response("estudo") },
  });
  assert.equal(
    await sw.pedir("https://lume.test/Lume/demo/", "navigate"),
    undefined,
  );
  assert.deepEqual(sw.chamadas, []);
});

test("a abertura do aplicativo vem da rede quando há conexão, para a versão nova aparecer", async () => {
  const sw = servico({
    rede: async () => new Response("versão nova"),
    guardados: { [abertura]: new Response("versão velha") },
  });
  const resposta = await sw.pedir("https://lume.test/Lume/", "navigate");
  assert.equal(await resposta.text(), "versão nova");
});

test("sem rede, ou com erro do servidor, a abertura vem do cache", async () => {
  const guardados = { [abertura]: new Response("versão guardada") };
  const offline = servico({
    rede: async () => {
      throw new TypeError("sem rede");
    },
    guardados,
  });
  assert.equal(
    await (await offline.pedir("https://lume.test/Lume/", "navigate")).text(),
    "versão guardada",
  );
  const quebrado = servico({
    rede: async () => new Response("erro", { status: 500 }),
    guardados: { [abertura]: new Response("versão guardada") },
  });
  assert.equal(
    await (await quebrado.pedir("https://lume.test/Lume/", "navigate")).text(),
    "versão guardada",
  );
  const semNada = servico({
    rede: async () => new Response("erro", { status: 500 }),
  });
  assert.equal(
    (await semNada.pedir("https://lume.test/Lume/", "navigate")).status,
    500,
  );
});

test("os ativos com hash no nome saem do cache sem ir à rede", async () => {
  const url = "https://lume.test/Lume/assets/CC-abc.js";
  const sw = servico({
    rede: async () => new Response("rede"),
    guardados: { [url]: new Response("guardado") },
  });
  assert.equal(await (await sw.pedir(url)).text(), "guardado");
  assert.deepEqual(sw.chamadas, []);
  const faltando = servico({ rede: async () => new Response("rede") });
  assert.equal(await (await faltando.pedir(url)).text(), "rede");
});

test("a lei integral só fica pronta no último aviso, para a tela não ficar em Carregando", async () => {
  const lei = (sigla) => ({
    sigla,
    carregar: async () => ({
      default: { sigla, diploma: "Código " + sigla, capitulos: [] },
    }),
  });
  const vistos = [];
  const leis = criarLeis({
    catalogo: { dispositivos: new Map(), incorporar() {} },
    leis: [lei("A"), lei("B")],
    aoIncorporar: (sigla) => vistos.push([sigla, leis.estado()]),
  });
  assert.equal(leis.estado(), "pendente");
  await leis.carregarTodas();
  assert.deepEqual(vistos, [
    ["A", "carregando"],
    ["B", "pronta"],
  ]);
  assert.equal(leis.estado(), "pronta");
});

test("só um progresso que cita dispositivos da lei integral pede o texto na abertura", () => {
  const dispositivos = new Map([["cc.1814.v1", {}]]);
  assert.equal(dependeDaLeiIntegral({}, dispositivos), false);
  assert.equal(dependeDaLeiIntegral(undefined, dispositivos), false);
  // Cartão de artigo e grifo de um dispositivo já no catálogo: nada a buscar.
  assert.equal(
    dependeDaLeiIntegral(
      {
        revisoesArtigos: { "cc.1814.v1@abc": {} },
        grifos: [{ referenciaId: "cc.1814.v1" }],
      },
      dispositivos,
    ),
    false,
  );
  // Cartão de artigo que só a lei integral traz.
  assert.equal(
    dependeDaLeiIntegral(
      { revisoesArtigos: { "cc.1.v1@abc": {} } },
      dispositivos,
    ),
    true,
  );
  // Grifo em artigo que só a lei integral traz.
  assert.equal(
    dependeDaLeiIntegral(
      { grifos: [{ referenciaId: "cpc.1072.v1" }] },
      dispositivos,
    ),
    true,
  );
});

test("V05: o SW encontra chunks da versão em waiting e limpa só seu próprio escopo", async () => {
  const url = "https://lume.test/Lume/assets/CC-v2.js";
  const cacheAtual = "lume:%2FLume%2F:teste";
  const cacheNovo = "lume:%2FLume%2F:nova";
  const cacheDemo = "lume:%2FLume%2Fdemo%2F:teste";
  const cachesSimulados = {
    [cacheAtual]: new Map(),
    [cacheDemo]: new Map([[url, new Response("cache da demo")]]),
    "lume-legado": new Map([[url, new Response("cache legado")]]),
    [cacheNovo]: new Map([[url, new Response("chunk-v2")]]),
  };
  const removidos = [];
  const ouvintes = {};
  const sandbox = {
    URL,
    Response,
    caches: {
      open: async (nome) => ({
        match: async (pedido) =>
          cachesSimulados[nome]?.get(pedido.url ?? String(pedido)),
        addAll: async () => {},
      }),
      keys: async () => Object.keys(cachesSimulados),
      delete: async (nome) => removidos.push(nome),
    },
    registration: { scope: "https://lume.test/Lume/" },
    location: { origin: "https://lume.test" },
    clients: { claim: async () => {} },
    fetch: async () => {
      throw new TypeError("offline");
    },
    addEventListener: (nome, funcao) => (ouvintes[nome] = funcao),
  };
  vm.createContext(sandbox);
  vm.runInContext(
    readFileSync("src/sw.js", "utf8")
      .replace("__VERSAO__", "teste")
      .replace('"__ATIVOS__"', "[]"),
    sandbox,
  );
  let resposta;
  ouvintes.fetch({
    request: { url, method: "GET", mode: "no-cors" },
    respondWith: (promessa) => (resposta = promessa),
  });
  assert.equal(await (await resposta).text(), "chunk-v2");
  let ativacao;
  ouvintes.activate({ waitUntil: (promessa) => (ativacao = promessa) });
  await ativacao;
  assert.deepEqual(removidos, [cacheNovo]);
});

test("V02 (E01): criarAgenda lê dispositivos incorporados depois da abertura no badge do cabeçalho", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const agora = new Date("2026-12-10T12:00:00Z");
  const vencido = new Date("2026-12-10T11:00:00Z");
  const d = { id: "cc.100.v1", versaoTexto: "a".repeat(64) };
  const catalogo = { dispositivos: new Map(), mapas: [] };
  const db = {
    cards: {},
    revisoesArtigos: {
      [`${d.id}@${d.versaoTexto}`]: { card: { dueAt: vencido } },
    },
  };
  const contagem = { hidden: true, innerHTML: "" };
  const revisarAgora = { hidden: true, dataset: {} };
  const agenda = criarAgenda({
    main: {},
    revisarAgora,
    contagem,
    catalogo,
    perguntas: [],
    estado: () => ({ db, view: "Hoje" }),
    conteudo: () => "",
  });
  agenda.atualizarVencimento(agora);
  assert.equal(contagem.hidden, true);
  // Lei integral carrega depois da criação da agenda: o badge deve acusar 1 vencido.
  catalogo.dispositivos.set(d.id, d);
  agenda.atualizarVencimento(agora);
  assert.equal(contagem.hidden, false);
  assert.match(contagem.innerHTML, /^1</);
  assert.equal(revisarAgora.hidden, false);
});

test("E02: criarLeis com lista vazia mantém estado pronta após carregarTodas()", async () => {
  const leis = criarLeis({
    catalogo: { incorporar() {}, dispositivos: new Map() },
    leis: [],
    aoIncorporar() {},
  });
  assert.equal(leis.estado(), "pronta");
  await leis.carregarTodas();
  assert.equal(leis.estado(), "pronta");
});
