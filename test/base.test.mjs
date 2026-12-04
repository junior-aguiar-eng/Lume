import test from "node:test";
import assert from "node:assert/strict";
import { avaliar, vencidas, notas } from "../src/dominio/revisao.js";
const now = new Date("2026-12-04T12:00Z");
test("quatro avaliações geram datas e preservam a nota", async () => {
  for (const grade of notas.keys()) {
    const r = await avaliar(null, grade, now);
    assert.ok(r.card.dueAt > now);
    assert.equal(r.revlog.rating, grade);
  }
  await assert.rejects(avaliar(null, 9, now));
});
test("fila seleciona apenas vencidas em ordem e aceita o vencimento exato", () => {
  assert.deepEqual(
    vencidas(
      {
        a: { dueAt: now },
        b: { dueAt: new Date(0) },
        c: { dueAt: new Date(+now + 1) },
      },
      now,
    ),
    ["b", "a"],
  );
});
test("revisão mantém identidade do item", async () => {
  const { card } = await avaliar(null, 3, now);
  const r = await avaliar(structuredClone(card), 2, card.dueAt);
  assert.equal(r.card.cardId, card.cardId);
  assert.equal(r.card.reps, 2);
});
