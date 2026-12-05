import test from "node:test";
import assert from "node:assert/strict";
import { indicadores } from "../src/dominio/indicadores.js";
import { avaliar } from "../src/dominio/revisao.js";
import { migrarLegado } from "../src/dados/migracao.js";

const perguntas = ["a", "b", "c"].map((id) => ({
  id,
  texto: "Pergunta " + id,
  fontes: ["cc." + id],
}));
const unidades = ["tema1", "tema2"].map((id) => ({
  id,
  revisaoEditorial: 1,
  perguntas,
  casos: [],
  secoes: [],
}));
const catalogo = { unidades, perguntas };
const vazio = () => migrarLegado(undefined);
async function responder(db, id, nota, instante, revisao) {
  const { card, revlog } = await avaliar(
    db.cards[id],
    nota,
    new Date(instante),
  );
  db.cards[id] = card;
  db.historico.push({ id, registro: revlog, revisao });
}

test("A20: histórico vazio e primeira exposição não fabricam observações de revisão", async () => {
  const db = vazio();
  const agora = new Date(2026, 5, 8, 12);
  let r = indicadores(db, catalogo, agora);
  assert.deepEqual(r.cobertura, { concluidas: 0, total: 2 });
  assert.deepEqual(r.primeira, { acertos: 0, total: 0 });
  assert.deepEqual(r.revisao, { acertos: 0, total: 0, dias: 30 });
  assert.deepEqual(r.aplicacao, { acertos: 0, total: 0 });
  assert.deepEqual(r.carga, { agora: 0, dias: [], proximo: undefined });
  await responder(db, "a", 2, agora, false);
  await responder(db, "b", 1, agora, false);
  db.casos.push({ acerto: false, data: agora });
  r = indicadores(db, catalogo, agora);
  assert.deepEqual(r.primeira, { acertos: 1, total: 2 });
  assert.deepEqual(r.revisao, { acertos: 0, total: 0, dias: 30 });
  assert.deepEqual(r.aplicacao, { acertos: 0, total: 1 });
  assert.deepEqual(r.cobertura, { concluidas: 0, total: 2 });
  assert.deepEqual(r.dificuldades, [
    {
      perguntaId: "b",
      texto: "Pergunta b",
      unidadeId: "tema1",
      fontes: ["cc.b"],
      falhas: 1,
    },
  ]);
});

test("A22: 30 dias civis locais, tentativas no mesmo dia e mudança de horário de verão", async (t) => {
  const fuso = globalThis.process.env.TZ;
  globalThis.process.env.TZ = "America/New_York";
  t.after(() => {
    if (fuso === undefined) delete globalThis.process.env.TZ;
    else globalThis.process.env.TZ = fuso;
  });
  const db = vazio(),
    agora = new Date("2026-03-30T11:30:00-04:00");
  await responder(db, "a", 1, "2026-02-27T22:00:00-05:00", false);
  await responder(db, "a", 2, "2026-02-27T23:00:00-05:00", true);
  await responder(db, "a", 1, "2026-02-28T23:59:59-05:00", true);
  await responder(db, "a", 1, "2026-03-01T00:00:00-05:00", true);
  await responder(db, "a", 4, "2026-03-01T23:59:00-05:00", true);
  await responder(db, "a", 4, "2026-03-02T00:00:00-05:00", true);
  await responder(db, "a", 2, "2026-03-08T03:00:00-04:00", true);
  await responder(db, "a", 1, "2026-03-30T11:31:00-04:00", true);
  await responder(db, "b", 3, "2026-03-29T22:00:00-04:00", false);
  await responder(db, "b", 1, "2026-03-29T23:59:59-04:00", true);
  await responder(db, "b", 2, "2026-03-30T00:00:00-04:00", true);
  db.historico.reverse();
  const copia = structuredClone(db);
  const r = indicadores(db, catalogo, agora);
  assert.deepEqual(r.revisao, { acertos: 3, total: 4, dias: 30 });
  assert.deepEqual(r.primeira, { acertos: 1, total: 2 });
  assert.equal(r.dificuldades.find((d) => d.perguntaId === "a").falhas, 1);
  assert.deepEqual(copia, db);
});

test("histórico incompleto de versões antigas não promove revisão à primeira exposição nem classifica releitura como revisão", async () => {
  const db = vazio(),
    agora = new Date(2026, 5, 8, 12);
  await responder(db, "a", 1, new Date(2026, 5, 4), false);
  await responder(db, "a", 2, new Date(2026, 5, 6), true);
  db.historico.shift();
  await responder(db, "b", 1, new Date(2026, 5, 3), false);
  await responder(db, "b", 4, new Date(2026, 5, 4), false);
  await responder(db, "b", 4, new Date(2026, 5, 6), undefined);
  await responder(db, "retirada", 4, new Date(2026, 5, 7), false);
  db.historico.push({ ...db.historico[0], id: undefined, legadoAmbiguo: true });
  const r = indicadores(db, catalogo, agora);
  assert.deepEqual(r.primeira, { acertos: 1, total: 2 });
  assert.deepEqual(r.revisao, { acertos: 1, total: 1, dias: 30 });
});

test("agenda usa uma data por cartão disponível e separa agora do restante do dia", () => {
  const db = vazio(),
    agora = new Date(2026, 5, 8, 12);
  const depois = new Date(2026, 5, 8, 18),
    amanha = new Date(2026, 5, 9, 9);
  db.cards = {
    a: { dueAt: agora },
    b: { dueAt: depois },
    c: { dueAt: amanha },
    fora: { dueAt: agora },
  };
  const carga = indicadores(db, catalogo, agora).carga;
  assert.deepEqual(carga, {
    agora: 1,
    proximo: depois,
    dias: [
      { dia: "2026-06-08", quantidade: 1, vencimento: depois },
      { dia: "2026-06-09", quantidade: 1, vencimento: amanha },
    ],
  });
  db.cards.a.dueAt = amanha;
  assert.equal(indicadores(db, catalogo, agora).carga.dias[1].quantidade, 2);
});

test("temas compartilham agenda e dificuldade; cobertura exige a versão concluída", async () => {
  const db = vazio(),
    agora = new Date(2026, 9, 10, 12);
  await responder(db, "a", 1, new Date(2026, 9, 6), false);
  db.historico.at(-1).unidadeId = "tema1";
  await responder(db, "a", 1, new Date(2026, 9, 7), true);
  db.historico.at(-1).unidadeId = "tema2";
  db.conclusoes = [
    { sessaoId: "s1", unidadeId: "tema1", revisaoEditorial: 1, data: agora },
    { sessaoId: "s2", unidadeId: "tema1", revisaoEditorial: 1, data: agora },
    { sessaoId: "s3", unidadeId: "tema2", revisaoEditorial: 2, data: agora },
  ];
  const r = indicadores(db, catalogo, agora);
  assert.deepEqual(r.cobertura, { concluidas: 1, total: 2 });
  assert.deepEqual(r.dificuldades, [
    {
      perguntaId: "a",
      texto: "Pergunta a",
      fontes: ["cc.a"],
      falhas: 2,
      unidadeId: "tema2",
    },
  ]);
  assert.deepEqual(r.carga, { agora: 1, dias: [], proximo: undefined });
});
