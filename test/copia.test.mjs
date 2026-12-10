import assert from "node:assert/strict";
import test from "node:test";
import { avaliar } from "../src/dominio/revisao.js";
import { avaliarArtigo } from "../src/dominio/revisao-artigos.js";
import {
  CopiaInvalida,
  exportarCopia,
  lerCopia,
  nomeDaCopia,
  resumirProgresso,
} from "../src/dados/copia.js";

const pergunta = "civil.sucessoes.renuncia.forma";
const tempo = new Date("2026-12-01T13:20:15.123Z");
const agora = new Date("2026-12-05T18:00:00.000Z");

async function progresso() {
  const primeira = await avaliar(null, 3, tempo);
  const segunda = await avaliar(primeira.card, 1, primeira.card.dueAt);
  return {
    cards: { [pergunta]: segunda.card },
    historico: [primeira, segunda].map(({ revlog }, i) => ({
      idEvento: "evento." + i,
      id: pergunta,
      revisao: i > 0,
      data: revlog.reviewTime,
      registro: revlog,
    })),
    casos: [
      {
        idEvento: "caso.1",
        unidadeId: "civil.sucessoes.indignidade",
        casoId: "civil.sucessoes.indignidade.caio",
        acerto: true,
        data: tempo,
      },
    ],
    sessao: null,
    pausa: null,
    sessoesGuardadas: [
      {
        id: "sessao.1",
        etapa: "leitura",
        versaoFormato: 2,
        unidadeId: "civil.sucessoes.indignidade",
        secaoId: "civil.sucessoes.indignidade.causas",
        iniciadaEm: tempo,
        atualizadaEm: tempo,
        rascunhos: { [pergunta]: 'Por escrito {"$instante": 1}' },
      },
    ],
    conclusoes: [],
    observacao: "2026-12-01T13:20:15.123Z",
  };
}

test("a cópia restaura o progresso com as mesmas datas e campos", async () => {
  const estado = await progresso();
  const original = structuredClone(estado);
  const texto = exportarCopia(estado, { agora, visitou: true });
  assert.deepEqual(estado, original);
  const lida = lerCopia(texto);
  assert.deepEqual(lida.estado, original);
  assert.ok(lida.estado.cards[pergunta].dueAt instanceof Date);
  assert.ok(lida.estado.historico[1].registro.reviewTime instanceof Date);
  assert.equal(typeof lida.estado.observacao, "string");
  assert.deepEqual(lida.exportadaEm, agora);
  assert.equal(lida.visitou, true);
  assert.deepEqual(
    lerCopia(exportarCopia(lida.estado, { agora })).estado,
    original,
  );
});

test("a cópia preserva grifos legados e descarta campos de apresentação", async () => {
  const estado = await progresso();
  const grifo = {
    referenciaId: "cc.1814.v1",
    versaoNormativa: "original",
    versaoTexto: "a".repeat(64),
    inicio: 0,
    fim: 3,
    trecho: "Art",
  };
  estado.grifos = [grifo, { ...grifo, funcao: "prazo" }];
  const arquivo = JSON.parse(exportarCopia(estado, { agora }));
  arquivo.estado.grifos[0].classe = "classe-externa";
  arquivo.estado.grifos[0].chave = "chave-externa";
  assert.deepEqual(
    lerCopia(JSON.stringify(arquivo)).estado.grifos,
    estado.grifos,
  );
  assert.deepEqual(
    JSON.parse(
      exportarCopia({ ...estado, grifos: arquivo.estado.grifos }, { agora }),
    ).estado.grifos,
    estado.grifos,
  );
});

