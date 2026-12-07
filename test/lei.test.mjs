import test from "node:test";
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { Rating } from "ts-fsrs";
import { criarCatalogo, recortarAcervo } from "../src/dados/catalogo.js";
import { dominio, situacaoDoArtigo } from "../src/dominio/lei.js";
import { avaliar, previsoes, retencao } from "../src/dominio/revisao.js";
import { intervalo } from "../src/interface/elementos.js";
import { avaliarArtigo } from "../src/dominio/revisao-artigos.js";
import { resolverLei, temaDoArtigo } from "../src/interface/tela-lei.js";

const ler = (padrao) =>
  globSync(padrao).map((f) => JSON.parse(readFileSync(f, "utf8")));
const catalogo = criarCatalogo(
  recortarAcervo(ler("acervo/*/*/*.json"), ler("acervo/dispositivos/*.json"), {
    demonstracao: true,
    data: "2026-12-05",
  }),
);
const t = new Date("2026-12-05T12:00:00Z");
const dias = (n) => new Date(+t + n * 864e5);

test("o domínio é a média da retenção nas perguntas com cartão", async () => {
  const d = catalogo.artigo("CC", "1.815");
  const perguntas = catalogo.perguntasDoArtigo(d);
  assert.ok(perguntas.length >= 2);
  // Sem cartão não há domínio: a interface mostra "não estudado", nunca 0%.
  assert.equal(dominio({}, perguntas, t), undefined);
  const { card } = await avaliar(undefined, Rating.Good, t);
  const cards = { [perguntas[0].id]: card };
  assert.equal(dominio(cards, perguntas, t), retencao(card, t));
  // A retenção estimada cai com o tempo e fica entre 0 e 1.
  const depois = dominio(cards, perguntas, dias(30));
  assert.ok(depois > 0 && depois < dominio(cards, perguntas, dias(1)));
  const { card: errada } = await avaliar(undefined, Rating.Again, t);
  cards[perguntas[1].id] = errada;
  const media = (retencao(card, dias(3)) + retencao(errada, dias(3))) / 2;
  assert.equal(dominio(cards, perguntas, dias(3)), media);
  assert.equal(retencao(undefined, t), undefined);
});

test("a situação do artigo considera o cartão da leitura", async () => {
  // A impressão da versão sai do build; aqui basta uma válida.
  const d = { ...catalogo.artigo("CC", "1.817"), versaoTexto: "a".repeat(64) };
  const perguntas = catalogo.perguntasDoArtigo(d);
  const db = { cards: {}, revisoesArtigos: {} };
  assert.deepEqual(situacaoDoArtigo(db, perguntas, d, t), {
    dominio: undefined,
    estudado: false,
    vencido: false,
    estado: "nova",
  });
  assert.ok(await avaliarArtigo(db, d, "revisar", t));
  const s = situacaoDoArtigo(db, perguntas, d, dias(2));
  assert.equal(s.estudado, true);
  assert.equal(s.vencido, true);
  // A leitura avaliada não substitui o domínio das perguntas.
  assert.equal(s.dominio, undefined);
});

test("cada artigo reúne perguntas, conexões e casos pelo diploma e número", () => {
  const d1813 = catalogo.artigo("CC", "1.813");
  // A amostra cita a síntese; as perguntas contam para o mesmo artigo.
  const ids = catalogo.perguntasDoArtigo(d1813).map((p) => p.id);
  assert.ok(ids.includes("renuncia.autorizacao"));
  assert.ok(
    ids.some((id) => id.startsWith("civil.sucessoes.aceitacao-renuncia.")),
  );
  assert.equal(new Set(ids).size, ids.length);
  const temas = catalogo.referenciasDoArtigo(d1813).map((r) => r.unidade.id);
  assert.ok(temas.includes("civil.sucessoes.credores"));
  assert.ok(catalogo.casosDoArtigo(catalogo.artigo("CC", "1.815")).length > 0);
  assert.deepEqual(
    catalogo.capitulo(catalogo.artigo("CPC", "616")).map((d) => d.artigo),
    ["615", "616"],
  );
});

