import test from "node:test";
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { Rating } from "ts-fsrs";
import { criarCatalogo, recortarAcervo } from "../src/dados/catalogo.js";
import { migrarLegado } from "../src/dados/migracao.js";
import {
  avaliar,
  definirRetencaoAlvo,
  retencaoAlvo,
  retencaoPadrao,
} from "../src/dominio/revisao.js";
import { html } from "../src/interface/elementos.js";
import { caderno } from "../src/interface/caderno.js";
import { degustacaoHtml } from "../src/interface/degustacao.js";
import { comandos, filtrar } from "../src/interface/paleta.js";
import { tela } from "../src/interface/telas.js";

const ler = (padrao) =>
  globSync(padrao).map((f) => JSON.parse(readFileSync(f, "utf8")));
const catalogo = criarCatalogo(
  recortarAcervo(
    ler("acervo/*/*/*.json"),
    ler("acervo/dispositivos/*.json").map((d) => ({
      ...d,
      versaoTexto: "d".repeat(64),
    })),
    { demonstracao: true, data: "2026-12-05" },
  ),
);
const agora = new Date("2026-12-05T12:00:00Z");

test("a retenção-alvo fica entre 85% e 95%, vale para as próximas avaliações e preserva o histórico", async () => {
  assert.equal(retencaoAlvo(), retencaoPadrao);
  assert.equal(await definirRetencaoAlvo(0.8), false);
  assert.equal(await definirRetencaoAlvo(0.99), false);
  assert.equal(await definirRetencaoAlvo(Number.NaN), false);
  assert.equal(retencaoAlvo(), retencaoPadrao);
  const duasVezes = async () => {
    const primeira = await avaliar(null, Rating.Good, agora);
    const segunda = await avaliar(
      primeira.card,
      Rating.Good,
      primeira.card.dueAt,
    );
    return { primeira, segunda };
  };
  const padrao = await duasVezes();
  try {
    assert.equal(await definirRetencaoAlvo(0.95), true);
    const alta = await duasVezes();
    assert.equal(await definirRetencaoAlvo(0.85), true);
    const baixa = await duasVezes();
    // Retenção maior pede revisão mais cedo; menor, mais tarde.
    assert.ok(
      alta.segunda.card.scheduledDays < padrao.segunda.card.scheduledDays,
    );
    assert.ok(
      baixa.segunda.card.scheduledDays > padrao.segunda.card.scheduledDays,
    );
    // Cada avaliação guarda os parâmetros com que foi calculada.
    assert.equal(padrao.primeira.motor.parametros.desiredRetention[3], 0.9);
    assert.equal(alta.primeira.motor.parametros.desiredRetention[3], 0.95);
    assert.equal(baixa.primeira.motor.parametros.desiredRetention[3], 0.85);
    assert.equal(padrao.primeira.motor.parametros.desiredRetention[3], 0.9);
  } finally {
    await definirRetencaoAlvo(retencaoPadrao);
  }
  assert.equal(retencaoAlvo(), retencaoPadrao);
});

test("a paleta lista áreas, unidades, diplomas e a revisão só quando há o que revisar", () => {
  const itens = comandos(catalogo, 2);
  const rotulos = itens.map((i) => i.rotulo);
  assert.ok(rotulos.includes("Ir para Progresso"));
  assert.ok(rotulos.some((r) => r.startsWith("Iniciar revisões · 2 itens")));
  assert.ok(rotulos.some((r) => r.startsWith("Abrir diploma · Código Civil")));
  assert.equal(
    itens.filter((i) => i.acao?.startsWith("selecionar/")).length,
    catalogo.unidades.length,
  );
  assert.ok(
    !comandos(catalogo, 0).some((i) => i.acao === "revisar"),
    "sem fila, sem atalho de revisão",
  );
  // Busca sem acento e por vários termos.
  const achados = filtrar(itens, "renuncia heranca");
  assert.ok(achados.length >= 1);
  assert.ok(achados.every((i) => i.acao.startsWith("selecionar/")));
  assert.deepEqual(filtrar(itens, "zzz"), []);
});

test("o caderno da unidade é um documento completo, com texto legal e gabarito", () => {
  const unidade = catalogo.unidades[0];
  const doc = caderno(unidade, catalogo.dispositivos);
  assert.match(doc, /^<!doctype html>/);
  assert.ok(doc.includes(unidade.titulo.replaceAll("&", "&amp;")));
  assert.match(doc, /Texto legal integral/);
  assert.match(doc, /Gabarito/);
  assert.match(doc, /@media print/);
});

test("a unidade oferece imprimir e baixar o caderno", () => {
  const pagina = tela(migrarLegado(undefined), "Lei", {
    catalogo,
    demonstracao: true,
    perguntas: catalogo.perguntas,
    now: agora,
    selecao: catalogo.unidades[0].id,
  });
  assert.match(pagina, /data-a="caderno\/imprimir"/);
  assert.match(pagina, /data-a="caderno\/baixar"/);
});

test("a degustação percorre pergunta, resposta e resultado sem tocar no banco", () => {
  const db = migrarLegado(undefined);
  const copia = JSON.stringify(db);
  const p = catalogo.perguntas[0];
  const passo = (estado) =>
    degustacaoHtml(p, catalogo.dispositivos, estado, agora);
  const a = passo({ etapa: "pergunta" });
  assert.match(a, /nada do que você marcar aqui é salvo/);
  assert.ok(!a.includes(p.resposta));
  const b = passo({ etapa: "resposta" });
  assert.ok(b.includes(html(p.resposta)));
  assert.equal(b.match(/data-a="degustar\/nota"/g).length, 4);
  const c = passo({ etapa: "fim", nota: Rating.Good });
  assert.match(c, /voltaria em/);
  assert.match(c, /Nada foi salvo/);
  assert.equal(degustacaoHtml(undefined, catalogo.dispositivos, {}, agora), "");
  assert.equal(JSON.stringify(db), copia);
});

test("o primeiro acesso mostra a degustação em Hoje; com histórico, ela some", async () => {
  const contexto = {
    catalogo,
    demonstracao: true,
    perguntas: catalogo.perguntas,
    now: agora,
  };
  const db = migrarLegado(undefined);
  assert.match(
    tela(db, "Hoje", { ...contexto, primeiroAcesso: true }),
    /data-degustacao/,
  );
  assert.doesNotMatch(
    tela(db, "Hoje", { ...contexto, primeiroAcesso: false }),
    /data-degustacao/,
  );
});
