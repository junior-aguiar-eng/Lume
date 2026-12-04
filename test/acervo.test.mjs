import test from "node:test";
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
function validar(unidades) {
  const ids = new Set();
  function id(v) {
    assert.match(v, /^[a-z0-9.-]+$/);
    assert.ok(!ids.has(v), "ID repetido: " + v);
    ids.add(v);
  }
  function texto(v) {
    assert.ok(
      typeof v === "string" && v.trim() && !v.includes("<"),
      "Campo vazio ou marcação indevida",
    );
  }
  assert.ok(unidades.length);
  for (const u of unidades) {
    id(u.id);
    texto(u.titulo);
    assert.ok(["amostra", "conferido"].includes(u.situacao));
    if (u.situacao === "conferido") {
      assert.match(u.conferidoEm, /^\d{4}-\d{2}-\d{2}$/);
      assert.equal(
        new Date(u.conferidoEm).toISOString().slice(0, 10),
        u.conferidoEm,
      );
    }
    for (const n of Object.values(u.normas)) {
      texto(n.ref);
      texto(n.texto);
      texto(n.url);
      const url = new URL(n.url);
      assert.ok(
        url.protocol === "https:" && !/["\s]/.test(n.url),
        "URL inválida",
      );
    }
    assert.ok(Array.isArray(u.perguntas) && u.perguntas.length);
    for (const p of u.perguntas) id(p.id);
    for (const item of [...u.perguntas, u.caso]) {
      texto(item.texto);
      texto(item.resposta);
      assert.ok(Array.isArray(item.fontes) && item.fontes.length);
      for (const ref of item.fontes)
        assert.ok(Object.hasOwn(u.normas, ref), "Referência ausente: " + ref);
    }
  }
}
const unidades = globSync("acervo/**/*.json").map((f) =>
  JSON.parse(readFileSync(f, "utf8")),
);
test("integridade de todo o acervo", () => validar(unidades));
test("recusa identificadores duplicados", () =>
  assert.throws(() => validar([...unidades, unidades[0]]), /ID repetido/));
test("recusa remissão inexistente", () => {
  const u = structuredClone(unidades[0]);
  u.caso.fontes = ["ausente"];
  assert.throws(() => validar([u]), /Referência ausente/);
});
