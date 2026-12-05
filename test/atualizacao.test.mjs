import assert from "node:assert/strict";
import test from "node:test";
import { globSync, readFileSync } from "node:fs";
import { criarCatalogo, recortarAcervo } from "../src/dados/catalogo.js";
import { validarAcervo } from "../src/dados/contrato.js";
import { migrarLegado, validarEstado } from "../src/dados/migracao.js";
import { tela } from "../src/interface/telas.js";
import { agir, fila, unidadeDaSessao } from "../src/dominio/sessao.js";
import {
  arquivoDispositivo,
  arquivoUnidade,
  dispositivo,
  unidade,
} from "./fixtures/catalogo.mjs";

const inicio = new Date("2027-01-04T12:00:00Z");

function publicar(unidades, fontes) {
  validarAcervo(unidades.map(arquivoUnidade), fontes.map(arquivoDispositivo));
  return criarCatalogo(
    recortarAcervo(unidades, fontes, { data: "2027-01-04" }),
  );
}

// Os comandos carregam o ID do item que estava na tela, inclusive se sair do acervo.
function comando(db, catalogo, nome, agora = inicio, tema) {
  const s = db.sessao;
  const item =
    s?.etapa === "leitura"
      ? s.secaoId
      : s?.etapa === "recuperação"
        ? s.perguntaId
        : s?.casoId;
  return agir(
    db,
    nome,
    tema ?? unidadeDaSessao(s, catalogo.unidades),
    catalogo.perguntas,
    agora,
    item,
  );
}

test("a correção editorial mantém o cartão; a mudança material retira o antigo da fila sem apagar seu histórico", async () => {
  const fonte = dispositivo(),
    original = unidade("tema.versoes", "Tema para atualização", fonte);
  original.perguntas[0].texto = "Perugnta de teste?";
  const inicial = publicar([original], [fonte]),
    db = migrarLegado(undefined);
  const anterior = original.perguntas[0].id;
  await comando(db, inicial, "ler", inicio, inicial.unidades[0]);
  for (const a of ["perguntas", "abrir", "3", "abrir", "acerto", "fim"])
    await comando(db, inicial, a);
  const cartao = structuredClone(db.cards[anterior]);
  const vencimento = cartao.dueAt;
  const corrigida = structuredClone(original);
  corrigida.revisaoEditorial++;
  corrigida.perguntas[0].texto = "Pergunta de teste?";
  const correcao = publicar([corrigida], [fonte]);
  assert.deepEqual(fila(db, correcao.perguntas, new Date(+vencimento - 1)), []);
  assert.deepEqual(fila(db, correcao.perguntas, vencimento), [anterior]);
  await comando(db, correcao, "ler", inicio, correcao.unidades[0]);
  for (const a of [
    "perguntas",
    "abrir",
    "continuar-consulta",
    "abrir",
    "acerto",
    "fim",
  ])
    await comando(db, correcao, a);
  assert.deepEqual(db.cards[anterior], cartao);
  assert.equal(db.historico.length, 1);
  await comando(db, correcao, "revisar", vencimento);
  await comando(db, correcao, "abrir", vencimento);
  assert.equal(db.sessao.perguntaId, anterior);
  assert.equal(db.sessao.aberta, true);

  const novaFonte = {
    ...fonte,
    id: "cc.1813.v2",
    versaoNormativa: "v2",
    texto: "Texto sintético substituto.",
  };
  const alterada = unidade(original.id, original.titulo, novaFonte);
  alterada.revisaoEditorial = 3;
  const nova = alterada.perguntas[0];
  Object.assign(nova, {
    id: anterior + ".v2",
    substituiPerguntaId: anterior,
    texto: "Qual é a nova regra sintética?",
    resposta: "Outra resposta essencial.",
  });
  const material = publicar([alterada], [novaFonte]);
  assert.equal(material.perguntas[0].substituiPerguntaId, anterior);
  assert.deepEqual(fila(db, material.perguntas, vencimento), []);
  const aviso = tela(db, "sessão", {
    catalogo: material,
    unidade: unidadeDaSessao(db.sessao, material.unidades),
    perguntas: material.perguntas,
    now: vencimento,
  });
  assert.match(aviso, /Esta pergunta foi substituída/);
  assert.ok(aviso.includes(alterada.titulo));
  assert.ok(!aviso.includes(nova.texto));
  assert.ok(!aviso.includes(nova.resposta));
  const eventos = structuredClone(db.historico);
  assert.equal(await comando(db, material, "3", vencimento), false);
  await comando(db, material, "pular-indisponivel", vencimento);
  assert.equal(db.sessao.etapa, "conclusão");
  assert.deepEqual(db.historico, eventos);
  await comando(db, material, "fim", vencimento);
  await comando(db, material, "ler", vencimento, material.unidades[0]);
  await comando(db, material, "perguntas", vencimento);
  assert.equal(db.sessao.perguntaId, nova.id);
  assert.equal(db.cards[nova.id], undefined);
  await comando(db, material, "abrir", vencimento);
  await comando(db, material, "2", vencimento);
  assert.deepEqual(db.cards[anterior], cartao);
  assert.notEqual(db.cards[nova.id].cardId, cartao.cardId);
  assert.deepEqual(db.historico.slice(0, 1), eventos);
  assert.deepEqual(
    db.historico.map((h) => [h.perguntaId, h.revisaoEditorial, h.revisao]),
    [
      [anterior, 1, false],
      [nova.id, 3, false],
    ],
  );
  assert.deepEqual(fila(db, material.perguntas, db.cards[nova.id].dueAt), [
    nova.id,
  ]);
  validarEstado(db, { conferirFsrs: true });
});

