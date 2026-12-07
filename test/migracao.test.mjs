import assert from "node:assert/strict";
import test from "node:test";
import { avaliar } from "../src/dominio/revisao.js";
import {
  avaliarArtigo,
  estadoDoArtigo,
} from "../src/dominio/revisao-artigos.js";
import { migrarLegado, validarEstado } from "../src/dados/migracao.js";

const amostra = "civil.sucessoes.credores";
const pergunta = "renuncia.autorizacao";
const tempo = new Date("2026-11-25T13:20:15.123Z");
const vazio = () => ({ cards: {}, historico: [], casos: [] });

test("migra sem mutação um cartão já revisado, a rodada aberta, a pausa e o caso único", async () => {
  const primeira = await avaliar(null, 3, tempo);
  const segunda = await avaliar(primeira.card, 3, primeira.card.dueAt);
  const origem = JSON.parse(
    JSON.stringify({
      cards: { [pergunta]: segunda.card },
      historico: [primeira, segunda].map(({ revlog }, i) => ({
        id: pergunta,
        revisao: i > 0,
        registro: revlog,
      })),
      casos: [{ acerto: false, data: tempo }],
      sessao: {
        etapa: "recuperação",
        revisao: true,
        ids: [pergunta],
        i: 0,
        aberta: true,
      },
      pausa: { etapa: "aplicação", aberta: false },
      notaPessoal: tempo.toISOString(),
    }),
  );
  const copia = structuredClone(origem);
  const novo = migrarLegado(origem);
  assert.deepEqual(origem, copia);
  assert.deepEqual(novo.cards[pergunta], segunda.card);
  assert.deepEqual(
    novo.historico.map((h) => h.registro),
    [primeira.revlog, segunda.revlog],
  );
  assert.equal(novo.historico[0].registro.lastReviewAt, null);
  assert.deepEqual(novo.casos, [
    {
      unidadeId: amostra,
      casoId: amostra + ".daniel",
      acerto: false,
      data: tempo,
    },
  ]);
  assert.equal(novo.sessao.unidadeId, amostra);
  assert.equal(novo.sessao.aberta, true);
  assert.equal(novo.sessao.perguntaId, pergunta);
  assert.ok(novo.sessao.id);
  assert.equal(novo.pausa.casoId, amostra + ".daniel");
  assert.notEqual(novo.pausa.id, novo.sessao.id);
  assert.equal(novo.notaPessoal, tempo.toISOString());
  assert.deepEqual(migrarLegado(copia), novo);
  assert.deepEqual(migrarLegado(novo), novo);
  const terceira = await avaliar(novo.cards[pergunta], 2, segunda.card.dueAt);
  assert.equal(terceira.card.cardId, segunda.card.cardId);
  assert.equal(terceira.card.reps, 3);
});

test("guarda identidades indisponíveis, casos ambíguos e posição da rodada multiunidade", () => {
  const guardada = {
    id: "sessao-antiga",
    unidadeId: "tema-retirado",
    etapa: "leitura",
    secaoId: "secao-antiga",
  };
  const ids = ["tema.antiga", "tema.retirada"];
  const db = migrarLegado({
    ...vazio(),
    sessao: {
      versaoFormato: 2,
      revisao: true,
      etapa: "recuperação",
      ids,
      i: 1,
      aberta: false,
    },
    sessoesGuardadas: [guardada],
    casos: [{ unidadeId: "tema-retirado", acerto: true, data: tempo }],
  });
  assert.equal(db.sessao.unidadeId, undefined);
  assert.equal(db.sessao.perguntaId, "tema.retirada");
  assert.deepEqual(db.sessao.ids, ids);
  assert.equal(db.sessao.i, 1);
  assert.deepEqual(db.sessoesGuardadas, [guardada]);
  assert.equal(db.casos[0].casoId, undefined);
  assert.equal(db.casos[0].legadoAmbiguo, true);
});

