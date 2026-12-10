import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { criarCatalogo, recortarAcervo } from "../src/dados/catalogo.js";
import { validarAcervo } from "../src/dados/contrato.js";
import {
  formatarReais,
  reaisParaCentavos,
} from "../src/dominio/laboratorios/centavos.js";
import { lerEntradas } from "../src/dominio/laboratorios/formulario.js";
import {
  calcularLaboratorio,
  modeloTemMotor,
} from "../src/dominio/laboratorios/index.js";
import { legitima } from "../src/dominio/laboratorios/legitima.js";
import { partilhaConjugal } from "../src/dominio/laboratorios/partilha.js";

const R = (reais) => reais * 100;
const valores = (r) =>
  Object.fromEntries(
    r.linhas.map((l) => [l.id + (l.indice ? "-" + l.indice : ""), l.valor]),
  );

function json(pasta) {
  return readdirSync(pasta)
    .filter((nome) => nome.endsWith(".json"))
    .sort()
    .map((nome) => ({
      caminho: join(pasta, nome),
      dado: JSON.parse(readFileSync(join(pasta, nome), "utf8")),
    }));
}

function acervoReal() {
  const unidades = readdirSync("acervo/civil/sucessoes")
    .filter((n) => n.endsWith(".json"))
    .map((n) => ({
      caminho: "acervo/civil/sucessoes/" + n,
      dado: JSON.parse(readFileSync(join("acervo/civil/sucessoes", n), "utf8")),
    }));
  return {
    unidades,
    dispositivos: json("acervo/dispositivos"),
    mapas: json("acervo/mapas"),
    institutos: json("acervo/institutos"),
    laboratorios: json("acervo/laboratorios"),
  };
}

const partilha = (e) =>
  partilhaConjugal({
    comuns: 0,
    particulares: 0,
    filhosComuns: 0,
    filhosProprios: 0,
    pais: 0,
    ...e,
  });

test("P1–P10: a partilha devolve os valores exatos da ficha 1b", () => {
  assert.deepEqual(
    valores(
      partilha({
        regime: "parcial",
        comuns: R(600000),
        particulares: R(300000),
        filhosComuns: 2,
      }),
    ),
    {
      meacao: R(300000),
      conjuge: R(100000),
      "filho-comum-1": R(250000),
      "filho-comum-2": R(250000),
    },
  );
  assert.deepEqual(
    valores(
      partilha({
        regime: "parcial",
        particulares: R(1000000),
        filhosComuns: 4,
      }),
    ),
    {
      meacao: 0,
      conjuge: R(250000),
      "filho-comum-1": R(187500),
      "filho-comum-2": R(187500),
      "filho-comum-3": R(187500),
      "filho-comum-4": R(187500),
    },
  );
  const p3 = partilha({
    regime: "parcial",
    particulares: R(1000000),
    filhosComuns: 3,
    filhosProprios: 1,
  });
  assert.deepEqual(
    p3.linhas.filter((l) => l.id !== "meacao").map((l) => l.valor),
    Array(5).fill(R(200000)),
  );
  assert.ok(p3.regras.includes("filiacao-hibrida"));
  assert.ok(!p3.regras.includes("reserva-quarta-parte"));
  assert.deepEqual(
    valores(
      partilha({
        regime: "separacao",
        particulares: R(900000),
        filhosComuns: 2,
      }),
    ),
    {
      conjuge: R(300000),
      "filho-comum-1": R(300000),
      "filho-comum-2": R(300000),
    },
  );
  assert.deepEqual(
    valores(
      partilha({ regime: "universal", comuns: R(1000000), filhosComuns: 2 }),
    ),
    {
      meacao: R(500000),
      "filho-comum-1": R(250000),
      "filho-comum-2": R(250000),
    },
  );
  assert.deepEqual(
    valores(
      partilha({ regime: "parcial", comuns: R(800000), filhosComuns: 2 }),
    ),
    {
      meacao: R(400000),
      "filho-comum-1": R(200000),
      "filho-comum-2": R(200000),
    },
  );
  const base = {
    regime: "parcial",
    comuns: R(600000),
    particulares: R(300000),
  };
  assert.deepEqual(valores(partilha({ ...base, pais: 2 })), {
    meacao: R(300000),
    conjuge: R(200000),
    "ascendente-1": R(200000),
    "ascendente-2": R(200000),
  });
  assert.deepEqual(valores(partilha({ ...base, pais: 1 })), {
    meacao: R(300000),
    conjuge: R(300000),
    "ascendente-1": R(300000),
  });
  assert.deepEqual(valores(partilha(base)), {
    meacao: R(300000),
    conjuge: R(600000),
  });
  const p10 = partilha({ regime: "sem-conjuge", particulares: R(500000) });
  assert.equal(p10.calculavel, false);
  assert.deepEqual(p10.avisos, ["colaterais-nao-cobertos"]);
  assert.deepEqual(p10.linhas, []);
});