test("uma sessão aberta preserva seu percurso ao retirar uma pergunta; o item na posição antiga nunca recebe a nota", async () => {
  const fonte = dispositivo(),
    inicial = unidade("tema.retirada", "Tema para retirada", fonte);
  const antiga = inicial.perguntas[0].id,
    seguinte = antiga + ".seguinte";
  inicial.perguntas.push({ ...inicial.perguntas[0], id: seguinte });
  const antes = publicar([inicial], [fonte]),
    db = migrarLegado(undefined);
  await comando(db, antes, "ler", inicio, antes.unidades[0]);
  await comando(db, antes, "perguntas");
  await comando(db, antes, "abrir");
  const edicao = structuredClone(inicial);
  edicao.revisaoEditorial++;
  edicao.perguntas.shift();
  const depois = publicar([edicao], [fonte]);
  assert.equal(await comando(db, depois, "3"), false);
  assert.deepEqual(db.sessao.ids, [antiga, seguinte]);
  assert.equal(db.sessao.perguntaId, antiga);
  assert.deepEqual(db.cards, {});
  await comando(db, depois, "pular-indisponivel");
  assert.equal(db.sessao.perguntaId, seguinte);
  assert.equal(db.sessao.aberta, false);
  for (const a of ["abrir", "3", "abrir", "acerto", "fim"])
    await comando(db, depois, a);
  assert.deepEqual(
    db.historico.map((h) => h.perguntaId),
    [seguinte],
  );
  assert.equal(db.cards[antiga], undefined);
  assert.equal(db.conclusoes[0].revisaoEditorial, null);
  validarEstado(db, { conferirFsrs: true });
});