test("inicializa apenas a ausência da chave e bloqueia dados corrompidos", () => {
  const db = migrarLegado(undefined);
  assert.deepEqual(db, {
    ...vazio(),
    sessao: null,
    pausa: null,
    sessoesGuardadas: [],
  });
  for (const origem of [null, {}, [], { ...vazio(), casos: 42 }])
    assert.throws(() => migrarLegado(origem));
  for (const valor of [
    "2026-02-30T02:00:00Z",
    "2026-11-25",
    0,
    null,
    new Date(NaN),
  ]) {
    assert.throws(
      () => migrarLegado({ ...vazio(), cards: { q: { dueAt: valor } } }),
      /dueAt/,
    );
  }
  assert.throws(
    () =>
      migrarLegado({
        ...vazio(),
        sessao: { etapa: "recuperação", ids: ["a"], i: 8 },
      }),
    /posi|\.i/,
  );
  assert.throws(
    () => validarEstado({ ...db, casos: [{ acerto: "talvez", data: tempo }] }),
    /acerto/,
  );
});

test("restaura somente instantes conhecidos sem interpretar rascunhos e campos extras", () => {
  const db = migrarLegado({
    ...vazio(),
    casos: [
      {
        casoId: "c",
        unidadeId: "u",
        acerto: true,
        data: "2026-11-25T10:20:15.123-03:00",
      },
    ],
    pausa: {
      etapa: "leitura",
      unidadeId: "u",
      secaoId: "s",
      iniciadaEm: tempo.toISOString(),
      rascunhos: { q: tempo.toISOString() },
    },
  });
  assert.deepEqual(db.casos[0].data, tempo);
  assert.deepEqual(db.pausa.iniciadaEm, tempo);
  assert.equal(db.pausa.rascunhos.q, tempo.toISOString());
  assert.throws(
    () =>
      validarEstado({
        ...db,
        pausa: { ...db.pausa, iniciadaEm: tempo.toISOString() },
      }),
    /iniciadaEm/,
  );
});

test("bloqueia cartões e logs que o adaptador FSRS não consegue reler", async () => {
  const { card, revlog } = await avaliar(null, 2, tempo);
  const incompleto = { ...card };
  delete incompleto.stability;
  assert.throws(
    () => migrarLegado({ ...vazio(), cards: { q: incompleto } }),
    /cards.q/,
  );
  const convertido = migrarLegado({
    ...vazio(),
    cards: { q: card },
    historico: [{ id: "q", registro: revlog }],
  });
  convertido.historico[0].registro.state = "inválido";
  assert.throws(
    () => validarEstado(convertido, { conferirFsrs: true }),
    /historico\[0\]/,
  );
});

test("liga histórico sem ID somente quando o ID nativo do cartão identifica a pergunta", async () => {
  const { card, revlog } = await avaliar(null, 2, tempo);
  const semCartao = { ...revlog, cardId: "id-de-cartao-retirado" };
  const convertido = migrarLegado({
    ...vazio(),
    cards: { q: card },
    historico: [{ registro: revlog }, { registro: semCartao }],
  });
  assert.equal(convertido.historico[0].id, "q");
  assert.equal(convertido.historico[1].id, undefined);
  assert.equal(convertido.historico[1].legadoAmbiguo, true);
  assert.equal(convertido.historico[1].registro.cardId, semCartao.cardId);
});

test("conclusões opcionais do esquema 2 validam sessão única e edição conhecida ou indeterminada", () => {
  const base = migrarLegado(undefined);
  const evento = {
    sessaoId: "s1",
    unidadeId: "u",
    revisaoEditorial: 2,
    data: tempo,
  };
  assert.doesNotThrow(() => validarEstado(base));
  assert.doesNotThrow(() =>
    validarEstado({
      ...base,
      conclusoes: [
        evento,
        { sessaoId: "s2", unidadeId: "u", revisaoEditorial: null },
      ],
    }),
  );
  assert.throws(
    () => validarEstado({ ...base, conclusoes: [evento, evento] }),
    /sessaoId/,
  );
  for (const campo of [
    { revisaoEditorial: 0 },
    { unidadeId: "" },
    { sessaoId: "" },
    { data: "sem-data" },
  ]) {
    assert.throws(
      () => validarEstado({ ...base, conclusoes: [{ ...evento, ...campo }] }),
      /conclusoes/,
    );
  }
});

