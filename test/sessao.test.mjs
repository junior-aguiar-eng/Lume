import test from "node:test";
import assert from "node:assert/strict";
import { Rating } from "ts-fsrs";
import { unidadesConcluidas } from "../src/dominio/conclusao.js";
import { avaliar } from "../src/dominio/revisao.js";
import { migrarLegado, validarEstado } from "../src/dados/migracao.js";
import {
  agir,
  casosPendentes,
  destinoDaLeitura,
  migrarPercurso,
  migrarPercursos,
  posicaoSalva,
  progressoLeitura,
  secaoNaTrilha,
  secaoPendenteDaTrilha,
  unidadeDaSessao,
} from "../src/dominio/sessao.js";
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

test("casos de sessão legada continuam na posição linear sem atribuir resultados antigos", async () => {
  const unidade = { ...tema, casos: ["c1", "c2", "c3", "c4"].map(caso) };
  for (const inicio of [1, 3]) {
    const anteriores = unidade.casos.slice(0, inicio).map(({ id }, i) => ({
      unidadeId: unidade.id,
      casoId: id,
      acerto: i % 2 === 0,
      data: hoje,
    }));
    const restantes = unidade.casos.slice(inicio).map(({ id }) => id);
    const db = migrarLegado({
      cards: {},
      historico: [],
      casos: anteriores,
      sessao: {
        unidadeId: unidade.id,
        etapa: "aplicação",
        casoId: restantes[0],
      },
    });
    const acao = (nome) => clicar(db, nome, unidade, unidade.perguntas, hoje);
    assert.deepEqual(
      casosPendentes(db, db.sessao, unidade).map(({ id }) => id),
      restantes,
    );
    assert.equal(await acao("ir-caso/c1"), false);
    assert.equal(await acao("ir-caso/c4"), false);
    for (const id of restantes) {
      assert.equal(db.sessao.casoId, id);
      await acao("abrir");
      await acao("erro");
    }
    assert.equal(db.sessao.etapa, "conclusão");
    assert.deepEqual(db.casos.slice(0, anteriores.length), anteriores);
    assert.deepEqual(
      db.casos.filter((c) => c.sessaoId === db.sessao.id).map((c) => c.casoId),
      restantes,
    );
  }
});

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
  await rejeitar("perguntas", "s2");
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

test("seção inserida em revisão editorial é lida antes dos casos", async () => {
  const db = { cards: {}, historico: [], casos: [] };
  await clicar(db, "ler", tema, tema.perguntas, hoje);
  assert.equal(db.sessao.percurso, "secao");
  await clicar(db, "proxima-secao", tema, tema.perguntas, hoje);
  const atualizada = {
    ...tema,
    revisaoEditorial: 2,
    secoes: [tema.secoes[0], { id: "nova-secao" }, tema.secoes[1]],
  };
  const carregado = structuredClone(db);
  const agirEm = (nome) =>
    clicar(carregado, nome, atualizada, atualizada.perguntas, hoje);
  assert.equal(destinoDaLeitura(carregado.sessao, atualizada), "perguntas");
  await agirEm("perguntas");
  assert.equal(carregado.sessao.etapa, "recuperação");
  assert.deepEqual(carregado.sessao.ids, ["q"]);
  await agirEm("abrir");
  await agirEm("3");
  // A seção nova, ainda não lida, vem antes dos casos.
  assert.equal(carregado.sessao.etapa, "leitura");
  assert.equal(carregado.sessao.secaoId, "nova-secao");
  assert.equal(destinoDaLeitura(carregado.sessao, atualizada), "aplicação");
  await agirEm("proxima-secao");
  assert.equal(carregado.sessao.etapa, "aplicação");
  assert.deepEqual(carregado.sessao.secoesConcluidas, [
    "s1",
    "s2",
    "nova-secao",
  ]);
  assert.deepEqual(carregado.sessao.secoesRespondidas, ["s2"]);
});

