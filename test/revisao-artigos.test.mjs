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
  const motor = await DefaultScheduler({ maximumInterval: 60 });
  assert.equal(await avaliarArtigo(db, cc, "entendi", t), true);
  const inicial = estadoDoArtigo(db, cc);
  assert.equal(inicial.escolha, "entendi");
  let esperado = motor.review({
    card: inicial.base,
    grade: Rating.Good,
    now: t,
  });
  // Primeira exposição: a volta proposta pelo FSRS fica limitada a um dia.
  assert(esperado.card.dueAt - t > 86400000);
  assert.deepEqual(inicial.card, {
    ...esperado.card,
    dueAt: new Date(+t + 86400000),
    scheduledDays: 1,
  });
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

test("Revisar junta perguntas e artigos vencidos sem misturar os cartões e pula o artigo já avaliado", async () => {
  const { agir, filaDeRevisao } = await import("../src/dominio/sessao.js");
  const { chaveDoArtigo } = await import("../src/dominio/revisao-artigos.js");
  const db = migrarLegado(undefined);
  await avaliarArtigo(db, cc, "revisar", t);
  await avaliarArtigo(db, cpc, "revisar", t);
  const vence = estadoDoArtigo(db, cc).card.dueAt;
  db.cards.q = {
    ...structuredClone(estadoDoArtigo(db, cc).card),
    dueAt: new Date(+vence + 1),
  };
  const perguntas = [{ id: "q" }];
  const dispositivos = [cc, cpc];
  const agora = new Date(+vence + 60000);
  const chaves = [chaveDoArtigo(cc), chaveDoArtigo(cpc)];
  const fila = filaDeRevisao(db, perguntas, dispositivos, agora);
  // Mesmo vencimento: desempata pelo ID; a pergunta venceu depois.
  assert.deepEqual(fila, [...chaves, "q"]);
  assert.deepEqual(Object.keys(db.cards), ["q"]);
  assert.equal(filaDeRevisao(db, perguntas, dispositivos, t).length, 0);

  const ag = (a, id) =>
    agir(db, a, undefined, perguntas, agora, id, dispositivos);
  assert.equal(await ag("revisar"), undefined);
  const s = db.sessao;
  assert.deepEqual(s.ids, fila);
  const [primeiro, segundo] = chaves;
  // Nota antes de revelar, item fora de ordem e pulo de artigo vencido falham.
  assert.equal(await ag("entendi", primeiro), false);
  assert.equal(await ag("abrir", segundo), false);
  assert.equal(await ag("pular-indisponivel", primeiro), false);
  assert.equal(await ag("abrir"), false);
  assert.notEqual(await ag("abrir", primeiro), false);
  assert.notEqual(await ag("entendi", primeiro), false);
  assert.equal(estadoDoArtigo(db, cc).escolha, "entendi");
  assert(estadoDoArtigo(db, cc).card.dueAt > agora);
  assert.deepEqual(Object.keys(db.cards), ["q"]);

  // O segundo artigo foi avaliado na Lei antes de chegar a vez dele.
  await avaliarArtigo(db, cpc, "entendi", agora);
  assert.equal(await ag("abrir", segundo), false);
  assert.notEqual(await ag("pular-indisponivel", segundo), false);
  assert.equal(s.perguntaId, "q");
  assert.deepEqual(db.sessao.ids, fila);
  validarEstado(structuredClone(db));
});

test("migração aceita chave de artigo apenas na rodada de Revisar", () => {
  const db = migrarLegado(undefined);
  const chave = cc.id + "@" + cc.versaoTexto;
  const rodada = {
    id: "r",
    etapa: "recuperação",
    revisao: true,
    ids: [chave],
    i: 0,
    perguntaId: chave,
    aberta: false,
    versaoFormato: 2,
  };
  const valido = { ...db, sessao: rodada };
  assert.doesNotThrow(() => validarEstado(structuredClone(valido)));
  assert.throws(() =>
    validarEstado({ ...db, sessao: { ...rodada, revisao: false } }),
  );
  assert.throws(() =>
    validarEstado({
      ...db,
      sessao: {
        ...rodada,
        ids: ["cc.1817@curta"],
        perguntaId: "cc.1817@curta",
      },
    }),
  );
});
