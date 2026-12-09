import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { validarAcervo } from "../src/dados/contrato.js";
import {
  calcularDoFormulario,
  valoresIniciais,
} from "../src/dominio/laboratorios/formulario.js";
import {
  dataValida,
  somarPrazo,
} from "../src/dominio/laboratorios/linha-do-tempo.js";

// E21: casos I1–I9 e T1–T5 da ficha piloto-1c (foro, via e prazo do inventário).

const ler = (id) =>
  JSON.parse(readFileSync(`acervo/laboratorios/${id}.json`, "utf8"));
const foroVia = ler("civil.sucessoes.laboratorio.foro-via");
const prazos = ler("civil.sucessoes.laboratorio.prazos");

function calcular(lab, mudancas) {
  const { erros, resultado } = calcularDoFormulario(lab, {
    ...valoresIniciais(lab),
    ...mudancas,
  });
  assert.deepEqual(erros, {});
  return resultado;
}
const linha = (r, id) => r.linhas.find((l) => l.id === id);

test("I1–I9: o primeiro caso que bate decide o foro e a via", () => {
  const casos = [
    ["I1", {}, ["foro-domicilio"], ["extrajudicial", "arrolamento-sumario"]],
    ["I2", { testamento: "sim" }, ["foro-domicilio"], ["judicial-obrigatorio"]],
    [
      "I3",
      { incapaz: "sim", valor: "ate" },
      ["foro-domicilio"],
      ["arrolamento-comum-incapaz"],
    ],
    [
      "I4",
      { incapaz: "sim", acordo: "nao" },
      ["foro-domicilio"],
      ["judicial-obrigatorio"],
    ],
    ["I5", { acordo: "nao" }, ["foro-domicilio"], ["inventario-comum"]],
    [
      "I6",
      { acordo: "nao", valor: "ate" },
      ["foro-domicilio"],
      ["arrolamento-comum"],
    ],
    [
      "I7",
      { bens: "valores", testamento: "sim", incapaz: "sim" },
      ["foro-domicilio"],
      ["alvara-sem-inventario"],
    ],
    [
      "I8",
      { domicilio: "exterior", imoveis: "varios" },
      ["foro-imoveis-varios", "jurisdicao-exclusiva"],
      ["extrajudicial", "arrolamento-sumario"],
    ],
    [
      "I9",
      { domicilio: "incerto", imoveis: "nenhum" },
      ["foro-qualquer-bem"],
      ["extrajudicial", "arrolamento-sumario"],
    ],
  ];
  for (const [nome, fatos, foro, via] of casos) {
    const r = calcular(foroVia, fatos);
    assert.ok(r.calculavel, nome);
    assert.deepEqual(linha(r, "foro").regras, foro, nome);
    assert.deepEqual(linha(r, "via").regras, via, nome);
    assert.equal(typeof linha(r, "via").texto, "string", nome);
  }
  assert.deepEqual(
    calcular(foroVia, { domicilio: "exterior" }).avisos,
    ["so-bens-no-brasil"],
    "domicílio no exterior avisa que só os bens do Brasil entram",
  );
  assert.deepEqual(calcular(foroVia, { bens: "valores" }).avisos, [
    "alvara-prevalece",
  ]);
});

test("com domicílio certo no Brasil, os imóveis não chegam ao motor", () => {
  const r = calcular(foroVia, { domicilio: "brasil", imoveis: "varios" });
  assert.deepEqual(linha(r, "foro").regras, ["foro-domicilio"]);
});

test("prazo em meses: dia de igual número, ou o imediato se faltar (CC, art. 132, § 3º)", () => {
  assert.equal(somarPrazo("2026-03-15", { meses: 2 }), "2026-05-15");
  assert.equal(somarPrazo("2025-12-31", { meses: 2 }), "2026-03-01");
  assert.equal(somarPrazo("2024-12-29", { meses: 2 }), "2025-03-01");
  assert.equal(somarPrazo("2023-12-29", { meses: 2 }), "2024-02-29");
  assert.equal(somarPrazo("2026-11-30", { meses: 14 }), "2028-01-30");
  assert.equal(somarPrazo("2026-03-15", { dias: 30 }), "2026-04-14");
  assert.equal(somarPrazo("2026-03-15"), "2026-03-15");
  for (const ruim of [
    "2026-02-30",
    "2026-13-01",
    "15/03/2026",
    "",
    "1899-12-31",
  ])
    assert.equal(dataValida(ruim), false, ruim);
  assert.ok(dataValida("2024-02-29"));
});

