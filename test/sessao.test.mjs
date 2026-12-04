import test from "node:test";
import assert from "node:assert/strict";
import { agir, posicaoSalva, unidadeDaSessao } from "../src/dominio/sessao.js";
const questaoCaso = {
  texto: "O que se aplica?",
  resposta: "A regra.",
  essenciais: ["Requisito."],
  fontes: ["lei.artigo"],
};
const caso = (id) => ({ id, quesitos: [structuredClone(questaoCaso)] });
function clicar(db, acao, unidade, perguntas, now) {
  const s = db.sessao;
  const itemId =
    s?.etapa === "leitura"
      ? s.secaoId
      : s?.etapa === "recuperação"
        ? s.perguntaId
        : s?.casoId;
  return agir(db, acao, unidade, perguntas, now, itemId);
}
test("uma revisão interrompe a leitura sem apagar o ponto salvo", async () => {
  const db = { cards: {}, historico: [], casos: [] },
    itens = [{ id: "x" }];
  const unidade = {
    id: "tema",
    secoes: [{ id: "s" }],
    perguntas: itens,
    casos: [caso("caso")],
  };
  const agirEm = (a, data) => clicar(db, a, unidade, itens, data);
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
    casos: [caso("a1"), caso("a2")],
  };
  const b = {
    id: "b",
    secoes: [{ id: "s3" }],
    perguntas: [{ id: "pergunta-b" }],
    casos: [caso("b1")],
  };
  const perguntas = [...a.perguntas, ...b.perguntas];
  const db = { cards: {}, historico: [], casos: [] };
  for (const comando of ["ler", "proxima-secao"])
    await clicar(db, comando, a, perguntas);
  await clicar(db, "ler", b, perguntas);
  assert.equal(db.sessao.unidadeId, "b");
  await clicar(db, "ler", a, perguntas);
  assert.equal(db.sessao.secaoId, "s2");
  for (const comando of ["perguntas", "abrir", "3", "abrir", "erro"])
    await clicar(db, comando, a, perguntas);
  assert.equal(db.sessao.casoId, "a2");
  assert.equal(db.sessao.aberta, false);
  assert.equal(db.sessao.etapa, "aplicação");
  await clicar(db, "abrir", a, perguntas);
  await clicar(db, "acerto", a, perguntas);
  assert.equal(db.sessao.etapa, "conclusão");
  assert.deepEqual(
    db.casos.map((c) => [c.casoId, c.acerto]),
    [
      ["a1", false],
      ["a2", true],
    ],
  );
  assert.deepEqual(Object.keys(db.cards), ["pergunta-a"]);
  await clicar(db, "fim", a, perguntas);
  await clicar(db, "ler", b, perguntas);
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
  await clicar(db, "revisar", unidades[0], perguntas, now);
  // A retirada da primeira pergunta muda a posição e o ID juntos.
  await clicar(db, "pular-indisponivel", undefined, [perguntas[1]], now);
  db = structuredClone(db);
  assert.equal(db.sessao.unidadeId, undefined);
  assert.equal(unidadeDaSessao(db.sessao, unidades).id, "nova");
  assert.equal(db.pausa.unidadeId, "origem");
  assert.equal(unidadeDaSessao(db.sessao, [unidades[0]]), undefined);
  await clicar(db, "pular-indisponivel", undefined, [], now);
  assert.equal(db.sessao.etapa, "conclusão");
  await clicar(db, "fim", undefined, perguntas, now);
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
    casos: [caso("c")],
  };
  const db = { cards: {}, historico: [], casos: [] };
  const executar = (acao) => clicar(db, acao, unidade, unidade.perguntas, now);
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
  const [questao, resultado] = [db.historico[0], db.casos[0]];
  for (const evento of [questao, resultado]) {
    assert.equal(typeof evento.idEvento, "string");
    assert.equal(evento.sessaoId, sessaoId);
    assert.equal(evento.unidadeId, "tema");
    assert.deepEqual(evento.data, now);
    assert.equal(evento.revisaoEditorial, 3);
  }
  assert.notEqual(questao.idEvento, resultado.idEvento);
  assert.equal(questao.perguntaId, "q");
  assert.equal(resultado.casoId, "c");
  assert.equal(questao.rascunho, "Primeira tentativa.");
  assert.equal(resultado.rascunho, "Solução do caso.");
});

const hoje = new Date("2026-12-04T12:00:00Z");
const tema = {
  id: "tema",
  revisaoEditorial: 1,
  secoes: [{ id: "s1" }, { id: "s2" }],
  perguntas: [{ id: "q" }],
  casos: [caso("c")],
};

