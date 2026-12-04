import test from "node:test";
import assert from "node:assert/strict";
import { agir, posicaoSalva, unidadeDaSessao } from "../src/dominio/sessao.js";
test("uma revisão interrompe a leitura sem apagar o ponto salvo", async () => {
  const db = { cards: {}, historico: [], casos: [] },
    itens = [{ id: "x" }];
  const unidade = {
    id: "tema",
    secoes: [{ id: "s" }],
    perguntas: itens,
    casos: [{ id: "caso" }],
  };
  const agirEm = (a, data) => agir(db, a, unidade, itens, data);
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

test("alternar unidades preserva leitura, cartões e casos independentes", async () => {
  const a = {
    id: "a",
    secoes: [{ id: "s1" }, { id: "s2" }],
    perguntas: [{ id: "pergunta-a" }],
    casos: [{ id: "a1" }, { id: "a2" }],
  };
  const b = {
    id: "b",
    secoes: [{ id: "s3" }],
    perguntas: [{ id: "pergunta-b" }],
    casos: [{ id: "b1" }],
  };
  const perguntas = [...a.perguntas, ...b.perguntas];
  const db = { cards: {}, historico: [], casos: [] };
  for (const comando of ["ler", "proxima-secao"])
    await agir(db, comando, a, perguntas);
  await agir(db, "ler", b, perguntas);
  assert.equal(db.sessao.unidadeId, "b");
  await agir(db, "ler", a, perguntas);
  assert.equal(db.sessao.secaoId, "s2");
  for (const comando of ["perguntas", "abrir", "3", "abrir", "erro"])
    await agir(db, comando, a, perguntas);
  assert.equal(db.sessao.casoId, "a2");
  assert.equal(db.sessao.aberta, false);
  assert.equal(db.sessao.etapa, "aplicação");
  await agir(db, "abrir", a, perguntas);
  await agir(db, "acerto", a, perguntas);
  assert.equal(db.sessao.etapa, "conclusão");
  assert.deepEqual(
    db.casos.map((c) => [c.casoId, c.acerto]),
    [
      ["a1", false],
      ["a2", true],
    ],
  );
  assert.deepEqual(Object.keys(db.cards), ["pergunta-a"]);
  await agir(db, "fim", a, perguntas);
  await agir(db, "ler", b, perguntas);
  assert.equal(db.sessao.etapa, "leitura");
});

test("rodada entre unidades conserva a pergunta pendente e a pausa após recarga", async () => {
  const unidades = [
    { id: "origem", perguntas: [{ id: "q1" }] },
    { id: "nova", perguntas: [{ id: "q2" }] },
  ];
  const perguntas = unidades.flatMap((u) => u.perguntas);
  const now = new Date();
  let db = {
    cards: { q1: { dueAt: now }, q2: { dueAt: now } },
    sessao: { id: "legado.sessao", unidadeId: "origem", etapa: "leitura" },
    historico: [],
    casos: [],
  };
  await agir(db, "revisar", unidades[0], perguntas, now);
  // A retirada da primeira pergunta muda a posição e o ID juntos.
  await agir(db, "pular-indisponivel", undefined, perguntas, now);
  db = structuredClone(db);
  assert.equal(db.sessao.unidadeId, undefined);
  assert.equal(unidadeDaSessao(db.sessao, unidades).id, "nova");
  assert.equal(db.pausa.unidadeId, "origem");
  assert.equal(unidadeDaSessao(db.sessao, [unidades[0]]), undefined);
  await agir(db, "pular-indisponivel", undefined, perguntas, now);
  assert.equal(db.sessao.etapa, "conclusão");
  await agir(db, "fim", undefined, perguntas, now);
  assert.equal(db.sessao.unidadeId, "origem");
});

test("posição ausente fora da migração não seleciona um item por suposição", () => {
  const itens = [{ id: "primeiro" }, { id: "segundo" }];
  assert.equal(posicaoSalva(itens), -1);
  assert.equal(posicaoSalva(itens, "retirado"), -1);
  assert.equal(posicaoSalva(itens, "segundo"), 1);
});

test("tentativas registram identidade, instante e o rascunho do item correto", async () => {
  const now = new Date("2026-12-04T12:00:00.000Z");
  const unidade = {
    id: "tema",
    revisaoEditorial: 3,
    secoes: [{ id: "s" }],
    perguntas: [{ id: "q" }],
    casos: [{ id: "c" }],
  };
  const db = { cards: {}, historico: [], casos: [] };
  const executar = (acao) => agir(db, acao, unidade, unidade.perguntas, now);
  await executar("ler");
  const sessaoId = db.sessao.id;
  assert.equal(typeof sessaoId, "string");
  assert.equal(db.sessao.revisaoEditorial, 3);
  assert.deepEqual(db.sessao.iniciadaEm, now);
  await executar("perguntas");
  assert.deepEqual(db.sessao.secoesConcluidas, ["s"]);
  assert.equal(db.sessao.perguntaId, "q");
  db.sessao.rascunhos = { q: "Primeira tentativa." };
  await executar("abrir");
  await executar("3");
  assert.equal(db.sessao.perguntaId, undefined);
  db.sessao.rascunhos.c = "Solução do caso.";
  await executar("abrir");
  await executar("erro");
  const [questao, caso] = [db.historico[0], db.casos[0]];
  for (const evento of [questao, caso]) {
    assert.equal(typeof evento.idEvento, "string");
    assert.equal(evento.sessaoId, sessaoId);
    assert.equal(evento.unidadeId, "tema");
    assert.deepEqual(evento.data, now);
    assert.equal(evento.revisaoEditorial, 3);
  }
  assert.notEqual(questao.idEvento, caso.idEvento);
  assert.equal(questao.perguntaId, "q");
  assert.equal(caso.casoId, "c");
  assert.equal(questao.rascunho, "Primeira tentativa.");
  assert.equal(caso.rascunho, "Solução do caso.");
});