test("T1–T5: a linha do tempo do inventário", () => {
  const datas = (r) => Object.fromEntries(r.linhas.map((l) => [l.id, l.data]));
  const t1 = calcular(prazos, { obito: "2026-03-15", aberto: "nao" });
  assert.deepEqual(datas(t1), {
    "abertura-sucessao": "2026-03-15",
    "prazo-abrir": "2026-05-15",
    "prazo-concluir": "2027-05-15",
  });
  assert.deepEqual(t1.avisos, []);

  const t2 = calcular(prazos, { obito: "2025-12-31", aberto: "nao" });
  assert.equal(datas(t2)["prazo-abrir"], "2026-03-01");

  const t3 = calcular(prazos, {
    obito: "2026-03-15",
    aberto: "sim",
    abertura: "2026-04-10",
  });
  assert.equal(datas(t3)["inventario-aberto"], "2026-04-10");
  assert.equal(datas(t3)["prazo-concluir"], "2027-04-10");
  assert.deepEqual(t3.avisos, ["aberto-no-prazo"]);

  const t4 = calcular(prazos, {
    obito: "2026-03-15",
    aberto: "sim",
    abertura: "2026-06-20",
  });
  assert.equal(datas(t4)["prazo-concluir"], "2027-06-20");
  assert.deepEqual(t4.avisos, ["aberto-fora-do-prazo"]);

  const t5 = calcular(prazos, {
    obito: "2026-03-15",
    aberto: "sim",
    abertura: "2026-03-01",
  });
  assert.equal(t5.calculavel, false);
  assert.deepEqual(t5.avisos, ["abertura-antes-do-obito"]);
});

test("data inválida vira erro do campo, sem cálculo", () => {
  const { erros, resultado } = calcularDoFormulario(prazos, {
    ...valoresIniciais(prazos),
    obito: "2026-02-30",
  });
  assert.ok(erros.obito);
  assert.equal(resultado, undefined);
});

const pasta = (dir) =>
  readdirSync(dir)
    .filter((n) => n.endsWith(".json"))
    .map((n) => ({
      caminho: join(dir, n),
      dado: JSON.parse(readFileSync(join(dir, n), "utf8")),
    }));

function contratoCom(id, mudanca) {
  const labs = pasta("acervo/laboratorios");
  const alvo = labs.find((l) => l.dado.id === id);
  mudanca(alvo.dado);
  return () =>
    validarAcervo(
      pasta("acervo/civil/sucessoes"),
      pasta("acervo/dispositivos"),
      pasta("acervo/mapas"),
      pasta("acervo/institutos"),
      labs,
    );
}

test("o contrato localiza o erro nas tabelas de decisão e nos marcos", () => {
  const falha = (id, mudanca, campo) =>
    assert.throws(contratoCom(id, mudanca), (e) => e.message.includes(campo));
  const foro = foroVia.id;
  const tempo = prazos.id;
  contratoCom(foro, () => {})();
  falha(foro, (l) => (l.decisoes[0].linha = "nada"), "decisoes[0].linha");
  falha(
    foro,
    (l) => (l.decisoes[1].casos[0].quando = { bens: ["imaginario"] }),
    "opção inexistente",
  );
  falha(
    foro,
    (l) => (l.decisoes[1].casos[0].regras = ["sem-regra"]),
    "regra inexistente",
  );
  falha(foro, (l) => (l.marcos = []), "só vale para o modelo linha-do-tempo");
  falha(tempo, (l) => (l.marcos[1].de = "ontem"), "marcos[1].de");
  falha(tempo, (l) => (l.marcos[1].meses = -2), "marcos[1].meses");
  falha(tempo, (l) => (l.verificacoes[1].fora = "sumiu"), "aviso inexistente");
  falha(
    tempo,
    (l) => (l.entradas[0].padrao = "15/03/2026"),
    "entradas[0].padrao",
  );
  falha(tempo, (l) => (l.decisoes = []), "só vale para o modelo enquadramento");
});