test("o índice abre a seção sem confirmar leitura e as seções puladas voltam antes dos casos", async () => {
  const unidade = {
    ...tema,
    secoes: ["s1", "s2", "s3", "s4", "s5"].map((id) => ({ id })),
  };
  let db = { cards: {}, historico: [], casos: [] };
  const acao = (nome) => clicar(db, nome, unidade, unidade.perguntas, hoje);
  await acao("ler");
  await acao("ir-secao/s5");
  assert.equal(db.sessao.secaoId, "s5");
  assert.equal(progressoLeitura(db.sessao, unidade).percentual, 0);
  const antes = structuredClone(db);
  for (const nome of ["ir-secao/retirada", "ir-secao/s5", "ir-caso/c"])
    assert.equal(await acao(nome), false);
  assert.equal(
    await agir(db, "ir-secao/s2", unidade, unidade.perguntas, hoje, "s1"),
    false,
  );
  assert.deepEqual(db, antes);
  // As perguntas da seção vêm logo depois da sua leitura.
  await acao("proxima-secao");
  assert.equal(db.sessao.etapa, "recuperação");
  assert.deepEqual(db.sessao.ids, ["q"]);
  await acao("abrir");
  await acao("3");
  assert.equal(db.sessao.etapa, "leitura");
  assert.equal(db.sessao.secaoId, "s1");
  db = structuredClone(db);
  await acao("ir-secao/s2");
  assert.equal(destinoDaLeitura(db.sessao, unidade), "seção");
  for (let i = 0; i < 2; i++) await acao("proxima-secao");
  assert.equal(db.sessao.secaoId, "s4");
  assert.equal(destinoDaLeitura(db.sessao, unidade), "pendente");
  await acao("proxima-secao");
  assert.equal(db.sessao.secaoId, "s1");
  assert.equal(progressoLeitura(db.sessao, unidade).percentual, 80);
  assert.equal(destinoDaLeitura(db.sessao, unidade), "aplicação");
  await acao("proxima-secao");
  assert.equal(db.sessao.etapa, "aplicação");
  assert.deepEqual(
    progressoLeitura(db.sessao, unidade).concluidas,
    new Set(unidade.secoes.map((s) => s.id)),
  );
  assert.equal(db.sessao.secoesConcluidas.length, 5);
});

test("barra de leitura considera somente os IDs confirmados que ainda estão na unidade", () => {
  const s = { secaoId: "s2", secoesConcluidas: ["retirada", "s1", "s1"] };
  assert.equal(progressoLeitura({ secaoId: "s2" }, tema).percentual, 0);
  const progresso = progressoLeitura(s, tema);
  assert.deepEqual(progresso.concluidas, new Set(["s1"]));
  assert.equal(progresso.percentual, 50);
});

test("índice de casos preserva o rascunho, oculta a solução e não permite concluir ou avaliar duas vezes por salto", async () => {
  const unidade = { ...tema, casos: [caso("c1"), caso("c2"), caso("c3")] };
  let db = { cards: {}, historico: [], casos: [] };
  const acao = (nome) => clicar(db, nome, unidade, unidade.perguntas, hoje);
  for (const nome of [
    "ler",
    "proxima-secao",
    "perguntas",
    "abrir",
    "3",
    "abrir",
  ])
    await acao(nome);
  db.sessao.rascunhos = { c1: "Tentativa do primeiro caso." };
  assert.equal(await acao("ir-caso/desconhecido"), false);
  await acao("ir-caso/c3");
  assert.equal(db.sessao.casoId, "c3");
  assert.equal(db.sessao.aberta, false);
  assert.equal(await acao("acerto"), false);
  assert.equal(
    await agir(db, "abrir", unidade, unidade.perguntas, hoje, "c1"),
    false,
  );
  await acao("abrir");
  await acao("erro");
  assert.equal(db.sessao.etapa, "aplicação");
  assert.deepEqual(
    casosPendentes(db, db.sessao, unidade).map((c) => c.id),
    ["c1", "c2"],
  );
  assert.equal(db.sessao.casoId, "c1");
  assert.equal(db.sessao.rascunhos.c1, "Tentativa do primeiro caso.");
  assert.equal(await acao("ir-caso/c3"), false);
  db = structuredClone(db);
  for (const nome of ["ir-caso/c2", "abrir", "acerto", "abrir", "acerto"])
    await acao(nome);
  assert.equal(db.sessao.etapa, "conclusão");
  assert.deepEqual(
    db.casos.map((c) => c.casoId),
    ["c3", "c2", "c1"],
  );
  assert.equal(db.casos[2].rascunho, "Tentativa do primeiro caso.");
});

