import test from "node:test";
import assert from "node:assert/strict";
import { indicadores } from "../src/dominio/indicadores.js";
import { avaliar } from "../src/dominio/revisao.js";
import { migrarLegado } from "../src/dados/migracao.js";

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
  let r = indicadores(db, agora);
  assert.deepEqual(r, {
    revisao: { acertos: 0, total: 0, dias: 30 },
    aplicacao: { acertos: 0, total: 0 },
  });
  await responder(db, "a", 2, agora, false);
  await responder(db, "b", 1, agora, false);
  db.casos.push({ acerto: false, data: agora });
  r = indicadores(db, agora);
  assert.deepEqual(r.revisao, { acertos: 0, total: 0, dias: 30 });
  assert.deepEqual(r.aplicacao, { acertos: 0, total: 1 });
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
  const r = indicadores(db, agora);
  assert.deepEqual(r.revisao, { acertos: 3, total: 4, dias: 30 });
  assert.deepEqual(copia, db);
});

test("histórico incompleto de versões antigas não conta a revisão no dia da exposição nem classifica releitura como revisão", async () => {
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
  const r = indicadores(db, agora);
  assert.deepEqual(r.revisao, { acertos: 1, total: 1, dias: 30 });
});
