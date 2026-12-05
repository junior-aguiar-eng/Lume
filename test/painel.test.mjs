import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import { Rating } from "ts-fsrs";
import { criarCatalogo, recortarAcervo } from "../src/dados/catalogo.js";
import { migrarLegado } from "../src/dados/migracao.js";
import {
  cargaUnificada,
  desempenhoPorTipo,
  integracaoPorInstituto,
  mapaDoValeMecum,
  passoAtivo,
  trilhaDoMetodo,
  unidadesDoAcervo,
} from "../src/dominio/painel.js";
import { avaliar } from "../src/dominio/revisao.js";
import { avaliarArtigo } from "../src/dominio/revisao-artigos.js";
import { avaliarCaso, casosIntegrados } from "../src/dominio/revisao-casos.js";
import { tela } from "../src/interface/telas.js";

const ler = (padrao) =>
  globSync(padrao).map((f) => JSON.parse(readFileSync(f, "utf8")));
const versaoTexto = "c".repeat(64);
const mapas = ler("acervo/mapas/*.json").map((m) => {
  for (const caso of m.casos)
    caso.versao = createHash("sha256")
      .update(JSON.stringify({ fatos: caso.fatos, quesitos: caso.quesitos }))
      .digest("hex");
  return m;
});
const catalogo = criarCatalogo(
  recortarAcervo(
    ler("acervo/*/*/*.json"),
    ler("acervo/dispositivos/*.json").map((d) => ({ ...d, versaoTexto })),
    { demonstracao: true, data: "2026-12-05", mapas },
  ),
);
const agora = new Date("2026-12-05T12:00:00Z");
const dias = (n) => new Date(+agora + n * 864e5);
const vazio = () => migrarLegado(undefined);

test("histórico vazio: a trilha traz denominadores e nenhuma medida fictícia", () => {
  const db = vazio();
  const trilha = trilhaDoMetodo(db, catalogo, agora, 0);
  assert.deepEqual(
    trilha.map((p) => p.id),
    ["ler", "recordar", "aplicar", "revisar"],
  );
  for (const p of trilha.slice(0, 3)) {
    assert.equal(p.valor, 0);
    assert.ok(p.total > 0, p.id);
  }
  assert.equal(trilha[3].alerta, false);
  assert.equal(passoAtivo(trilha), "ler");
  const carga = cargaUnificada(db, catalogo, agora, 7);
  assert.equal(carga.total, 0);
  assert.equal(carga.dias.length, 7);
  const t = desempenhoPorTipo(db);
  assert.ok(Object.values(t).every((x) => x.total === 0));
  assert.equal(integracaoPorInstituto(db, catalogo, agora)[0].fraca, undefined);
});

test("a trilha conta perguntas, casos e o que está vencido; a revisão vencida tem prioridade", async () => {
  const db = vazio();
  const [p] = catalogo.perguntas;
  db.cards[p.id] = (await avaliar(undefined, Rating.Good, dias(-5))).card;
  const item = casosIntegrados(catalogo)[0];
  await avaliarCaso(db, item, "errei", dias(-3));
  const trilha = trilhaDoMetodo(db, catalogo, agora, 2);
  assert.equal(trilha[1].valor, 1);
  assert.equal(trilha[2].valor, 1);
  assert.equal(trilha[3].valor, 2);
  assert.equal(trilha[3].alerta, true);
  assert.equal(passoAtivo(trilha), "revisar");
});

test("a carga soma perguntas, artigos e casos por dia local e separa o que venceu", async () => {
  const db = vazio();
  const [p, q] = catalogo.perguntas;
  db.cards[p.id] = (await avaliar(undefined, Rating.Good, dias(-5))).card;
  db.cards[q.id] = (await avaliar(undefined, Rating.Easy, agora)).card;
  const d = catalogo.artigo("CC", "1.817");
  assert.ok(await avaliarArtigo(db, d, "entendi", agora));
  await avaliarCaso(db, casosIntegrados(catalogo)[0], "acertei", agora);
  const carga = cargaUnificada(db, catalogo, agora, 14);
  const vencidos = [p, q].filter((x) => db.cards[x.id].dueAt <= agora).length;
  assert.equal(carga.atrasados.perguntas, vencidos);
  const futuros = carga.dias.reduce((s, x) => s + x.total, 0);
  assert.equal(carga.total, carga.atrasados.total + futuros);
  assert.ok(carga.dias.some((x) => x.artigos > 0 || x.total > 0));
  assert.ok(carga.dias.some((x) => x.casos > 0));
  assert.equal(
    carga.maximo,
    Math.max(1, carga.atrasados.total, ...carga.dias.map((x) => x.total)),
  );
});