async function estudarAteAplicacao(db, u, nota) {
  for (const comando of ["ler", "proxima-secao", "perguntas", "abrir", nota])
    await clicar(db, comando, u, u.perguntas, hoje);
}

async function responderCaso(db, u, resultado) {
  for (const comando of ["abrir", resultado])
    await clicar(db, comando, u, u.perguntas, hoje);
}

test("cobertura persiste ao concluir, independe do acerto e deduplica releituras e revisões", async () => {
  const u = { ...tema, revisaoEditorial: 2 };
  const db = migrarLegado(undefined);
  const cobertas = () => [...unidadesConcluidas(db, [u])];
  await estudarAteAplicacao(db, u, "3");
  assert.deepEqual(cobertas(), []);
  await responderCaso(db, u, "erro");
  assert.deepEqual(cobertas(), [u.id]);
  assert.deepEqual(db.conclusoes, [
    {
      sessaoId: db.sessao.id,
      unidadeId: u.id,
      revisaoEditorial: 2,
      data: hoje,
    },
  ]);
  await clicar(db, "fim", u, u.perguntas, hoje);
  assert.equal(db.conclusoes.length, 1);
  assert.deepEqual([...unidadesConcluidas(structuredClone(db), [u])], [u.id]);
  assert.deepEqual(
    [...unidadesConcluidas(db, [{ ...u, revisaoEditorial: 3 }])],
    [],
  );
  assert.deepEqual([...unidadesConcluidas(db, [])], []);
  await estudarAteAplicacao(db, u, "continuar-consulta");
  await responderCaso(db, u, "acerto");
  await clicar(db, "fim", u, u.perguntas, hoje);
  assert.equal(db.historico.length, 1);
  assert.equal(db.conclusoes.length, 2);
  assert.deepEqual(cobertas(), [u.id]);
  const vencimento = db.cards.q.dueAt;
  for (const comando of ["revisar", "abrir", "3", "fim"])
    await clicar(db, comando, u, u.perguntas, vencimento);
  assert.equal(db.conclusoes.length, 2);
});

test("resumo aberto na F07 é preservado no fechamento e o histórico antigo comprova apenas um ciclo completo e compatível", async () => {
  const u = { ...tema, revisaoEditorial: 2, casos: [caso("c1"), caso("c2")] };
  const db = migrarLegado(undefined);
  await estudarAteAplicacao(db, u, "1");
  await responderCaso(db, u, "erro");
  await responderCaso(db, u, "erro");
  delete db.conclusoes;
  assert.deepEqual([...unidadesConcluidas(db, [u])], [u.id]);
  const fechada = structuredClone(db);
  fechada.sessao = null;
  const reconhece = (origem) => unidadesConcluidas(origem, [u]).has(u.id);
  assert.equal(reconhece(fechada), true);
  assert.equal(reconhece({ ...fechada, casos: [fechada.casos[0]] }), false);
  assert.equal(reconhece({ ...fechada, historico: [] }), false);
  assert.equal(
    reconhece({
      ...fechada,
      historico: [{ ...fechada.historico[0], sessaoId: "outra" }],
    }),
    false,
  );
  assert.equal(
    reconhece({
      ...fechada,
      casos: [fechada.casos[0], { ...fechada.casos[1], revisaoEditorial: 1 }],
    }),
    false,
  );
  assert.equal(
    reconhece({ ...db, sessao: { ...db.sessao, etapa: "aplicação" } }),
    false,
  );
  assert.equal(
    reconhece({
      ...db,
      sessao: null,
      pausa: { ...db.sessao, etapa: "aplicação" },
    }),
    false,
  );
  await clicar(db, "fim", u, u.perguntas, new Date(+hoje + 3600000));
  assert.deepEqual(db.conclusoes, [
    {
      sessaoId: fechada.casos[0].sessaoId,
      unidadeId: u.id,
      revisaoEditorial: 2,
      data: hoje,
    },
  ]);
});

