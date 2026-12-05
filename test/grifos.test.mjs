import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { alterarGrifos, grifosDoTexto } from "../src/dominio/grifos.js";
import { migrarLegado, validarEstado } from "../src/dados/migracao.js";
import { textoGrifavel } from "../src/interface/grifos.js";

function preparar(texto = "regra mesma. regra mesma.") {
  const d = {
    id: "cc.art",
    ref: "CC, art. 1",
    texto,
    versaoNormativa: "original",
    versaoTexto: createHash("sha256").update(texto).digest("hex"),
  };
  const unidade = {
    id: "unidade",
    secoes: [{ id: "secao", referencias: [{ id: d.id }] }],
  };
  const catalogo = { unidades: [unidade], dispositivos: new Map([[d.id, d]]) };
  const db = migrarLegado(undefined);
  db.sessao = {
    id: "s",
    unidadeId: unidade.id,
    secaoId: "secao",
    etapa: "leitura",
  };
  const acao = (inicio, fim, nome = "grifar") => ({
    nome,
    sessaoId: "s",
    secaoId: "secao",
    referenciaId: d.id,
    versaoNormativa: d.versaoNormativa,
    versaoTexto: d.versaoTexto,
    inicio,
    fim,
    trecho: texto.slice(inicio, fim),
  });
  return { d, db, catalogo, acao };
}

test("A19: versão, referência e passagem exata impedem reaplicação em texto alterado", () => {
  const { d, db, catalogo, acao } = preparar();
  assert.ok(alterarGrifos(db, acao(13, 18), catalogo));
  const [g] = grifosDoTexto(db.grifos, d);
  assert.equal(g.trecho, "regra");
  assert.equal(g.inicio, 13);
  const modificado = preparar("regra nova.. regra mesma.").d;
  for (const outro of [
    modificado,
    { ...d, id: "cpc.art" },
    { ...d, versaoNormativa: "retificação" },
  ])
    assert.deepEqual(grifosDoTexto(db.grifos, outro), []);
  assert.deepEqual(grifosDoTexto([{ ...g, trecho: "outra" }], d), []);
  assert.ok(alterarGrifos(db, acao(13, 18, "remover-grifo"), catalogo));
  assert.deepEqual(db.grifos, []);
});

test("grifos são opcionais no v2 e só se alteram na seção de leitura confirmada", () => {
  const { db, catalogo, acao } = preparar();
  assert.equal(db.grifos, undefined);
  validarEstado(db);
  const criar = acao(0, 5);
  for (const alteracao of [
    { referenciaId: "outra" },
    { sessaoId: "outra" },
    { secaoId: "outra" },
    { versaoTexto: "x" },
    { inicio: -1 },
    { trecho: "outra" },
  ])
    assert.equal(
      alterarGrifos(db, { ...criar, ...alteracao }, catalogo),
      false,
    );
  for (const etapa of ["recuperação", "aplicação", "conclusão"]) {
    db.sessao.etapa = etapa;
    assert.equal(alterarGrifos(db, criar, catalogo), false);
  }
  assert.equal(db.grifos, undefined);
  db.sessao.etapa = "leitura";
  assert.ok(alterarGrifos(db, criar, catalogo));
  assert.equal(alterarGrifos(db, criar, catalogo), false);
  assert.ok(alterarGrifos(db, acao(2, 9), catalogo));
  assert.equal(db.grifos.length, 1);
  assert.equal(db.grifos[0].trecho, "regra mes");
  validarEstado(db);
  assert.throws(
    () => validarEstado({ ...db, grifos: [{ ...db.grifos[0], fim: -1 }] }),
    /grifos/,
  );
});

test("fragmentos de leitura escapam texto e grifos sem interpretar marcação", () => {
  const { d, db, catalogo, acao } = preparar(
    "Art. 1. <b>regra</b>\n\n§ 1º termo",
  );
  assert.ok(alterarGrifos(db, acao(8, 20), catalogo));
  const leitura = textoGrifavel(d, db.grifos);
  assert.equal(leitura.includes("<b>"), false);
  assert.match(leitura, /&lt;b&gt;regra&lt;\/b&gt;/);
  assert.match(leitura, /class="norma-paragrafo"/);
});

test("seleção após CRLF usa os offsets do leitor mantendo a identidade da fonte original", () => {
  const original = "Art. 1.\r\n\r\n§ 1º regra.\rInciso final.";
  const { d, db, acao, catalogo } = preparar(original);
  const exibido = original.replace(/\r\n?/g, "\n");
  const trecho = "regra.\nInciso";
  const inicio = exibido.indexOf(trecho);
  const fim = inicio + trecho.length;
  const selecao = { ...acao(inicio, fim), trecho };
  assert.ok(alterarGrifos(db, selecao, catalogo));
  const [grifo] = grifosDoTexto(db.grifos, d);
  assert.equal(grifo.trecho, trecho);
  assert.equal(
    grifo.versaoTexto,
    createHash("sha256").update(original).digest("hex"),
  );
  assert.deepEqual(grifosDoTexto(db.grifos, preparar(exibido).d), []);
  const leitura = textoGrifavel(d, db.grifos);
  assert.equal(leitura.includes("\r"), false);
  assert.match(leitura, /<mark class="grifo">regra\.<\/mark>/);
  assert.match(leitura, /<mark class="grifo">Inciso<\/mark>/);
});
