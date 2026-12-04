import test from "node:test";
import assert from "node:assert/strict";
import { agir } from "../src/dominio/sessao.js";
test("uma revisão interrompe a leitura sem apagar o ponto salvo", async () => {
  const db = { cards: {}, historico: [], casos: [] },
    itens = [{ id: "x" }];
  const agirEm = (a, data) => agir(db, a, itens, data);
  await agirEm("ler");
  await agirEm("perguntas");
  await agirEm("3");
  assert.equal(db.historico.length, 0);
  await agirEm("abrir");
  await agirEm("3");
  const antes = structuredClone(db.sessao);
  await agirEm("revisar", db.cards.x.dueAt);
  assert.equal(db.sessao.revisao, true);
  await agirEm("abrir");
  await agirEm("3", db.cards.x.dueAt);
  await agirEm("fim");
  assert.deepEqual(db.sessao, antes);
  assert.deepEqual(
    db.historico.map((h) => h.revisao),
    [false, true],
  );
});