test("artigos são opcionais no v2; migração restaura as datas das avaliações e recusa vínculos corrompidos", async () => {
  const db = migrarLegado(undefined),
    d = { id: "cc.1817.v1", versaoTexto: "a".repeat(64) };
  assert.equal(db.revisoesArtigos, undefined);
  await avaliarArtigo(db, d, "revisar", tempo);
  await avaliarArtigo(db, d, "entendi", estadoDoArtigo(db, d).card.dueAt);
  const serializado = JSON.parse(JSON.stringify(db));
  assert.deepEqual(migrarLegado(serializado), db);
  validarEstado(db, { conferirFsrs: true });
  for (const alterar of [
    (r) => {
      r.escolha = "não se aplica";
    },
    (r) => {
      r.base.cardId = "outro-artigo";
    },
    (r) => {
      r.card.reps++;
    },
    (r) => {
      r.card.lastReviewAt = new Date(0);
    },
    (r) => {
      r.historico.pop();
    },
    (r) => {
      r.historico[0].registro.rating = 2;
    },
    (r) => {
      r.historico[1].registro.reviewTime = "amanhã";
    },
    (r) => {
      r.historico[1].motor = null;
    },
  ]) {
    const adulterado = structuredClone(db);
    alterar(estadoDoArtigo(adulterado, d));
    assert.throws(() => validarEstado(adulterado), /revisoesArtigos/);
  }
  const chaveInvalida = {
    ...db,
    revisoesArtigos: { ["cc.1817@versao"]: estadoDoArtigo(db, d) },
  };
  assert.throws(() => validarEstado(chaveInvalida), /revisoesArtigos/);
});

test("rejeita chaves reservadas de protótipo em cards, revisoesArtigos e rascunhos", async () => {
  const base = migrarLegado(undefined);
  const { card } = await avaliar(undefined, 3, tempo);
  for (const chave of ["__proto__", "constructor", "toString"]) {
    const comCard = {
      ...structuredClone(base),
      cards: JSON.parse(JSON.stringify({ [chave]: card })),
    };
    if (chave === "__proto__") {
      Object.defineProperty(comCard.cards, "__proto__", {
        value: card,
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
    assert.throws(() => validarEstado(comCard), /cards/);

    const comRascunho = {
      ...structuredClone(base),
      sessao: {
        id: "s1",
        etapa: "recuperação",
        unidadeId: "u1",
        ids: ["p1"],
        i: 0,
        perguntaId: "p1",
        rascunhos: JSON.parse(`{"${chave}":"texto"}`),
      },
    };
    assert.throws(() => validarEstado(comRascunho), /rascunhos/);
  }
  const comArtigo = {
    ...structuredClone(base),
    revisoesArtigos: JSON.parse(`{"__proto__":{}}`),
  };
  assert.throws(() => validarEstado(comArtigo), /revisoesArtigos/);
});

test("E02: rejeita sessões de revisão com etapa incompatível, conclusão sem ids ou chave caso: malformada", () => {
  const base = migrarLegado(undefined);
  const casosInvalidos = [
    { id: "r1", etapa: "conclusão", revisao: true },
    { id: "r2", etapa: "conclusão", revisao: true, ids: [] },
    { id: "r3", etapa: "leitura", revisao: true, ids: ["p1"] },
    { id: "r4", etapa: "aplicação", revisao: true, ids: ["p1"] },
    {
      id: "r5",
      etapa: "recuperação",
      revisao: true,
      ids: ["caso:invalido"],
      i: 0,
      perguntaId: "caso:invalido",
    },
    {
      id: "e1",
      etapa: "recuperação",
      unidadeId: "u1",
      ids: ["caso:c1:" + "a".repeat(64)],
      i: 0,
      perguntaId: "caso:c1:" + "a".repeat(64),
    },
  ];
  for (const sessao of casosInvalidos) {
    assert.throws(
      () => validarEstado({ ...structuredClone(base), sessao }),
      /sessao\.(etapa|ids)/,
      sessao.id,
    );
  }
  const valida = {
    ...structuredClone(base),
    sessao: {
      id: "r-ok",
      etapa: "conclusão",
      revisao: true,
      ids: ["caso:c1:" + "a".repeat(64)],
    },
  };
  assert.doesNotThrow(() => validarEstado(valida));
});