test("as duas unidades de Sucessões mantêm seções, avaliações e casos próprios numa revisão com vencimentos coincidentes", async () => {
  const ler = (caminho) => JSON.parse(readFileSync(caminho, "utf8"));
  const ids = [
    "civil.sucessoes.aceitacao-renuncia",
    "civil.sucessoes.indignidade",
  ];
  const arquivos = globSync("acervo/civil/sucessoes/*.json").map(ler);
  const fontes = globSync("acervo/dispositivos/*.json").map(ler);
  const unidades = ids.map((id) => {
    const encontrada = arquivos.find((u) => u.id === id);
    assert.ok(encontrada, "Unidade da F09 ausente: " + id);
    // O ensaio usa as duas redações reais como amostras exclusivamente em memória.
    return { ...encontrada, situacao: "amostra", conferencia: null };
  });
  validarAcervo(unidades.map(arquivoUnidade), fontes.map(arquivoDispositivo));
  const c = criarCatalogo(
    recortarAcervo(unidades, fontes, {
      demonstracao: true,
      data: "2027-01-04",
    }),
  );
  const [a, b] = ids.map((id) => c.unidades.find((u) => u.id === id));
  assert.notEqual(a.secoes.length, b.secoes.length);
  assert.notEqual(a.perguntas.length, b.perguntas.length);
  assert.notEqual(a.casos.length, b.casos.length);
  const db = migrarLegado(undefined);
  const iniciar = (u) => comando(db, c, "ler", inicio, u);
  await iniciar(a);
  await comando(db, c, "proxima-secao");
  const leituraA = structuredClone(db.sessao);
  await iniciar(b);
  await comando(db, c, "proxima-secao");
  const leituraB = structuredClone(db.sessao);
  await iniciar(a);
  assert.deepEqual(db.sessao, leituraA);
  for (const u of [a, b]) {
    await iniciar(u);
    if (u === b) assert.deepEqual(db.sessao, leituraB);
    const sessaoId = db.sessao.id;
    // Leitura e perguntas alternam por seção; os casos vêm ao final.
    const perguntadas = [];
    while (db.sessao.etapa !== "aplicação") {
      if (db.sessao.etapa === "leitura") {
        await comando(db, c, "proxima-secao");
        continue;
      }
      const p = u.perguntas.find((q) => q.id === db.sessao.perguntaId);
      assert.equal(p.secaoId, db.sessao.secaoId);
      assert.ok(db.sessao.secoesConcluidas.includes(p.secaoId));
      perguntadas.push(p.id);
      await comando(db, c, "abrir");
      await comando(
        db,
        c,
        Object.hasOwn(db.cards, p.id) ? "continuar-consulta" : "1",
      );
    }
    assert.deepEqual(
      perguntadas.toSorted(),
      u.perguntas.map((p) => p.id).toSorted(),
    );
    for (const caso of u.casos) {
      assert.equal(db.sessao.casoId, caso.id);
      await comando(db, c, "abrir");
      await comando(db, c, u === a ? "acerto" : "erro");
    }
    assert.equal(db.sessao.etapa, "conclusão");
    const casos = db.casos.filter((e) => e.sessaoId === sessaoId);
    assert.deepEqual(
      casos.map((e) => [e.casoId, e.unidadeId, e.acerto]),
      u.casos.map((x) => [x.id, u.id, u === a]),
    );
    const primeiras = db.historico.filter((e) => e.sessaoId === sessaoId);
    assert.ok(primeiras.length > 0);
    assert.ok(
      primeiras.every(
        (e) =>
          e.unidadeId === u.id &&
          u.perguntas.some((p) => p.id === e.perguntaId),
      ),
    );
    await comando(db, c, "fim");
  }
  const idsAtivos = c.perguntas.map((p) => p.id);
  assert.equal(db.historico.length, idsAtivos.length);
  const cartoes = structuredClone(db.cards),
    casos = structuredClone(db.casos);
  const vence = cartoes[idsAtivos[0]].dueAt;
  assert.ok(Object.values(cartoes).every((card) => +card.dueAt === +vence));
  assert.deepEqual(fila(db, c.perguntas, new Date(+vence - 1)), []);
  await comando(db, c, "revisar", vence);
  assert.deepEqual([...db.sessao.ids].sort(), [...idsAtivos].sort());
  const encontro = db.sessao.id;
  for (const id of db.sessao.ids) {
    const tema = unidadeDaSessao(db.sessao, c.unidades);
    const origem = unidades.find((u) => u.perguntas.some((p) => p.id === id));
    assert.equal(tema.id, origem.id);
    const nota = tema.id === a.id ? 4 : 2;
    await comando(db, c, "abrir", vence);
    await comando(db, c, String(nota), vence);
    const e = db.historico.at(-1);
    assert.equal(e.perguntaId, id);
    assert.equal(e.unidadeId, tema.id);
    assert.equal(e.registro.rating, nota);
    assert.equal(e.revisao, true);
    assert.equal(e.sessaoId, encontro);
    assert.equal(db.cards[id].cardId, cartoes[id].cardId);
  }
  assert.equal(db.sessao.etapa, "conclusão");
  assert.deepEqual(
    new Set(db.historico.filter((e) => e.revisao).map((e) => e.unidadeId)),
    new Set(ids),
  );
  assert.deepEqual(db.casos, casos);
  validarEstado(db, { conferirFsrs: true });
});