test("a Lei resolve tema e artigo pela busca e pela escolha", () => {
  // Sem escolha, o primeiro tema abre o capítulo da sua primeira referência.
  const inicial = resolverLei(catalogo, {});
  assert.equal(inicial.tema.id, catalogo.unidades[0].id);
  // Na busca, o artigo encontrado vai ao painel.
  const busca = resolverLei(catalogo, { consulta: "usufruto" });
  assert.equal(busca.d.id, "cc.1816.v1");
  assert.deepEqual(
    busca.achados.map((d) => d.id),
    ["cc.1816.v1"],
  );
  assert.equal(busca.tema.id, "civil.sucessoes.indignidade");
  // A síntese escolhida abre a transcrição integral do mesmo artigo.
  const sintese = resolverLei(catalogo, {
    artigo: "cc.1813.caput-par1.amostra-v1",
  });
  assert.equal(sintese.d.id, "cc.1813.v1");
  assert.equal(sintese.tema, undefined);
  // O tema atual permanece se estuda o artigo escolhido.
  const d = catalogo.artigo("CC", "1.813");
  assert.equal(
    temaDoArtigo(catalogo, d, "civil.sucessoes.credores"),
    "civil.sucessoes.credores",
  );
  assert.equal(
    temaDoArtigo(catalogo, d, "civil.sucessoes.indignidade"),
    "civil.sucessoes.aceitacao-renuncia",
  );
  assert.equal(
    temaDoArtigo(catalogo, catalogo.artigo("CPC", "642"), undefined),
    "civil.sucessoes.aceitacao-renuncia",
  );
});

test("remissões suportam Art. 1º, séries arts., citações interdiploma explícitas e ignoram diplomas ausentes", async () => {
  const { zonasDoTexto } = await import("../src/interface/lei.js");
  const baseCC = catalogo.artigo("CC", "1.814");
  const art1CC = { ...baseCC, id: "cc.1.v1", artigo: "1º", ref: "CC, art. 1º" };
  const falsoCPC = {
    ...catalogo.artigo("CPC", "615"),
    id: "cc.615.v1",
    diploma: "Código Civil",
    sigla: "CC",
    artigo: "615",
    ref: "CC, art. 615",
  };
  const cat = criarCatalogo({
    unidades: catalogo.unidades,
    dispositivos: [...catalogo.dispositivos.values(), art1CC, falsoCPC],
  });
  const alvo = cat.artigo("CC", "1.816");
  const texto =
    "Art. 1º-A. Ver arts. 1.814 e 1.815, o art. 1º deste Código, o art. 615 do CPC, mas não o art. 615 do Código Penal nem o art. 615 da Lei nº 9.999/1999.";
  const zonas = zonasDoTexto(texto, { ...alvo, artigo: "1º-A" }, cat);
  const links = zonas
    .filter((z) => z.abrir.includes("data-remissao"))
    .map((z) => [texto.slice(z.inicio, z.fim), z.abrir]);
  assert.equal(links.length, 4);
  assert.ok(links[0][0] === "arts. 1.814");
  assert.ok(links[0][1].includes('data-remissao="cc.1814.v1"'));
  assert.ok(links[1][0] === "1.815");
  assert.ok(links[1][1].includes('data-remissao="cc.1815.v1"'));
  assert.ok(links[2][0] === "art. 1º");
  assert.ok(links[2][1].includes('data-remissao="cc.1.v1"'));
  // Citação explícita ao CPC aponta para cpc.615.v1, nunca para cc.615.v1.
  assert.ok(links[3][0] === "art. 615");
  assert.ok(links[3][1].includes('data-remissao="cpc.615.v1"'));
  // Numero inicial com ordinal º incluso em .norma-numero
  const ini = zonas.find((z) => z.abrir.includes("norma-numero"));
  assert.equal(texto.slice(ini.inicio, ini.fim), "Art. 1º-A.");
});

test("telaLei projeta grifos inequívocos de recorte no capítulo e os lista no painel", async () => {
  const { telaLei } = await import("../src/interface/tela-lei.js");
  const recorte = {
    ...catalogo.artigo("CPC", "642"),
    versaoTexto: "a".repeat(64),
  };
  const cat = criarCatalogo({
    unidades: catalogo.unidades,
    dispositivos: [...catalogo.dispositivos.values()].map((d) =>
      d.id === recorte.id ? recorte : d,
    ),
  });
  const db = {
    cards: {},
    historico: [],
    casos: [],
    revisoesArtigos: {},
    grifos: [
      {
        referenciaId: recorte.id,
        versaoNormativa: recorte.versaoNormativa,
        versaoTexto: recorte.versaoTexto,
        inicio: recorte.texto.indexOf("dívidas vencidas"),
        fim:
          recorte.texto.indexOf("dívidas vencidas") + "dívidas vencidas".length,
        trecho: "dívidas vencidas",
        funcao: "regra",
      },
    ],
  };
  const saida = telaLei(
    db,
    cat,
    { artigo: recorte.id, selecao: "civil.sucessoes.aceitacao-renuncia" },
    () => "",
    t,
  );
  assert.match(
    saida,
    /<mark class="grifo grifo-regra" data-grifo="[^"]+">dívidas vencidas<\/mark>/,
  );
  assert.match(saida, /Grifos feitos no recorte da unidade\./);
});