test("edição trocada entre a leitura e as avaliações preserva o histórico sem atribuir cobertura", async () => {
  const u = { ...tema, revisaoEditorial: 2 };
  const db = migrarLegado(undefined);
  await clicar(db, "ler", tema, tema.perguntas, hoje);
  for (const acao of [
    "proxima-secao",
    "perguntas",
    "abrir",
    "3",
    "abrir",
    "erro",
    "fim",
  ])
    await clicar(db, acao, u, u.perguntas, hoje);
  assert.equal(db.conclusoes[0].revisaoEditorial, null);
  assert.equal(db.casos[0].revisaoEditorial, 2);
  assert.deepEqual([...unidadesConcluidas(db, [u])], []);
});

test("sessões abertas no percurso antigo passam ao percurso por seção sem perder avaliações", async () => {
  const secoes = ["s1", "s2", "s3"].map((id) => ({ id }));
  const perguntas = secoes.flatMap(({ id }) =>
    [1, 2].map((n) => ({ id: id + ".q" + n, secaoId: id })),
  );
  const unidade = {
    id: "tema",
    revisaoEditorial: 1,
    secoes,
    perguntas,
    casos: [caso("c")],
  };
  // Rodada antiga: as três seções lidas e três perguntas avaliadas.
  let db = migrarLegado(undefined);
  const antigo = (nome) =>
    clicar(db, nome, unidade, perguntas, hoje).then((r) => {
      assert.notEqual(r, false, nome);
    });
  await antigo("ler");
  delete db.sessao.percurso;
  for (let i = 0; i < 2; i++) await antigo("proxima-secao");
  await antigo("perguntas");
  assert.equal(db.sessao.ids.length, 6);
  for (let i = 0; i < 3; i++) {
    await antigo("abrir");
    await antigo("2");
  }
  assert.equal(db.sessao.perguntaId, "s2.q2");
  const sessaoId = db.sessao.id;
  const cartoes = structuredClone(db.cards);
  const historico = structuredClone(db.historico);
  assert.equal(migrarPercursos(db, [unidade]), true);
  assert.equal(migrarPercursos(db, [unidade]), false);
  validarEstado(db);
  assert.deepEqual(db.cards, cartoes);
  assert.deepEqual(db.historico, historico);
  assert.equal(db.sessao.id, sessaoId);
  assert.equal(db.sessao.percurso, "secao");
  assert.equal(db.sessao.secaoId, "s2");
  assert.deepEqual(db.sessao.ids, ["s2.q1", "s2.q2"]);
  assert.equal(db.sessao.i, 1);
  assert.equal(db.sessao.perguntaId, "s2.q2");
  assert.deepEqual(db.sessao.secoesRespondidas, ["s1"]);
  const acao = (nome) => clicar(db, nome, unidade, perguntas, hoje);
  await acao("abrir");
  await acao("3");
  // A seção 3 já foi lida no percurso antigo: segue às suas perguntas.
  assert.equal(db.sessao.etapa, "recuperação");
  assert.deepEqual(db.sessao.ids, ["s3.q1", "s3.q2"]);
  for (let i = 0; i < 2; i++) {
    await acao("abrir");
    await acao("3");
  }
  assert.equal(db.sessao.etapa, "aplicação");
  await acao("abrir");
  await acao("acerto");
  assert.equal(db.sessao.etapa, "conclusão");
  assert.equal(db.historico.length, 6);
  assert.deepEqual(unidadesConcluidas(db, [unidade]), new Set(["tema"]));

  // Leitura antiga só ganha o percurso; outras etapas não mudam.
  const leitura = {
    id: "l",
    unidadeId: "tema",
    etapa: "leitura",
    secaoId: "s2",
    secoesConcluidas: ["s1"],
  };
  assert.equal(migrarPercurso(leitura, unidade), true);
  assert.deepEqual(leitura, {
    id: "l",
    unidadeId: "tema",
    etapa: "leitura",
    secaoId: "s2",
    secoesConcluidas: ["s1"],
    percurso: "secao",
  });
  // A seção 1 foi lida antes, sem perguntas: depois da seção 2, volta a ela.
  db = { cards: {}, historico: [], casos: [], sessao: leitura };
  await acao("proxima-secao");
  assert.deepEqual(db.sessao.ids, ["s2.q1", "s2.q2"]);
  for (const s of [
    { id: "a", unidadeId: "tema", etapa: "aplicação", casoId: "c" },
    { id: "r", etapa: "recuperação", revisao: true, ids: ["x"], i: 0 },
    {
      id: "x",
      unidadeId: "tema",
      etapa: "recuperação",
      ids: ["retirada"],
      i: 0,
      perguntaId: "retirada",
    },
  ]) {
    const copia = structuredClone(s);
    assert.equal(migrarPercurso(s, unidade), false);
    assert.deepEqual(s, copia);
  }
  for (const invalida of [
    { percurso: "linear" },
    { percurso: "secao", revisao: true },
    { secoesRespondidas: "s1" },
  ])
    assert.throws(
      () =>
        validarEstado({
          ...migrarLegado(undefined),
          sessao: { ...leitura, ...invalida },
        }),
      /sessao/,
    );
});