test("L1–L3: a legítima separa a colação da parte disponível", () => {
  const l1 = legitima({
    bens: R(1000000),
    dividas: R(100000),
    colacao: R(200000),
    testamento: R(600000),
  });
  assert.deepEqual(valores(l1), {
    "heranca-liquida": R(900000),
    legitima: R(650000),
    disponivel: R(450000),
    excesso: R(150000),
  });
  assert.deepEqual(l1.regras, [
    "legitima-abate-e-soma",
    "metade-indisponivel",
    "colacao-na-indisponivel",
    "reducao-excesso",
  ]);
  const l2 = legitima({ bens: R(500000), testamento: R(200000) });
  assert.deepEqual(valores(l2), {
    "heranca-liquida": R(500000),
    legitima: R(250000),
    disponivel: R(250000),
    excesso: 0,
  });
  assert.ok(!l2.regras.includes("reducao-excesso"));
  const l3 = legitima({ bens: R(100000), dividas: R(150000) });
  assert.equal(l3.calculavel, false);
  assert.deepEqual(l3.avisos, ["heranca-insolvente"]);
});

test("a soma das linhas fecha com os bens e nenhum valor é negativo ou fracionário", () => {
  const regimes = ["parcial", "universal", "separacao", "sem-conjuge"];
  const dinheiro = [0, 1, 101, R(1000), 99999999];
  let calculados = 0;
  for (const regime of regimes)
    for (const comuns of regime === "parcial" || regime === "universal"
      ? dinheiro
      : [0])
      for (const particulares of dinheiro)
        for (const filhosComuns of regime === "sem-conjuge" ? [0] : [0, 1, 3])
          for (const filhosProprios of [0, 1, 2])
            for (const pais of [0, 1, 2]) {
              const r = partilha({
                regime,
                comuns,
                particulares,
                filhosComuns,
                filhosProprios,
                pais,
              });
              if (!r.calculavel) continue;
              calculados++;
              const soma = r.linhas.reduce((a, l) => a + l.valor, 0);
              assert.equal(soma, comuns + particulares, JSON.stringify(r));
              for (const l of r.linhas)
                assert.ok(Number.isSafeInteger(l.valor) && l.valor >= 0);
              const conj = r.linhas.find((l) => l.id === "conjuge");
              const desc = filhosComuns + filhosProprios;
              if (
                conj &&
                desc > 0 &&
                filhosProprios === 0 &&
                regime !== "universal"
              )
                assert.ok(
                  conj.valor >= Math.ceil(particulares / 4),
                  "reserva de um quarto: " + JSON.stringify(r),
                );
            }
  assert.ok(calculados > 500);
});

test("a sobra de centavos segue ordem fixa e vem com aviso", () => {
  const r = partilha({
    regime: "separacao",
    particulares: 100,
    filhosComuns: 2,
  });
  // 100 centavos em três: 34, 33, 33. O centavo sobrante fica com o cônjuge.
  assert.deepEqual(
    r.linhas.map((l) => l.valor),
    [34, 33, 33],
  );
  assert.deepEqual(r.avisos, ["sobra-centavos"]);
  const impar = partilha({ regime: "universal", comuns: 101, filhosComuns: 1 });
  assert.deepEqual(valores(impar), { meacao: 50, "filho-comum-1": 51 });
  assert.deepEqual(impar.avisos, ["sobra-centavos"]);
  assert.deepEqual(
    legitima({ bens: 101 }).avisos,
    ["sobra-centavos"],
    "metade ímpar na legítima",
  );
  assert.equal(valores(legitima({ bens: 101 })).legitima, 51);
});