test("eventos exigem etapa e identidade corretas e rejeições preservam todo o estado", async () => {
  const db = { cards: {}, historico: [], casos: [] };
  const acao = (nome, itemId) =>
    agir(db, nome, tema, tema.perguntas, hoje, itemId);
  async function rejeitar(nome, itemId) {
    const antes = structuredClone(db);
    assert.equal(await acao(nome, itemId), false);
    assert.deepEqual(db, antes);
  }
  await acao("ler");
  await rejeitar("perguntas", "s1");
  await rejeitar("proxima-secao");
  await rejeitar("proxima-secao", "s2");
  await rejeitar("pular-indisponivel", "s1");
  await acao("proxima-secao", "s1");
  await acao("secao-anterior", "s2");
  assert.equal(db.sessao.secaoId, "s1");
  assert.deepEqual(db.sessao.secoesConcluidas, ["s1"]);
  await acao("proxima-secao", "s1");
  await acao("perguntas", "s2");
  await rejeitar("acerto", "q");
  await rejeitar("3", "q");
  await rejeitar("fim");
  await rejeitar("abrir", "outra");
  await acao("abrir", "q");
  await rejeitar("abrir", "q");
  for (const invalida of [
    "",
    "3.0",
    "03",
    "fora",
    "5",
    "acerto",
    "pular-indisponivel",
    "continuar-consulta",
  ])
    await rejeitar(invalida, "q");
  await rejeitar("3", "outra");
  await acao("3", "q");
  await rejeitar("acerto", "c");
  await acao("abrir", "c");
  await rejeitar("3", "c");
  await rejeitar("erro", "q");
  const antes = structuredClone(db.cards);
  await acao("erro", "c");
  assert.deepEqual(db.cards, antes);
  assert.deepEqual(db.casos[0].fundamentacaoEsperada, tema.casos[0].quesitos);
  assert.deepEqual(db.historico[0].motor.biblioteca, "ts-fsrs");
});

test("releitura de conhecimento existente em outro contexto é consulta, mesmo se o cartão já venceu", async () => {
  const db = { cards: {}, historico: [], casos: [] };
  for (const a of [
    "ler",
    "proxima-secao",
    "perguntas",
    "abrir",
    "3",
    "abrir",
    "acerto",
    "fim",
  ])
    await clicar(db, a, tema, tema.perguntas, hoje);
  const original = structuredClone(db.cards.q);
  const outro = { ...tema, id: "outro" };
  for (const a of ["ler", "proxima-secao", "perguntas", "abrir"])
    await clicar(db, a, outro, outro.perguntas, original.dueAt);
  assert.equal(
    await clicar(db, "3", outro, outro.perguntas, original.dueAt),
    false,
  );
  await clicar(
    db,
    "continuar-consulta",
    outro,
    outro.perguntas,
    original.dueAt,
  );
  assert.equal(db.sessao.etapa, "aplicação");
  assert.equal(db.historico.length, 1);
  assert.deepEqual(db.cards.q, original);
  assert.equal(db.sessao.aberta, false);
});

test("rodada congela os vencimentos e rejeita nota antecipada ou chamada duplicada", async () => {
  const db = { cards: {}, historico: [], casos: [] };
  for (const a of [
    "ler",
    "proxima-secao",
    "perguntas",
    "abrir",
    "1",
    "abrir",
    "acerto",
    "fim",
  ])
    await clicar(db, a, tema, tema.perguntas, hoje);
  const vence = db.cards.q.dueAt;
  assert.equal(
    vence.toISOString().slice(0, 10),
    hoje.toISOString().slice(0, 10),
  );
  const antes = new Date(+vence - 1);
  const perguntas = [...tema.perguntas, { id: "outra" }];
  await clicar(db, "revisar", tema, perguntas, antes);
  assert.equal(db.sessao, null);
  db.cards.outra = { dueAt: new Date(+vence + 1) };
  await clicar(db, "revisar", tema, perguntas, vence);
  assert.deepEqual(db.sessao.ids, ["q"]);
  await clicar(db, "abrir", tema, perguntas, vence);
  assert.equal(await clicar(db, "2", tema, perguntas, antes), false);
  const depois = new Date(+vence + 1);
  const repetir = () => agir(db, "2", tema, perguntas, depois, "q");
  const resultados = await Promise.all([repetir(), repetir()]);
  assert.equal(resultados.filter((r) => r === false).length, 1);
  assert.equal(db.sessao.etapa, "conclusão");
  assert.deepEqual(db.sessao.ids, ["q"]);
  assert.deepEqual(
    db.historico.map((h) => h.revisao),
    [false, true],
  );
  assert.equal(db.cards.q.reps, 2);
});

test("retomada na última seção exige confirmar seção inserida em revisão editorial", async () => {
  const db = { cards: {}, historico: [], casos: [] };
  await clicar(db, "ler", tema, tema.perguntas, hoje);
  await clicar(db, "proxima-secao", tema, tema.perguntas, hoje);
  const atualizada = {
    ...tema,
    revisaoEditorial: 2,
    secoes: [tema.secoes[0], { id: "nova-secao" }, tema.secoes[1]],
  };
  const carregado = structuredClone(db);
  const antes = structuredClone(carregado);
  assert.equal(
    await clicar(
      carregado,
      "perguntas",
      atualizada,
      atualizada.perguntas,
      hoje,
    ),
    false,
  );
  assert.deepEqual(carregado, antes);
  await clicar(
    carregado,
    "secao-anterior",
    atualizada,
    atualizada.perguntas,
    hoje,
  );
  assert.equal(carregado.sessao.secaoId, "nova-secao");
  await clicar(
    carregado,
    "proxima-secao",
    atualizada,
    atualizada.perguntas,
    hoje,
  );
  assert.equal(carregado.sessao.secaoId, "s2");
  await clicar(carregado, "perguntas", atualizada, atualizada.perguntas, hoje);
  assert.equal(carregado.sessao.etapa, "recuperação");
  assert.deepEqual(carregado.sessao.secoesConcluidas, [
    "s1",
    "nova-secao",
    "s2",
  ]);
});