test("endereçamento suporta deep-link ?artigo e rejeita parâmetros inválidos", async () => {
  const { endereco, lerEndereco } =
    await import("../src/interface/navegacao.js");
  assert.equal(
    endereco("Lei", "civil.sucessoes.indignidade", "cc.1814.v1"),
    "/#/lei/civil.sucessoes.indignidade?artigo=cc.1814.v1",
  );
  assert.deepEqual(
    lerEndereco(
      {
        pathname: "/",
        hash: "#/lei/civil.sucessoes.indignidade?artigo=cc.1814.v1",
      },
      catalogo.unidades,
    ),
    { view: "Lei", id: "civil.sucessoes.indignidade", artigo: "cc.1814.v1" },
  );
  assert.deepEqual(
    lerEndereco(
      { pathname: "/", hash: "#/lei?artigo=cc.1814.v1" },
      catalogo.unidades,
    ),
    { view: "Lei", artigo: "cc.1814.v1" },
  );
  for (const invalido of [
    "#/lei?artigo=cc.1.v1&artigo=cc.2.v1",
    "#/lei?artigo=cc.1.v1?extra=1",
    "#/lei?outro=1",
    "#/acervo?artigo=cc.1.v1",
  ]) {
    assert.deepEqual(
      lerEndereco({ pathname: "/", hash: invalido }, catalogo.unidades),
      { view: "indisponível" },
      invalido,
    );
  }
});

test("o intervalo de cada nota é o que a avaliação agenda", async () => {
  const now = new Date("2026-12-05T12:00:00Z");
  const primeira = await avaliar(undefined, 3, now);
  const depois = new Date("2026-12-12T12:00:00Z");
  const vencimentos = previsoes(primeira.card, depois);
  assert.deepEqual([...vencimentos.keys()], [1, 2, 3, 4]);
  for (const nota of [1, 2, 3, 4]) {
    const { card } = await avaliar(primeira.card, nota, depois);
    assert.equal(+vencimentos.get(nota), +card.dueAt, "nota " + nota);
  }
  assert.ok(previsoes(undefined, now).get(1) > now);
  const minuto = 6e4;
  const casos = [
    [0, "1 min"],
    [10 * minuto, "10 min"],
    [14 * 60 * minuto, "14 h"],
    [1.2 * 864e5, "1 dia"],
    [26 * 864e5, "26 dias"],
    [60 * 864e5, "2 meses"],
    [400 * 864e5, "1 ano"],
  ];
  for (const [ms, texto] of casos)
    assert.equal(intervalo(now, new Date(+now + ms)), texto);
});

test("E02: revisarSessao sincroniza aba com o item atual e não diz 'Venceu hoje' para cartão futuro", async () => {
  const { revisarSessao } = await import("../src/interface/tela-revisar.js");
  const now = new Date("2026-12-05T15:00:00Z");
  const futuro = new Date("2026-12-08T15:00:00Z");
  const [p] = catalogo.perguntas;
  const { card } = await avaliar(undefined, 3, now);
  card.dueAt = futuro;
  const db = {
    cards: { [p.id]: card },
    historico: [],
    casos: [],
    grifos: [],
    sessao: {
      id: "rev-1",
      etapa: "recuperação",
      revisao: true,
      ids: [p.id],
      i: 0,
      perguntaId: p.id,
      aberta: false,
    },
  };
  const saida = revisarSessao(db, db.sessao, catalogo, now, "artigos");
  // Como o item atual é pergunta ("hoje"), a aba volta a "todos" e o item não fica oculto.
  assert.match(saida, /id="aba-fila-todos"[^>]*aria-selected="true"/);
  assert.doesNotMatch(saida, /aria-current="step"\s+hidden/);
  assert.doesNotMatch(saida, /Venceu hoje/);
  assert.match(saida, /Próxima revisão em/);
});
