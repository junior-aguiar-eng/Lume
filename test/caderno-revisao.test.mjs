import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { html } from "../src/interface/elementos.js";

const raiz = join(import.meta.dirname, "..");
const script = join(raiz, "scripts/caderno-revisao.mjs");
const ler = (caminho) => JSON.parse(readFileSync(join(raiz, caminho), "utf8"));
const dispositivo = (id) => ler("acervo/dispositivos/" + id + ".json");
const gerar = (id) =>
  execFileSync(process.execPath, [script, id], { encoding: "utf8" });

test("caderno F09 traz o texto integral em cada seção e no próprio gabarito", () => {
  const u = ler("acervo/civil/sucessoes/indignidade.json");
  const pagina = gerar(u.id);
  function contemIntegral(bloco, id) {
    const d = dispositivo(id);
    assert.ok(
      bloco.includes("<blockquote>" + html(d.texto) + "</blockquote>"),
      d.ref,
    );
    assert.ok(bloco.includes('href="' + html(d.url) + '"'), d.url);
  }

  for (const secao of u.secoes) {
    const inicio = pagina.indexOf('data-secao="' + secao.id + '"');
    assert.notEqual(inicio, -1, secao.id);
    const leitura = pagina.slice(
      inicio,
      pagina.indexOf("<h3>Conexão normativa", inicio),
    );
    assert.ok(!leitura.includes("<details"), secao.titulo);
    assert.ok(leitura.includes(html(secao.orientacao)));
    for (const { id, papel } of secao.referencias) {
      contemIntegral(leitura, id);
      assert.ok(leitura.includes(html(papel)));
    }
  }

  const esperados = new Map(u.perguntas.map((p) => [p.id, p]));
  for (const caso of u.casos)
    for (const [i, item] of caso.quesitos.entries())
      esperados.set(caso.id + "/" + (i + 1), item);
  const blocos = [
    ...pagina.matchAll(
      /data-(?:pergunta|quesito)="([^"]+)">([\s\S]*?)<\/article>/g,
    ),
  ];
  assert.equal(blocos.length, esperados.size);
  for (const [, id, bloco] of blocos) {
    const item = esperados.get(id);
    assert.ok(item, id);
    assert.ok(bloco.includes(html(item.resposta)));
    const fundamentos = bloco.match(/<details open>([\s\S]*?)<\/details>/)?.[1];
    assert.ok(fundamentos, id);
    for (const fonte of item.fontes) contemIntegral(fundamentos, fonte);
    esperados.delete(id);
  }
  assert.equal(esperados.size, 0);
});

test("o caderno distingue o artigo integral do recorte e da síntese editorial", () => {
  const recorte = dispositivo("cpc.616.v1");
  const piloto = gerar("civil.sucessoes.aceitacao-renuncia");
  for (const [rotulo, texto] of [
    ["Recorte do texto legal", recorte.texto],
    ["Texto legal integral", recorte.contexto],
  ])
    assert.ok(
      piloto.includes(
        `<p>${rotulo}</p><blockquote>${html(texto)}</blockquote>`,
      ),
    );

  const amostra = gerar("civil.sucessoes.credores");
  const sintese = dispositivo("cpc.616.vi.amostra-v1");
  for (const [rotulo, texto] of [
    ["Síntese editorial", sintese.texto],
    ["Recorte do texto legal", recorte.texto],
    ["Texto legal integral", recorte.contexto],
  ])
    assert.ok(
      amostra.includes(
        `<p>${rotulo}</p><blockquote>${html(texto)}</blockquote>`,
      ),
    );
});