test("o desempenho separa perguntas, artigos relidos e casos", async () => {
  const db = vazio();
  const d = catalogo.artigo("CC", "1.817");
  await avaliarArtigo(db, d, "revisar", dias(-9));
  await avaliarArtigo(db, d, "entendi", dias(-1));
  await avaliarCaso(db, casosIntegrados(catalogo)[0], "errei", agora);
  const t = desempenhoPorTipo(db);
  assert.deepEqual(t.artigos, { acertos: 1, total: 2 });
  assert.deepEqual(t.casos, { acertos: 0, total: 1 });
  assert.deepEqual(t.perguntas, { acertos: 0, total: 0 });
});

test("o mapa do vade-mécum cobre todo artigo cadastrado, por diploma e estado", async () => {
  const db = vazio();
  const d = catalogo.artigo("CC", "1.817");
  const [p] = catalogo.perguntasDoArtigo(d);
  db.cards[p.id] = (await avaliar(undefined, Rating.Good, dias(-5))).card;
  const grupos = mapaDoValeMecum(db, catalogo, agora);
  const total = grupos.reduce((s, g) => s + g.artigos.length, 0);
  assert.equal(total, catalogo.artigos.length);
  for (const g of grupos)
    assert.equal(
      Object.values(g.contagem).reduce((s, n) => s + n, 0),
      g.artigos.length,
    );
  const cc = grupos.find((g) => g.sigla === "CC");
  assert.equal(cc.artigos.find((a) => a.artigo === d).estado, "para revisar");
});

test("as unidades de estudo trazem diplomas, extensão e o mapa do instituto", () => {
  const unidades = unidadesDoAcervo(vazio(), catalogo, agora);
  assert.equal(unidades.length, catalogo.unidades.length);
  assert.ok(unidades.every((u) => u.siglas.length && !u.concluida));
  const [i] = integracaoPorInstituto(vazio(), catalogo, agora);
  assert.equal(catalogo.mapaDaUnidade(i.unidade), i.mapa);
  assert.equal(i.total, 8);
});

const contexto = (extra = {}) => ({
  catalogo,
  demonstracao: true,
  perguntas: catalogo.perguntas,
  now: agora,
  ...extra,
});

test("Hoje, Revisar e Progresso abrem com o hero em trilha, sem números fictícios", () => {
  const db = vazio();
  for (const [area, ctx] of [
    ["Hoje", contexto({ primeiroAcesso: true })],
    ["Revisar", contexto()],
    ["Progresso", contexto({ copia: { persistencia: "indisponivel" } })],
  ]) {
    const saida = tela(db, area, ctx);
    assert.match(saida, /class="pagina-cabecalho pagina-hero"/, area);
    assert.match(
      saida,
      /<ol class="hero-trilha" aria-label="Trilha do método">/,
    );
    assert.equal(saida.match(/class="hero-no/g).length, 4, area);
    if (area !== "Progresso") assert.doesNotMatch(saida, /\d\s*%/, area);
  }
  const hoje = tela(db, "Hoje", contexto({ primeiroAcesso: true }));
  assert.match(hoje, /Próximos 7 dias/);
  assert.match(hoje, /Ainda não há revisões agendadas/);
  assert.match(hoje, /Unidades de estudo/);
  const progresso = tela(
    db,
    "Progresso",
    contexto({ copia: { persistencia: "indisponivel" } }),
  );
  assert.match(progresso, /Mapa do vade-mécum/);
  assert.match(
    progresso,
    /Ainda sem avaliações para comparar os tipos de item/,
  );
  assert.match(progresso, /Nenhuma etapa iniciada/);
  assert.match(progresso, /Próximos 14 dias/);
});

test("a etapa fraca aparece em Hoje só depois de estudar um lado do mapa", async () => {
  const db = vazio();
  assert.doesNotMatch(
    tela(db, "Hoje", contexto({ primeiroAcesso: true })),
    /Etapa para reforçar/,
  );
  const d = catalogo.artigo("CC", "1.813");
  for (const p of catalogo.perguntasDoArtigo(d))
    db.cards[p.id] = (await avaliar(undefined, Rating.Easy, dias(-3))).card;
  const saida = tela(
    db,
    "Hoje",
    contexto({ filaDoDia: [], proxima: undefined }),
  );
  assert.match(saida, /Etapa para reforçar/);
  assert.match(saida, /data-lente="instituto"/);
});