test("trilha guiada libera apenas atual, concluídas e a próxima seção pendente (D19, A41)", async () => {
  const unidade = {
    id: "u.trilha",
    revisaoEditorial: "1",
    secoes: [{ id: "s1" }, { id: "s2" }, { id: "s3" }],
    perguntas: [
      { id: "q1", secaoId: "s1" },
      { id: "q2", secaoId: "s2" },
    ],
    casos: [caso("c1")],
  };
  const db = { cards: {}, historico: [], casos: [] };
  const acao = (nome) =>
    clicar(db, nome, unidade, unidade.perguntas, new Date("2026-04-10T10:00Z"));
  await acao("ler");
  assert.equal(secaoNaTrilha(db.sessao, unidade, "s1"), true);
  assert.equal(secaoNaTrilha(db.sessao, unidade, "s2"), false);
  assert.equal(secaoNaTrilha(db.sessao, unidade, "s3"), false);
  assert.equal(secaoPendenteDaTrilha(db.sessao, unidade)?.id, "s1");

  // Ler s1 sem concluir suas perguntas mantém s2 bloqueada.
  await acao("proxima-secao");
  await acao("rever-secao");
  assert.equal(db.sessao.etapa, "leitura");
  assert.equal(secaoNaTrilha(db.sessao, unidade, "s2"), false);

  // Concluir leitura e perguntas de s1 libera s2 e mantém s3 bloqueada.
  await acao("proxima-secao");
  await acao("abrir");
  await acao("3");
  assert.equal(db.sessao.secaoId, "s2");
  assert.equal(secaoNaTrilha(db.sessao, unidade, "s1"), true);
  assert.equal(secaoNaTrilha(db.sessao, unidade, "s2"), true);
  assert.equal(secaoNaTrilha(db.sessao, unidade, "s3"), false);
  assert.equal(secaoPendenteDaTrilha(db.sessao, unidade)?.id, "s2");

  // Se o estudante pulou no modo livre para s3 e voltou à trilha guiada,
  // a atual (s3), a concluída (s1) e a próxima pendente (s2) ficam abertas.
  await acao("ir-secao/s3");
  assert.equal(secaoNaTrilha(db.sessao, unidade, "s1"), true);
  assert.equal(secaoNaTrilha(db.sessao, unidade, "s2"), true);
  assert.equal(secaoNaTrilha(db.sessao, unidade, "s3"), true);
  assert.equal(secaoNaTrilha(db.sessao, unidade, "inexistente"), false);

  // Seção sem perguntas (s3) concluída + s2 concluída libera tudo.
  await acao("proxima-secao");
  assert.equal(db.sessao.secaoId, "s2");
  await acao("proxima-secao");
  await acao("abrir");
  await acao("3");
  assert.equal(db.sessao.etapa, "aplicação");
  assert.equal(secaoPendenteDaTrilha(db.sessao, unidade), undefined);
});