test("recusa arquivos que não são cópias válidas desta versão", async () => {
  const valida = JSON.parse(exportarCopia(await progresso(), { agora }));
  const casos = [
    ["não é JSON", "{"],
    ["outro formato", JSON.stringify({ ...valida, formato: "outro" })],
    ["sem esquema", JSON.stringify({ ...valida, esquema: undefined })],
    ["esquema antigo", JSON.stringify({ ...valida, esquema: 1 })],
    ["sem marca de visita", JSON.stringify({ ...valida, visitou: undefined })],
    [
      "data inválida",
      JSON.stringify({
        ...valida,
        exportadaEm: { $instante: "2026-02-30T00:00:00.000Z" },
      }),
    ],
    [
      "nota fora da escala",
      JSON.stringify({
        ...valida,
        estado: {
          ...valida.estado,
          historico: valida.estado.historico.map((h) => ({
            ...h,
            registro: { ...h.registro, rating: 7 },
          })),
        },
      }),
    ],
    [
      "progresso sem histórico",
      JSON.stringify({
        ...valida,
        estado: { ...valida.estado, historico: null },
      }),
    ],
  ];
  for (const [nome, texto] of casos)
    assert.throws(() => lerCopia(texto), CopiaInvalida, nome);
  assert.throws(
    () => lerCopia(JSON.stringify({ ...valida, esquema: 3 })),
    /versão mais nova/,
  );
});

test("a exportação recusa um progresso inválido", () => {
  assert.throws(() =>
    exportarCopia({ cards: {}, historico: "x", casos: [] }, { agora }),
  );
});

test("a cópia leva as avaliações dos artigos lidos", async () => {
  const estado = await progresso();
  const artigo = { id: "cc.art-1815", versaoTexto: "a".repeat(64) };
  assert.ok(await avaliarArtigo(estado, artigo, "revisar", tempo));
  assert.ok(await avaliarArtigo(estado, artigo, "entendi", agora));
  const original = structuredClone(estado);
  assert.deepEqual(lerCopia(exportarCopia(estado, { agora })).estado, original);
  assert.deepEqual(resumirProgresso(estado), {
    avaliacoes: 5,
    cartoes: 2,
    sessoes: 1,
    grifos: 0,
  });
});

test("resume e nomeia a cópia", async () => {
  const estado = await progresso();
  assert.deepEqual(resumirProgresso(estado), {
    avaliacoes: 3,
    cartoes: 1,
    sessoes: 1,
    grifos: 0,
  });
  assert.equal(
    nomeDaCopia(new Date(2026, 11, 5, 23, 59)),
    "lume-progresso-2026-12-05.json",
  );
});

test("E02: confirmar importação aplica ajustarAgenda e solicita texto integral quando necessário", async (t) => {
  const { criarCopia } = await import("../src/app/copia.js");
  let terminou = false;
  const workerOriginal = globalThis.Worker;
  globalThis.Worker = class {
    constructor() {
      globalThis.queueMicrotask(() =>
        this.onmessage({ data: { pronto: true } }),
      );
    }
    async postMessage(arquivo) {
      const lida = lerCopia(await arquivo.text());
      this.onmessage({
        data: { ...lida, resumo: resumirProgresso(lida.estado) },
      });
    }
    terminate() {
      terminou = true;
    }
  };
  t.after(() => {
    if (workerOriginal === undefined) delete globalThis.Worker;
    else globalThis.Worker = workerOriginal;
  });
  const estado = await progresso();
  // Simula cartão de pergunta com vencimento acima do teto (1000 dias).
  const card = estado.cards[pergunta];
  const muitoDistante = new Date(+card.lastReviewAt + 1000 * 864e5);
  card.dueAt = muitoDistante;
  // Simula avaliação de artigo presente apenas na lei integral.
  const artigoIntegral = { id: "cc.1.v1", versaoTexto: "b".repeat(64) };
  assert.ok(await avaliarArtigo(estado, artigoIntegral, "entendi", agora));
  const texto = exportarCopia(estado, { agora });

  let salvo;
  let pediuIntegral = 0;
  const copia = criarCopia({
    raiz: { querySelector: () => null },
    catalogo: { unidades: [], dispositivos: new Map() },
    render: () => {},
    confirmar: async (proximo) => {
      salvo = proximo;
    },
    pedirTextoIntegral: () => {
      pediuIntegral += 1;
    },
  });
  const dbAtual = {
    cards: {},
    historico: [],
    casos: [],
    sessao: null,
    pausa: null,
    sessoesGuardadas: [],
  };
  await copia.selecionarArquivo(new globalThis.Blob([texto]), dbAtual);
  assert.equal(terminou, true);
  assert.equal(copia.dados().mensagem, null);
  await copia.executar("confirmar-importacao", dbAtual);
  assert.ok(salvo);
  assert.ok(salvo.cards[pergunta].dueAt < muitoDistante);
  assert.equal(pediuIntegral, 1);
});
