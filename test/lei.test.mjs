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
