import test from "node:test";
import assert from "node:assert/strict";
import { DefaultScheduler, FSRSVersion, Rating } from "ts-fsrs";
import {
  avaliar,
  vencidas,
  notas,
  proximoVencimento,
} from "../src/dominio/revisao.js";

const now = new Date("2026-12-04T12:00Z");

test("as quatro avaliações preservam cartão, registro e configuração do FSRS", async () => {
  const referencia = await DefaultScheduler();
  const inicial = referencia.newCard({ now });
  const botoes = [
    [Rating.Again, "Errei ou faltou algo essencial"],
    [Rating.Hard, "Acertei com dificuldade"],
    [Rating.Good, "Acertei"],
    [Rating.Easy, "Acertei com facilidade"],
  ];
  assert.deepEqual([...notas], botoes);
  for (const [grade] of botoes) {
    const entrada = structuredClone(inicial);
    const esperado = referencia.review({ card: inicial, grade, now });
    const { card, revlog, motor } = await avaliar(entrada, grade, now);
    assert.deepEqual({ card, revlog }, esperado);
    assert.deepEqual(entrada, inicial);
    assert.deepEqual(motor, {
      biblioteca: "ts-fsrs",
      versao: FSRSVersion,
      modelo: referencia.definition.model.name,
      parametros: referencia.config,
    });
    // A configuração persistida precisa bastar para reconstruir o agendamento.
    const reaberto = await DefaultScheduler({
      ...motor.parametros,
      version: motor.modelo.toUpperCase(),
    });
    assert.deepEqual(reaberto.review({ card: entrada, grade, now }), esperado);
  }
  await assert.rejects(avaliar(null, 9, now), /Avaliação inválida/);
});

test("fila usa instante absoluto e desempata por ID, inclusive na virada do dia", () => {
  const virada = new Date("2026-12-05T00:00:00-03:00");
  const cards = {
    z: { dueAt: virada },
    b: { dueAt: new Date(+virada - 1) },
    a: { dueAt: virada },
    c: { dueAt: new Date(+virada + 1) },
  };
  assert.deepEqual(vencidas(cards, new Date(+virada - 1)), ["b"]);
  assert.deepEqual(vencidas(cards, virada), ["b", "a", "z"]);
  assert.deepEqual(vencidas(cards, new Date(+virada + 1)), [
    "b",
    "a",
    "z",
    "c",
  ]);
});

test("próximo vencimento considera apenas perguntas ativas e estritamente futuras", () => {
  const cards = {
    hoje: { dueAt: now },
    retirada: { dueAt: new Date(+now + 1) },
    aindaHoje: { dueAt: new Date(+now + 2) },
    depois: { dueAt: new Date(+now + 3) },
  };
  const ativas = ["depois", "hoje", "nova", "aindaHoje"].map((id) => ({ id }));
  assert.equal(proximoVencimento(cards, ativas, now), cards.aindaHoje.dueAt);
  assert.equal(
    proximoVencimento(cards, ativas, cards.aindaHoje.dueAt),
    cards.depois.dueAt,
  );
  assert.equal(proximoVencimento(cards, ativas, cards.depois.dueAt), undefined);
});

test("revisão no vencimento nativo mantém a identidade e o histórico do cartão", async () => {
  const primeiro = await avaliar(null, Rating.Again, now);
  const proxima = primeiro.card.dueAt;
  assert.equal(
    proxima.toISOString().slice(0, 10),
    now.toISOString().slice(0, 10),
  );
  const segundo = await avaliar(
    structuredClone(primeiro.card),
    Rating.Hard,
    proxima,
  );
  const referencia = await DefaultScheduler();
  assert.deepEqual(
    { card: segundo.card, revlog: segundo.revlog },
    referencia.review({
      card: primeiro.card,
      grade: Rating.Hard,
      now: proxima,
    }),
  );
  assert.equal(segundo.card.cardId, primeiro.card.cardId);
  assert.equal(segundo.card.reps, 2);
  assert.equal(segundo.revlog.reviewTime.getTime(), proxima.getTime());
});
