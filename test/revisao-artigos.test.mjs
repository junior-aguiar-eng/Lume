import test from "node:test";
import assert from "node:assert/strict";
import { DefaultScheduler, Rating } from "ts-fsrs";
import { migrarLegado, validarEstado } from "../src/dados/migracao.js";
import {
  avaliarArtigo,
  estadoDoArtigo,
  artigosAgendados,
} from "../src/dominio/revisao-artigos.js";

const t = new Date("2026-12-05T12:00:00Z");
const cc = { id: "cc.1817.v1", versaoTexto: "a".repeat(64) };
const cpc = { id: "cpc.616.v1", versaoTexto: "b".repeat(64) };
const catalogo = (...ds) => ({
  dispositivos: new Map(ds.map((d) => [d.id, d])),
});

test("entendi e revisar usam Good e Again; corrigir antes de vencer substitui a última nota sobre a mesma base", async () => {
  const db = migrarLegado(undefined);
  const motor = await DefaultScheduler();
  assert.equal(await avaliarArtigo(db, cc, "entendi", t), true);
  const inicial = estadoDoArtigo(db, cc);
  assert.equal(inicial.escolha, "entendi");
  let esperado = motor.review({
    card: inicial.base,
    grade: Rating.Good,
    now: t,
  });
  assert.deepEqual(inicial.card, esperado.card);
  assert.deepEqual(inicial.historico[0].registro, esperado.revlog);
  // Uma correção tardia não deve nascer já vencida nem criar nova exposição.
  const depois = new Date(+t + 3600000);
  assert(inicial.card.dueAt > depois);
  assert.equal(await avaliarArtigo(db, cc, "entendi", depois), false);
  assert.equal(estadoDoArtigo(db, cc), inicial);
  assert.equal(await avaliarArtigo(db, cc, "revisar", depois), true);
  const corrigido = estadoDoArtigo(db, cc);
  esperado = motor.review({
    card: inicial.base,
    grade: Rating.Again,
    now: depois,
  });
  assert.deepEqual(corrigido.card, esperado.card);
  assert.deepEqual(
    corrigido.historico.map((h) => h.registro),
    [esperado.revlog],
  );
  assert.equal(corrigido.card.reps, 1);
  assert(corrigido.card.dueAt > depois);
  assert.deepEqual(db.cards, {});
  assert.deepEqual(db.historico, []);
  assert.deepEqual(db.casos, []);
  const vence = corrigido.card.dueAt;
  assert.equal(
    await avaliarArtigo(db, cc, "revisar", new Date(+vence - 1)),
    false,
  );
  assert.equal(await avaliarArtigo(db, cc, "revisar", vence), true);
  const proximo = estadoDoArtigo(db, cc);
  assert.equal(proximo.card.cardId, inicial.card.cardId);
  assert.deepEqual(proximo.base, corrigido.card);
  assert.deepEqual(
    proximo.card,
    motor.review({ card: corrigido.card, grade: Rating.Again, now: vence })
      .card,
  );
  assert.equal(proximo.historico.length, 2);
  assert.equal(proximo.card.reps, 2);
  await avaliarArtigo(db, cc, "entendi", new Date(+vence + 1000));
  const ajustado = estadoDoArtigo(db, cc);
  assert.equal(ajustado.historico.length, 2);
  assert.deepEqual(ajustado.historico[0], corrigido.historico[0]);
  assert.deepEqual(
    ajustado.card,
    motor.review({
      card: corrigido.card,
      grade: Rating.Good,
      now: new Date(+vence + 1000),
    }).card,
  );
  validarEstado(db, { conferirFsrs: true });
});

test("a agenda usa redações ativas, preserva o histórico de versões anteriores e ordena pelo vencimento", async () => {
  const db = migrarLegado(undefined),
    mudado = { ...cc, versaoTexto: "c".repeat(64) };
  assert.equal(estadoDoArtigo(db, cc), undefined);
  assert.deepEqual(artigosAgendados(db, catalogo(cc)), []);
  await avaliarArtigo(db, cc, "entendi", t);
  await avaliarArtigo(db, cpc, "revisar", t);
  assert.deepEqual(artigosAgendados(db, catalogo(cc, cpc)), [cpc, cc]);
  const antes = estadoDoArtigo(db, cc);
  assert.equal(estadoDoArtigo(db, mudado), undefined);
  assert.deepEqual(artigosAgendados(db, catalogo(mudado)), []);
  await avaliarArtigo(db, mudado, "revisar", t);
  assert.equal(estadoDoArtigo(db, cc), antes);
  assert.notEqual(estadoDoArtigo(db, mudado).card.cardId, antes.card.cardId);
  assert.deepEqual(artigosAgendados(db, catalogo(cpc, mudado)), [mudado, cpc]);
});

test("escritas concorrentes não duplicam tentativa e entradas inválidas não alteram o progresso", async () => {
  const db = migrarLegado(undefined);
  for (const [d, escolha, quando] of [
    [{ ...cc, versaoTexto: "x" }, "entendi", t],
    [cc, "outra", t],
    [cc, "entendi", new Date(NaN)],
  ]) {
    assert.equal(await avaliarArtigo(db, d, escolha, quando), false);
  }
  assert.equal(db.revisoesArtigos, undefined);
  const resultados = await Promise.all([
    avaliarArtigo(db, cc, "revisar", t),
    avaliarArtigo(db, cc, "revisar", t),
    avaliarArtigo(db, cpc, "entendi", t),
  ]);
  assert.equal(resultados.filter(Boolean).length, 2);
  assert.equal(estadoDoArtigo(db, cc).historico.length, 1);
  assert.equal(estadoDoArtigo(db, cpc).historico.length, 1);
});
