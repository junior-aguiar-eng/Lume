import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { migrarLegado, validarEstado } from "../src/dados/migracao.js";
import { alterarGrifos, grifosDoTexto } from "../src/dominio/grifos.js";
import {
  grifosDaSecao,
  linhasDaNorma,
  textoGrifavel,
} from "../src/interface/grifos.js";

test("a renderização de grifos antigos usa classes internas da interface", () => {
  const faixa = { inicio: 0, fim: 3 };
  const legado = { ...faixa, classe: "classe-externa" };
  assert.match(linhasDaNorma("Art.", [legado]), /class="grifo grifo-regra"/);
  assert.doesNotMatch(linhasDaNorma("Art.", [legado]), /classe-externa/);
  assert.match(linhasDaNorma("Art.", [], [], faixa), /class="decisivo"/);
});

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
  assert.match(leitura, /<mark class="grifo grifo-regra">regra\.<\/mark>/);
  assert.match(leitura, /<mark class="grifo grifo-regra">Inciso<\/mark>/);
});

test("grifos têm quatro funções; os antigos valem como regra", () => {
  const { d, db, catalogo, acao } = preparar("regra mesma. prazo de dias.");
  // Registro gravado antes da F13, sem função.
  db.grifos = [
    {
      referenciaId: d.id,
      versaoNormativa: d.versaoNormativa,
      versaoTexto: d.versaoTexto,
      inicio: 0,
      fim: 5,
      trecho: "regra",
    },
  ];
  validarEstado(db);
  assert.match(textoGrifavel(d, db.grifos), /class="grifo grifo-regra">regra</);
  assert.throws(
    () =>
      validarEstado({ ...db, grifos: [{ ...db.grifos[0], funcao: "cor" }] }),
    /grifos/,
  );
  // Mesma função já cobre o trecho: nada muda.
  assert.equal(alterarGrifos(db, acao(1, 4), catalogo), false);
  assert.equal(
    alterarGrifos(db, { ...acao(13, 18), funcao: "lilás" }, catalogo),
    false,
  );
  assert.ok(alterarGrifos(db, { ...acao(13, 27), funcao: "prazo" }, catalogo));
  // Outra função sobre parte do trecho: a nova marca prevalece e a antiga
  // conserva o restante.
  assert.ok(alterarGrifos(db, { ...acao(19, 21), funcao: "quem" }, catalogo));
  const marcas = () =>
    grifosDoTexto(db.grifos, d).map((g) => [g.trecho, g.funcao ?? "regra"]);
  assert.deepEqual(marcas(), [
    ["regra", "regra"],
    ["prazo ", "prazo"],
    ["de", "quem"],
    [" dias.", "prazo"],
  ]);
  validarEstado(db);
  // A mesma função une as marcas que se tocam.
  assert.ok(alterarGrifos(db, { ...acao(15, 24), funcao: "prazo" }, catalogo));
  assert.deepEqual(marcas(), [
    ["regra", "regra"],
    ["prazo de dias.", "prazo"],
  ]);
  const leitura = textoGrifavel(d, db.grifos);
  assert.match(leitura, /class="grifo grifo-prazo">prazo de dias\.</);
  assert.match(leitura, /data-faixas="0-5,13-27"/);
  // Remover apaga as marcas que a seleção toca.
  assert.ok(alterarGrifos(db, acao(2, 20, "remover-grifo"), catalogo));
  assert.deepEqual(db.grifos, []);
  assert.equal(
    alterarGrifos(db, acao(2, 20, "remover-grifo"), catalogo),
    false,
  );
});

test("a seção tem um único acesso por teclado e uma barra de quatro cores", () => {
  const um = preparar("Art. 1. regra.").d;
  const dois = {
    ...preparar("Art. 2. prazo.").d,
    id: "cc.dois",
    ref: "CC, art. 2",
  };
  const secao = grifosDaSecao([um, dois]);
  assert.equal(secao.match(/<textarea/g).length, 1);
  assert.equal(secao.match(/data-a="grifar"/g).length, 4);
  for (const rotulo of ["Regra", "Exceção", "Prazo", "Quem age"])
    assert.ok(secao.includes(rotulo));
  assert.match(secao, /<option value="cc\.dois">CC, art\. 2<\/option>/);
  assert.match(secao, /data-barra-grifo hidden/);
  // O artigo não traz controles próprios.
  assert.doesNotMatch(textoGrifavel(um, []), /button|textarea/);
});

test("grifos adjacentes da mesma função se unem em cascata e remoção só atinge sobreposição", () => {
  const { d, db, catalogo, acao } = preparar("aaabbbcccddd");
  // Ordem invertida: [6, 9] antes de [0, 3], depois ponte [3, 6] + cadeia até [9, 12].
  assert.ok(alterarGrifos(db, acao(6, 9), catalogo));
  assert.ok(alterarGrifos(db, acao(0, 3), catalogo));
  assert.equal(db.grifos.length, 2);
  assert.ok(alterarGrifos(db, acao(3, 6), catalogo));
  assert.deepEqual(
    grifosDoTexto(db.grifos, d).map((g) => [g.inicio, g.fim, g.trecho]),
    [[0, 9, "aaabbbccc"]],
  );
  // Função distinta adjacente não se funde à existente.
  assert.ok(alterarGrifos(db, { ...acao(9, 12), funcao: "prazo" }, catalogo));
  assert.deepEqual(
    grifosDoTexto(db.grifos, d).map((g) => [g.trecho, g.funcao]),
    [
      ["aaabbbccc", "regra"],
      ["ddd", "prazo"],
    ],
  );
  // Remover exatamente [9, 12] mantém [0, 9] intacto.
  assert.ok(alterarGrifos(db, acao(9, 12, "remover-grifo"), catalogo));
  assert.deepEqual(
    grifosDoTexto(db.grifos, d).map((g) => [g.trecho, g.funcao]),
    [["aaabbbccc", "regra"]],
  );
});
