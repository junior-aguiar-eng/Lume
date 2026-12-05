import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

// Lê os tokens do sistema visual (seção 6.3 do plano) direto do CSS, para
// que uma troca de cor que derrube o contraste falhe antes da integração.
const baseCss = readFileSync(
  new URL("../src/interface/base.css", import.meta.url),
  "utf8",
);
const cadernoScript = readFileSync(
  new URL("../scripts/caderno-revisao.mjs", import.meta.url),
  "utf8",
);
const indexHtml = readFileSync(
  new URL("../index.html", import.meta.url),
  "utf8",
);

function extrairBloco(texto, seletor) {
  const inicio = texto.indexOf(seletor);
  assert.ok(inicio >= 0, "bloco ausente: " + seletor);
  const abre = texto.indexOf("{", inicio);
  let nivel = 1;
  let i = abre + 1;
  while (i < texto.length && nivel > 0) {
    if (texto[i] === "{") nivel++;
    else if (texto[i] === "}") nivel--;
    i++;
  }
  assert.equal(nivel, 0, "bloco mal formado: " + seletor);
  return texto.slice(abre + 1, i - 1);
}

function extrairTokens(bloco) {
  const mapa = new Map();
  for (const [, nome, valor] of bloco.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g))
    mapa.set(nome, valor.trim());
  return mapa;
}

const tokensClaros = extrairTokens(extrairBloco(baseCss, ":root {"));
const blocoMediaEscuro = extrairBloco(
  baseCss,
  "@media (prefers-color-scheme: dark)",
);
const tokensMediaEscuro = extrairTokens(
  extrairBloco(blocoMediaEscuro, ':root:not([data-tema="claro"])'),
);
const tokensEscuros = extrairTokens(
  extrairBloco(baseCss, ':root[data-tema="escuro"]'),
);

function cor(nome, tema) {
  const mapa = tema === "claro" ? tokensClaros : tokensEscuros;
  const valor = mapa.get(nome) ?? tokensClaros.get(nome);
  assert.ok(valor, `token ausente (${tema}): --${nome}`);
  const referencia = valor.match(/^var\(--([a-z0-9-]+)\)$/);
  if (referencia) return cor(referencia[1], tema);
  const match = valor.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  assert.ok(
    match,
    `token sem hexadecimal explícito (${tema}): --${nome} = ${valor}`,
  );
  return match[1].length === 3
    ? "#" + [...match[1]].map((c) => c + c).join("")
    : valor;
}

function luminancia(hex) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

const paresDeTexto = [
  ["texto", "fundo"],
  ["texto", "superficie"],
  ["texto", "suave"],
  ["secundario", "fundo"],
  ["secundario", "superficie"],
  ["secundario", "suave"],
  ["principal", "fundo"],
  ["principal", "superficie"],
  ["principal", "suave"],
  ["principal-forte", "fundo"],
  ["principal-forte", "superficie"],
  ["principal-forte", "suave"],
  ["sobre-principal", "principal"],
  ["sobre-principal", "principal-forte"],
  ["sobre-principal", "acento-lume"],
  ["acento-lume", "fundo"],
  ["acento-lume", "superficie"],
  ["acento-lume", "suave"],
  ["acento-lume", "acento-lume-fundo"],
  ["foco", "fundo"],
  ["foco", "superficie"],
  ["erro", "fundo"],
  ["erro", "superficie"],
  ["erro", "erro-fundo"],
  ["atencao", "fundo"],
  ["atencao", "superficie"],
  ["atencao", "atencao-fundo"],
  ["acerto", "fundo"],
  ["acerto", "superficie"],
  ["acerto", "acerto-fundo"],
  // Texto dos nós dos mapas de conexões, sobre cada estado de estudo.
  ["texto", "atencao-fundo"],
  ["texto", "acerto-fundo"],
  ...["cc", "cpc", "cf", "cp", "cdc"].flatMap((d) => [
    [d, "superficie"],
    [d, "suave"],
  ]),
  ...["regra", "excecao", "prazo", "quem"].map((g) => ["texto", "grifo-" + g]),
];

test("sistema visual não usa light-dark() e mantém paridade entre prefers-color-scheme e data-tema", () => {
  assert.equal(baseCss.includes("light-dark("), false);
  assert.equal(cadernoScript.includes("light-dark("), false);
  assert.deepEqual([...tokensMediaEscuro], [...tokensEscuros]);
  assert.match(indexHtml, /href="\.\/licencas\/inter-OFL\.txt"/);
  assert.match(indexHtml, /href="\.\/licencas\/source-serif-4-OFL\.txt"/);
  assert.ok(
    existsSync(new URL("../public/licencas/inter-OFL.txt", import.meta.url)),
  );
  assert.ok(
    existsSync(
      new URL("../public/licencas/source-serif-4-OFL.txt", import.meta.url),
    ),
  );
});

for (const tema of ["claro", "escuro"])
  test(`contraste de texto de ao menos 4,5:1 e bordas de 3:1 no tema ${tema}`, () => {
    for (const [frente, fundo] of paresDeTexto) {
      const razao = contraste(cor(frente, tema), cor(fundo, tema));
      assert.ok(
        razao >= 4.5,
        `--${frente} sobre --${fundo}: ${razao.toFixed(2)}:1`,
      );
    }
    // Bordas de controle são componentes de interface: mínimo 3:1 sobre os fundos da interface.
    for (const fundo of ["fundo", "superficie", "suave"]) {
      const razao = contraste(cor("borda-controle", tema), cor(fundo, tema));
      assert.ok(
        razao >= 3,
        `--borda-controle sobre --${fundo}: ${razao.toFixed(2)}:1`,
      );
    }
  });

test("a base clara e escura seguem os valores da seção 6.3 (referência DOD Estudos)", () => {
  const claro = (nome) => cor(nome, "claro").toLowerCase();
  const escuro = (nome) => cor(nome, "escuro").toLowerCase();
  assert.deepEqual(
    [
      "fundo",
      "superficie",
      "suave",
      "texto",
      "secundario",
      "borda",
      "borda-controle",
      "principal",
      "principal-forte",
      "sobre-principal",
      "acento-lume",
      "acento-lume-fundo",
    ].map(claro),
    [
      "#f7f5f3",
      "#ffffff",
      "#fbf1ed",
      "#25262b",
      "#62666f",
      "#ebe6e2",
      "#8a8683",
      "#c9281c",
      "#a91f15",
      "#ffffff",
      "#c9281c",
      "#fdeae6",
    ],
  );
  assert.deepEqual(["cc", "cpc", "cf", "cp", "cdc"].map(claro), [
    "#3d4f8f",
    "#a3532f",
    "#2f6e4d",
    "#8c2d52",
    "#7a5e14",
  ]);
  assert.deepEqual(
    [
      "fundo",
      "superficie",
      "suave",
      "texto",
      "secundario",
      "borda",
      "borda-controle",
      "principal",
      "principal-forte",
      "sobre-principal",
      "acento-lume",
      "acento-lume-fundo",
    ].map(escuro),
    [
      "#141211",
      "#1c1a19",
      "#262120",
      "#f4efed",
      "#b0a8a5",
      "#322c2a",
      "#7a7370",
      "#ff8a78",
      "#ffa89b",
      "#2a0d08",
      "#ff9d8d",
      "#35201c",
    ],
  );
  assert.deepEqual(["cc", "cpc", "cf", "cp", "cdc"].map(escuro), [
    "#a9b8ec",
    "#f0a27c",
    "#7ccfa6",
    "#f099b8",
    "#e2c670",
  ]);
});