test("cada linha traz as regras que a explicam; a meação não depende da herança", () => {
  const r = partilha({
    regime: "parcial",
    comuns: R(600000),
    particulares: R(300000),
    filhosComuns: 2,
  });
  const meacao = r.linhas.find((l) => l.id === "meacao");
  assert.deepEqual(meacao.regras, ["meacao-regime"]);
  const conjuge = r.linhas.find((l) => l.id === "conjuge");
  assert.ok(conjuge.regras.includes("parcial-particulares"));
  assert.ok(conjuge.regras.includes("quinhao-igual"));
  assert.ok(r.regras.length >= 4);
  const universal = partilha({
    regime: "universal",
    comuns: R(1000),
    filhosComuns: 1,
  });
  assert.ok(universal.regras.includes("universal-sem-concorrencia"));
  assert.ok(!universal.linhas.some((l) => l.id === "conjuge"));
});

test("os motores recusam entrada fora do contrato em vez de calcular errado", () => {
  assert.throws(() => partilhaConjugal({ regime: "outro" }), RangeError);
  assert.throws(
    () => partilha({ regime: "parcial", particulares: 1.5 }),
    RangeError,
  );
  assert.throws(
    () => partilha({ regime: "parcial", particulares: -1 }),
    RangeError,
  );
  assert.throws(
    () => partilha({ regime: "separacao", comuns: R(10) }),
    /bens comuns/,
  );
  assert.throws(
    () => partilha({ regime: "sem-conjuge", filhosComuns: 1 }),
    /cônjuge/,
  );
  assert.throws(() => partilha({ regime: "parcial", pais: 3 }), RangeError);
  assert.throws(() => legitima({ bens: 1e15 }), RangeError);
  assert.deepEqual(partilha({ regime: "parcial" }).avisos, ["sem-bens"]);
});

test("a escolha do motor vem do modelo, sem nome de instituto", () => {
  assert.ok(modeloTemMotor("legitima"));
  assert.ok(modeloTemMotor("partilha-conjugal"));
  assert.ok(!modeloTemMotor("toString"));
  assert.throws(() => calcularLaboratorio("inexistente", {}), /sem motor/);
  assert.equal(
    calcularLaboratorio("legitima", { bens: R(10) }).calculavel,
    true,
  );
});

test("reais digitados viram centavos inteiros e voltam formatados", () => {
  assert.equal(reaisParaCentavos("600000"), R(600000));
  assert.equal(reaisParaCentavos("1.000.000,50"), 100000050);
  assert.equal(reaisParaCentavos("12,5"), 1250);
  assert.equal(reaisParaCentavos("0,07"), 7);
  for (const ruim of ["", "abc", "1,234", "1.00", "-5", "1e5", "1,2,3", "R$ 5"])
    assert.equal(reaisParaCentavos(ruim), undefined, ruim);
  assert.equal(reaisParaCentavos("999.999.999.999,99"), undefined);
  assert.equal(formatarReais(100000050), "R$ 1.000.000,50");
  assert.equal(formatarReais(7), "R$ 0,07");
});

test("o acervo real valida e cada laboratório fala a língua do seu motor", () => {
  const { unidades, dispositivos, mapas, institutos, laboratorios } =
    acervoReal();
  validarAcervo(unidades, dispositivos, mapas, institutos, laboratorios);
  assert.ok(laboratorios.length >= 2);
  for (const { dado: lab } of laboratorios) {
    assert.ok(modeloTemMotor(lab.modelo), lab.id);
    const regras = new Set(lab.regras.map((r) => r.id));
    const avisos = new Set(lab.avisos.map((a) => a.id));
    const linhas = new Set(lab.saidas.linhas.map((l) => l.id));
    // Percorre todas as opções e os extremos de cada entrada.
    const casos = [{}];
    for (const e of lab.entradas) {
      const variantes =
        e.tipo === "opcao"
          ? e.opcoes.map((o) => o.valor)
          : e.tipo === "inteiro"
            ? [String(e.min), e.padrao, String(e.max)]
            : e.tipo === "data"
              ? ["2025-12-31", e.padrao, "2027-02-28"]
              : ["0", e.padrao, "123456789,01"];
      for (const base of casos.splice(0))
        for (const v of variantes) casos.push({ ...base, [e.id]: v });
    }
    for (const c of casos) {
      const { entradas, erros } = lerEntradas(lab, c);
      assert.deepEqual(erros, {}, lab.id);
      const r = calcularLaboratorio(lab.modelo, entradas, lab);
      for (const l of r.linhas) {
        assert.ok(linhas.has(l.id), lab.id + ": linha " + l.id);
        for (const x of l.regras) assert.ok(regras.has(x), lab.id + ": " + x);
      }
      for (const x of r.regras) assert.ok(regras.has(x), lab.id + ": " + x);
      for (const x of r.avisos) assert.ok(avisos.has(x), lab.id + ": " + x);
    }
  }
});

