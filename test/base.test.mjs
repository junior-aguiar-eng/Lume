import test from "node:test";
import assert from "node:assert/strict";
import { DefaultScheduler, FSRSVersion, Rating } from "ts-fsrs";
import {
  ajustarAgenda,
  avaliar,
  previsoes,
  vencidas,
  notas,
  proximoVencimento,
} from "../src/dominio/revisao.js";

const now = new Date("2026-12-04T12:00Z");

test("as quatro avaliações preservam cartão, registro e configuração do FSRS", async () => {
  const referencia = await DefaultScheduler({
    maximumInterval: 60,
    enableFuzz: true,
  });
  const inicial = referencia.newCard({ now });
  const umDia = new Date(+now + 86400000);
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
    // Na primeira exposição, o FSRS propõe e o Lume limita a volta a um dia.
    const limitado =
      esperado.card.dueAt > umDia
        ? { ...esperado.card, dueAt: umDia, scheduledDays: 1 }
        : esperado.card;
    assert.deepEqual(
      { card, revlog },
      { card: limitado, revlog: esperado.revlog },
    );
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

test("a primeira volta fica em até um dia, nenhum intervalo passa de 60 dias e a agenda antiga se ajusta", async () => {
  const dia = 86400000;
  for (const grade of [1, 2, 3, 4]) {
    const { card } = await avaliar(undefined, grade, now);
    assert(card.dueAt - now <= dia);
    assert.equal(+previsoes(undefined, now).get(grade), +card.dueAt);
  }
  let card,
    instante = now,
    maior = 0;
  for (let i = 0; i < 8; i++) {
    const previsto = previsoes(card, instante).get(Rating.Easy);
    ({ card } = await avaliar(card, Rating.Easy, instante));
    assert.equal(+previsto, +card.dueAt);
    maior = Math.max(maior, card.dueAt - instante);
    instante = card.dueAt;
  }
  assert.equal(maior, 60 * dia);

  // Cartões agendados antes dos limites: só o vencimento muda.
  const referencia = await DefaultScheduler();
  const primeira = referencia.review({
    card: referencia.newCard({ now }),
    grade: Rating.Easy,
    now,
  }).card;
  let longo = primeira;
  for (let i = 0; i < 3; i++)
    longo = referencia.review({
      card: longo,
      grade: Rating.Easy,
      now: longo.dueAt,
    }).card;
  const curto = (await avaliar(undefined, Rating.Again, now)).card;
  assert(
    primeira.dueAt - now > dia && longo.dueAt - longo.lastReviewAt > 60 * dia,
  );
  const db = {
    cards: { primeira, longo, curto },
    revisoesArtigos: { "cc.1.v1@x": { card: primeira } },
  };
  const historico = structuredClone(db);
  assert.equal(ajustarAgenda(db), 3);
  assert.equal(+db.cards.primeira.dueAt, +now + dia);
  assert.equal(+db.cards.longo.dueAt, +longo.lastReviewAt + 60 * dia);
  assert.equal(db.cards.curto, curto);
  assert.equal(+db.revisoesArtigos["cc.1.v1@x"].card.dueAt, +now + dia);
  for (const nome of ["primeira", "longo"]) {
    const { dueAt, scheduledDays, ...resto } = db.cards[nome];
    const { dueAt: d0, scheduledDays: s0, ...antes } = historico.cards[nome];
    assert.deepEqual(resto, antes);
    assert(dueAt < d0 && scheduledDays < s0);
  }
  assert.equal(ajustarAgenda(db), 0);
});
