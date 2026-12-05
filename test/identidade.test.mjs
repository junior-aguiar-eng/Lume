import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Lê os tokens do sistema visual (seção 6.3 do plano) direto do CSS, para
// que uma troca de cor que derrube o contraste falhe antes da integração.
const css = readFileSync(
  new URL("../src/interface/base.css", import.meta.url),
  "utf8",
);
const raiz = css.slice(
  css.indexOf(":root {"),
  css.indexOf("}", css.indexOf(":root {")),
);
const tokens = new Map();
for (const [, nome, valor] of raiz.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g))
  tokens.set(nome, valor.trim());

function cor(nome, tema) {
  const valor = tokens.get(nome);
  assert.ok(valor, "token ausente: --" + nome);
  const referencia = valor.match(/^var\(--([a-z0-9-]+)\)$/);
  if (referencia) return cor(referencia[1], tema);
  const par = valor.match(
    /^light-dark\((#[0-9a-f]{3,6}),\s*(#[0-9a-f]{3,6})\)$/i,
  );
  assert.ok(par, "token sem par claro e escuro: --" + nome);
  const hex = par[tema === "claro" ? 1 : 2];
  return hex.length === 4
    ? "#" + [...hex.slice(1)].map((c) => c + c).join("")
    : hex;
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

const texto = [
  ["texto", "fundo"],
  ["texto", "suave"],
  ["secundario", "fundo"],
  ["secundario", "superficie"],
  ["secundario", "suave"],
  ["sobre-principal", "principal"],
  ["sobre-principal", "principal-forte"],
  ["foco", "fundo"],
  ["erro", "fundo"],
  ["erro", "erro-fundo"],
  ["atencao", "atencao-fundo"],
  ["acerto", "acerto-fundo"],
  ...["cc", "cpc", "cf", "cp", "cdc"].map((d) => [d, "superficie"]),
  ...["regra", "excecao", "prazo", "quem"].map((g) => ["texto", "grifo-" + g]),
];

for (const tema of ["claro", "escuro"])
  test(`contraste de texto de ao menos 4,5:1 no tema ${tema}`, () => {
    for (const [frente, fundo] of texto) {
      const razao = contraste(cor(frente, tema), cor(fundo, tema));
      assert.ok(
        razao >= 4.5,
        `--${frente} sobre --${fundo}: ${razao.toFixed(2)}:1`,
      );
    }
    // Bordas de controle são componentes de interface: 3:1.
    assert.ok(contraste(cor("borda-controle", tema), cor("fundo", tema)) >= 3);
  });

test("a base clara segue os valores da seção 6.3", () => {
  const claro = (nome) => cor(nome, "claro").toLowerCase();
  assert.deepEqual(
    ["fundo", "suave", "texto", "secundario", "borda", "principal"].map(claro),
    ["#ffffff", "#f6f7f9", "#1b1f24", "#59606c", "#e3e6eb", "#1b1f24"],
  );
  assert.deepEqual(["cc", "cpc", "cf", "cp", "cdc"].map(claro), [
    "#3d4f8f",
    "#a85a36",
    "#3f7d5c",
    "#8e3b55",
    "#8a7430",
  ]);
});