function contratoCom(mudanca) {
  const { unidades, dispositivos, mapas, institutos, laboratorios } =
    acervoReal();
  const base = laboratorios.find((l) => l.dado.modelo === "partilha-conjugal");
  const lab = structuredClone(base.dado);
  mudanca(lab);
  return () =>
    validarAcervo(unidades, dispositivos, mapas, institutos, [
      { caminho: base.caminho, dado: lab },
    ]);
}

test("o contrato localiza cada violação do laboratório pelo campo", () => {
  contratoCom(() => {})();
  const falha = (mudanca, campo) =>
    assert.throws(contratoCom(mudanca), (erro) => erro.message.includes(campo));
  falha((l) => (l.institutoId = "nao.existe"), "institutoId");
  falha((l) => (l.situacao = "publicado"), "situacao");
  falha((l) => (l.regras[0].fontes = ["cc.9999.v1"]), "regras[0].fontes");
  falha(
    (l) => (l.regras[1].fundamentoPendente = undefined),
    "fundamentoPendente",
  );
  falha((l) => (l.regras[0].fundamentoPendente = "x"), "fundamentoPendente");
  falha((l) => (l.regras[1].id = l.regras[0].id), "regras[1].id");
  falha((l) => (l.entradas[0].padrao = "inexistente"), "entradas[0].padrao");
  falha((l) => (l.entradas[1].padrao = "1,234"), "entradas[1].padrao");
  falha((l) => (l.entradas[3].padrao = "99"), "entradas[3].padrao");
  falha((l) => (l.entradas[1].visivelQuando.campo = "pais"), "visivelQuando");
  falha((l) => (l.entradas[1].visivelQuando.valores = ["x"]), "valores");
  falha((l) => (l.saidas.linhas[0].grupo = "fantasma"), "grupo");
  falha((l) => (l.naoCobre = []), "naoCobre");
  falha((l) => delete l.ordem, "ordem");
  falha(
    (l) =>
      (l.regras[0].notas = [{ natureza: "opiniao", texto: "a", fonte: "b" }]),
    "natureza",
  );
  falha((l) => (l.situacao = "conferido"), "conferencia");
});

test("o laboratório segue o ciclo editorial: amostra só na demonstração", () => {
  const { unidades, dispositivos, mapas, institutos, laboratorios } =
    acervoReal();
  const dados = (lista) => lista.map((a) => a.dado);
  const recorte = (extra) =>
    recortarAcervo(dados(unidades), dados(dispositivos), {
      mapas: dados(mapas),
      institutos: dados(institutos),
      laboratorios: dados(laboratorios),
      ...extra,
    });
  assert.equal(recorte({}).laboratorios.length, 0, "build público");
  const demo = recorte({ demonstracao: true });
  assert.equal(demo.laboratorios.length, laboratorios.length);
  const ids = new Set(demo.dispositivos.map((d) => d.id));
  for (const lab of demo.laboratorios)
    for (const r of lab.regras)
      for (const f of r.fontes) assert.ok(ids.has(f), f);
  // Conferido com data futura ainda não vale; no dia da conferência passa.
  const conferido = laboratorios.map(({ dado }) => ({
    ...dado,
    situacao: "conferido",
    conferencia: { responsavel: "Teste", data: "2026-12-10" },
  }));
  const com = (data) =>
    recortarAcervo(dados(unidades), dados(dispositivos), {
      laboratorios: conferido,
      institutos: dados(institutos),
      data,
    }).laboratorios.length;
  assert.equal(com("2026-12-09"), 0);
  assert.equal(com("2026-12-10"), conferido.length);
  // Fonte que deixa de vigorar retira o laboratório.
  const vencida = dados(dispositivos).map((d) =>
    d.id === "cc.1832.v1" ? { ...d, vigenteAte: "2026-01-01" } : d,
  );
  const sem = recortarAcervo(dados(unidades), vencida, {
    demonstracao: true,
    laboratorios: dados(laboratorios),
  }).laboratorios.map((l) => l.modelo);
  assert.ok(!sem.includes("partilha-conjugal"));
  assert.ok(sem.includes("legitima"));
});