test("continuidade na Lei/Hoje, reset explícito em rever-secao e trava na aplicação (D21, A41)", async () => {
  const agora = new Date("2026-04-10T10:00Z");
  const unidade = {
    id: "u.cont",
    revisaoEditorial: "1",
    secoes: [{ id: "s1" }, { id: "s2" }],
    perguntas: [
      { id: "q1", secaoId: "s1" },
      { id: "q2", secaoId: "s1" },
    ],
    casos: [caso("c1")],
  };
  const db = migrarLegado(undefined);
  const acao = (nome) => clicar(db, nome, unidade, unidade.perguntas, agora);

  await acao("ler");
  // rever-secao não age na leitura de seção ainda não respondida.
  assert.equal(await acao("rever-secao"), false);

  await acao("proxima-secao");
  await acao("abrir");
  await acao("3");
  assert.equal(db.sessao.perguntaId, "q2");
  db.sessao.rascunhos = { q2: "meu rascunho da q2", c1: "rascunho do caso" };
  await acao("abrir");
  assert.equal(db.sessao.aberta, true);

  // Consultar Lei / Hoje e retomar com "ler" preserva etapa, pergunta, revelação e rascunho.
  assert.equal(await agir(db, "Lei", unidade, unidade.perguntas, agora), "Lei");
  assert.equal(
    await agir(db, "Hoje", unidade, unidade.perguntas, agora),
    "Hoje",
  );
  assert.equal(
    await agir(db, "ler", unidade, unidade.perguntas, agora),
    undefined,
  );
  assert.equal(db.sessao.etapa, "recuperação");
  assert.equal(db.sessao.perguntaId, "q2");
  assert.equal(db.sessao.aberta, true);
  assert.equal(db.sessao.rascunhos.q2, "meu rascunho da q2");

  // Reset explícito em rever-secao volta à leitura da seção, limpa rascunhos dela
  // e preserva cartões, histórico e rascunhos de outros itens.
  const historicoAntes = db.historico.length;
  const cartaoAntes = structuredClone(db.cards.q1);
  assert.equal(await acao("rever-secao"), undefined);
  assert.equal(db.sessao.etapa, "leitura");
  assert.equal(db.sessao.secaoId, "s1");
  assert.equal(db.sessao.aberta, false);
  assert.equal(db.sessao.perguntaId, undefined);
  assert.equal(db.sessao.rascunhos.q2, undefined);
  assert.equal(db.sessao.rascunhos.c1, "rascunho do caso");
  assert.equal(db.historico.length, historicoAntes);
  assert.deepEqual(db.cards.q1, cartaoAntes);
  validarEstado(db);

  // Ao reiniciar perguntas da seção, q1 entra como consulta e q2 é avaliada.
  await acao("proxima-secao");
  assert.equal(db.sessao.perguntaId, "q1");
  assert.equal(db.sessao.aberta, false);
  await acao("abrir");
  assert.equal(await acao("3"), false);
  await acao("continuar-consulta");
  assert.equal(db.sessao.perguntaId, "q2");
  await acao("abrir");
  await acao("3");
  assert.equal(db.sessao.secaoId, "s2");

  // Revisitando s1 já respondida, rever-secao reabre as perguntas do início.
  await acao("ir-secao/s1");
  assert.equal(await acao("rever-secao"), undefined);
  assert.equal(db.sessao.etapa, "recuperação");
  assert.equal(db.sessao.perguntaId, "q1");
  for (let i = 0; i < 2; i++) {
    await acao("abrir");
    await acao("continuar-consulta");
  }
  // Conclui s2 e chega à aplicação com trava obrigatória antes de autoavaliar.
  assert.equal(db.sessao.secaoId, "s2");
  await acao("proxima-secao");
  assert.equal(db.sessao.etapa, "aplicação");
  assert.equal(db.sessao.aberta, false);
  assert.equal(await acao("acerto"), false);
  assert.equal(await acao("erro"), false);
  assert.equal(db.casos.length, 0);

  // Após conferir solução/fundamento, a revelação persiste e a autoavaliação libera conclusão.
  await acao("abrir");
  assert.equal(db.sessao.aberta, true);
  await agir(db, "Lei", unidade, unidade.perguntas, agora);
  assert.equal(db.sessao.aberta, true);
  assert.equal(db.sessao.rascunhos.c1, "rascunho do caso");
  await acao("acerto");
  assert.equal(db.sessao.etapa, "conclusão");
  assert.equal(db.casos.length, 1);
  assert.equal(db.casos[0].acerto, true);
  validarEstado(db);
});