test("o catálogo entrega os laboratórios do instituto e o código não cita nenhum deles", () => {
  const { unidades, dispositivos, mapas, institutos, laboratorios } =
    acervoReal();
  const dados = (lista) => lista.map((a) => a.dado);
  const catalogo = criarCatalogo(
    recortarAcervo(dados(unidades), dados(dispositivos), {
      demonstracao: true,
      mapas: dados(mapas),
      institutos: dados(institutos),
      laboratorios: dados(laboratorios),
    }),
  );
  assert.deepEqual(
    catalogo.laboratoriosDoInstituto("civil.sucessoes").map((l) => l.modelo),
    ["partilha-conjugal", "legitima", "enquadramento", "linha-do-tempo"],
    "a ordem do acervo decide qual abre primeiro",
  );
  assert.deepEqual(catalogo.laboratoriosDoInstituto("outro"), []);
  const pasta = (caminho) =>
    readdirSync(caminho, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory()
        ? pasta(join(caminho, e.name))
        : e.name.endsWith(".js")
          ? [join(caminho, e.name)]
          : [],
    );
  for (const arquivo of pasta("src")) {
    // A migração do progresso da versão 1 cita unidades antigas por ID.
    if (arquivo.endsWith("migracao.js")) continue;
    const fonte = readFileSync(arquivo, "utf8");
    for (const { dado } of [...laboratorios, ...institutos])
      assert.ok(!fonte.includes(dado.id), arquivo + " cita " + dado.id);
    // Os motores conhecem o modelo, nunca o ramo nem o instituto.
    if (arquivo.includes("dominio/laboratorios"))
      assert.ok(
        !/sucess|civil|Código Civil/i.test(fonte.replace(/\/\/.*$/gm, "")),
        arquivo,
      );
  }
});

// R07: o laboratório no padrão do protótipo, sem "Arriscar antes de ver".
test("R07: seletor em blocos, contador − +, Ocultar valores para prever e Por quê?", async () => {
  const { laboratorioHtml, estadoInicialDoLaboratorio } =
    await import("../src/interface/laboratorio.js");
  const { unidades, dispositivos, mapas, institutos, laboratorios } =
    acervoReal();
  const dados = (lista) => lista.map((a) => a.dado);
  const catalogo = criarCatalogo(
    recortarAcervo(dados(unidades), dados(dispositivos), {
      demonstracao: true,
      mapas: dados(mapas),
      institutos: dados(institutos),
      laboratorios: dados(laboratorios),
    }),
  );
  const labs = catalogo.laboratoriosDoInstituto("civil.sucessoes");
  const lab = labs[0];
  const tela = (estado) =>
    laboratorioHtml(catalogo, labs, lab.id, new Map([[lab.id, estado]]));
  const inicial = estadoInicialDoLaboratorio(lab);
  const html = tela(inicial);
  assert.match(html, /class="lab-escolha" role="group"/);
  assert.doesNotMatch(
    html,
    /lei-lentes|Arriscar antes de ver|data-lab-palpite/,
  );
  // O campo inteiro no mínimo desativa o "−" e mantém o "+".
  const contador = (id) =>
    html.match(new RegExp(`data-a="lab-menos/${id}"[^>]*>`))[0];
  assert.match(contador("filhosProprios"), /disabled/);
  assert.doesNotMatch(contador("filhosComuns"), /disabled/);
  assert.match(html, /data-a="lab-mais\/pais"/);
  // Um bloco "Por quê?" só, sem repetir regra, no lugar do fundamento por linha.
  assert.equal(html.match(/data-lab-porque/g).length, 1);
  assert.doesNotMatch(html, /Ver fundamento|data-lab-fundamento/);
  const regras = [...html.matchAll(/data-regra="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(regras.length > 0);
  assert.equal(new Set(regras).size, regras.length);
  assert.match(html, /aria-pressed="false">Ocultar valores para prever</);
  assert.match(html, /R\$/);
  const oculto = tela({ ...inicial, ocultar: true });
  assert.match(oculto, /aria-pressed="true">Mostrar valores</);
  assert.doesNotMatch(oculto, /class="lab-valor[^"]*">R\$/);
  assert.match(oculto, /valor oculto/);
});