test("fila clicável em Revisar inicia no item escolhido e puxa pendente sem perder a rodada (D21, A44)", async () => {
  const agora = new Date("2026-04-10T10:00Z");
  const antes = new Date("2026-04-08T10:00Z");
  const unidade = {
    id: "u.rev",
    revisaoEditorial: "1",
    secoes: [{ id: "s1" }],
    perguntas: [
      { id: "p1", secaoId: "s1" },
      { id: "p2", secaoId: "s1" },
      { id: "p3", secaoId: "s1" },
    ],
    casos: [caso("c1")],
  };
  const db = migrarLegado(undefined);
  // Semeia 3 perguntas vencidas.
  await agir(db, "ler", unidade, unidade.perguntas, antes);
  await clicar(db, "proxima-secao", unidade, unidade.perguntas, antes);
  for (let i = 0; i < 3; i++) {
    await clicar(db, "abrir", unidade, unidade.perguntas, antes);
    await clicar(db, "1", unidade, unidade.perguntas, antes);
  }
  db.sessao = null;

  // Iniciar revisão clicando diretamente em p3 coloca p3 no início sem descartar p1 e p2.
  await agir(db, "iniciar-revisao/p3", unidade, unidade.perguntas, agora);
  assert.equal(db.sessao.revisao, true);
  assert.equal(db.sessao.perguntaId, "p3");
  assert.deepEqual(db.sessao.ids, ["p3", "p1", "p2"]);
  validarEstado(db);

  // Avalia p3 (posição 0 -> avança para posição 1: p1) e puxa p2 para o centro.
  await clicar(db, "abrir", unidade, unidade.perguntas, agora);
  await clicar(db, "3", unidade, unidade.perguntas, agora);
  assert.equal(db.sessao.i, 1);
  assert.equal(db.sessao.perguntaId, "p1");
  await clicar(db, "abrir", unidade, unidade.perguntas, agora);
  assert.equal(db.sessao.aberta, true);

  await clicar(db, "ir-revisao/p2", unidade, unidade.perguntas, agora);
  assert.equal(db.sessao.i, 1);
  assert.equal(db.sessao.perguntaId, "p2");
  assert.equal(db.sessao.aberta, false);
  assert.deepEqual(db.sessao.ids, ["p3", "p2", "p1"]);
  // Não permite puxar item já feito (p3) ou inexistente.
  assert.equal(
    await clicar(db, "ir-revisao/p3", unidade, unidade.perguntas, agora),
    false,
  );
  assert.equal(
    await clicar(
      db,
      "ir-revisao/nao-existe",
      unidade,
      unidade.perguntas,
      agora,
    ),
    false,
  );
  validarEstado(db);
});

test("E01: rodada de revisão não trava se pergunta ficar sem cartão ou com vencimento futuro", async () => {
  const agora = new Date("2026-12-10T12:00:00Z");
  const futuro = new Date("2026-12-12T12:00:00Z");
  const unidade = {
    id: "u.deadlock",
    revisaoEditorial: "1",
    secoes: [{ id: "s1" }],
    perguntas: [{ id: "p1", secaoId: "s1" }],
    casos: [],
  };
  const db = migrarLegado(undefined);
  db.cards.p1 = (await avaliar(undefined, Rating.Good, agora)).card;
  db.cards.p1.dueAt = futuro;
  db.sessao = {
    id: "rev.1",
    revisao: true,
    etapa: "recuperação",
    ids: ["p1"],
    i: 0,
    perguntaId: "p1",
    aberta: true,
  };
  // Avaliar antes do vencimento continua bloqueado.
  assert.equal(await clicar(db, "3", unidade, unidade.perguntas, agora), false);
  assert.equal(db.sessao.etapa, "recuperação");
  // Mas pular-indisponivel destrava a rodada e conclui.
  assert.notEqual(
    await clicar(db, "pular-indisponivel", unidade, unidade.perguntas, agora),
    false,
  );
  assert.equal(db.sessao.etapa, "conclusão");
});
