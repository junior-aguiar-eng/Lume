import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import test from "node:test";
import { Rating } from "ts-fsrs";
import { criarCatalogo } from "../src/dados/catalogo.js";
import {
  avaliar,
  desfazerAvaliacao,
  ehPontoCritico,
  limiteDeLapsos,
  previsoes,
} from "../src/dominio/revisao.js";
import {
  avaliarArtigo,
  chaveDoArtigo,
} from "../src/dominio/revisao-artigos.js";
import { avaliarCaso, chaveDoCaso } from "../src/dominio/revisao-casos.js";
import {
  avaliarContraste,
  chaveDoContraste,
} from "../src/dominio/revisao-contrastes.js";
import {
  agir,
  desfazerUltimaAvaliacao,
  prepararDesfazerRevisao,
} from "../src/dominio/sessao.js";
import {
  dataAlvoValida,
  pontosCriticos,
  projecaoAteDataAlvo,
} from "../src/dominio/painel.js";
import { cadernoDePontosCriticos } from "../src/interface/caderno.js";
import { painelProgresso } from "../src/interface/progresso.js";
import { revisarSessao } from "../src/interface/tela-revisar.js";

const ler = (caminho) =>
  JSON.parse(readFileSync(new URL(caminho, import.meta.url), "utf8"));
const lerGlob = (padrao) =>
  globSync(padrao).map((f) => JSON.parse(readFileSync(f, "utf8")));
const hash = (valor) =>
  createHash("sha256").update(JSON.stringify(valor)).digest("hex");

const mapaSucessoes = ler("../acervo/mapas/civil.sucessoes.mapa.json");
for (const caso of mapaSucessoes.casos) caso.versao = hash(caso);
for (const c of mapaSucessoes.contrastes ?? []) c.versao = hash(c);

const unidades = lerGlob("acervo/*/*/*.json");
const dispositivos = lerGlob("acervo/dispositivos/*.json");
for (const d of dispositivos) d.versaoTexto ??= hash(d.texto);
const catalogo = criarCatalogo({
  unidades,
  dispositivos,
  mapas: [mapaSucessoes],
});

const vazio = () => ({
  versao: 2,
  cards: {},
  historico: [],
  casos: [],
  revisoesArtigos: {},
  revisoesCasos: {},
  revisoesContrastes: {},
  cobertura: {},
  grifos: [],
  sessao: null,
  pausa: null,
  sessoesGuardadas: [],
  preferencias: { retencaoAlvo: 0.9 },
});

const semEmojis = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

test("E07: fuzzing determinístico do ts-fsrs v6 evita avalanches e mantém previsoes idêntico a avaliar", async () => {
  const t0 = new Date("2026-12-01T12:00:00Z");
  const t1 = new Date("2026-12-12T12:00:00Z");
  const diasDeVencimento = new Set();

  for (let i = 0; i < 20; i++) {
    const primeiro = await avaliar(null, Rating.Good, t0);
    assert.equal(primeiro.motor.parametros.enableFuzz, true);
    const previsto = previsoes(primeiro.card, t1).get(Rating.Good);
    const segundo = await avaliar(
      structuredClone(primeiro.card),
      Rating.Good,
      t1,
    );
    const repetido = await avaliar(
      structuredClone(primeiro.card),
      Rating.Good,
      t1,
    );
    // Mesmo cartão no mesmo instante -> resultado determinístico e igual à previsão.
    assert.equal(+segundo.card.dueAt, +previsto);
    assert.equal(+segundo.card.dueAt, +repetido.card.dueAt);
    diasDeVencimento.add(segundo.card.dueAt.toISOString().slice(0, 10));
  }
  // 20 cartões diferentes estudados juntos se espalham por mais de um dia.
  assert.ok(diasDeVencimento.size > 1);
});

test("V09 (E07): desfazerUltimaAvaliacao reverte cartão, evento e posição na rodada para pergunta, artigo, caso e contraste", async () => {
  const t0 = new Date("2026-12-01T12:00:00Z");
  const t1 = new Date("2026-12-10T12:00:00Z");
  const p = catalogo.perguntas[0];
  const d = catalogo.dispositivos.get("cc.1784.v1");
  const casoItem = { mapa: mapaSucessoes, caso: mapaSucessoes.casos[0] };
  const contrasteItem = {
    mapa: mapaSucessoes,
    contraste: mapaSucessoes.contrastes[0],
  };

  const db = vazio();
  const r0 = await avaliar(null, Rating.Good, t0);
  db.cards[p.id] = r0.card;
  db.historico.push({
    idEvento: "ev-0",
    id: p.id,
    perguntaId: p.id,
    revisao: false,
    data: t0,
    registro: r0.revlog,
    motor: r0.motor,
  });
  await avaliarArtigo(db, d, "entendi", t0);
  await avaliarCaso(db, casoItem, "acertei", t0);
  await avaliarContraste(db, contrasteItem, "acertei", t0);

  // Força vencimento de todos em t1.
  db.cards[p.id].dueAt = t1;
  const chaveArt = chaveDoArtigo(d);
  const chaveCaso = chaveDoCaso(casoItem.caso);
  const chaveCont = chaveDoContraste(contrasteItem.contraste);
  db.revisoesArtigos[chaveArt].card.dueAt = t1;
  db.revisoesCasos[chaveCaso].card.dueAt = t1;
  db.revisoesContrastes[chaveCont].card.dueAt = t1;

  // Inicia rodada de revisão com os 4 tipos.
  await agir(
    db,
    "revisar",
    undefined,
    catalogo.perguntas,
    t1,
    undefined,
    [...catalogo.dispositivos.values()],
    catalogo.mapas,
  );
  assert.equal(db.sessao.ids.length, 4);

  const acoesPorItem = (id) =>
    id === chaveArt
      ? "preciso-revisar"
      : id === chaveCaso
        ? "caso-erro"
        : id === chaveCont
          ? "contraste-erro"
          : "3";

  // Para cada item da rodada: revela, avalia, desfaz (V09) e compara estado integral, depois avalia de fato.
  for (let i = 0; i < 4; i++) {
    const itemId = db.sessao.ids[i];
    const unidade = catalogo.unidades.find((u) =>
      u.perguntas.some((q) => q.id === itemId),
    );
    await agir(
      db,
      "abrir",
      unidade,
      catalogo.perguntas,
      t1,
      itemId,
      [...catalogo.dispositivos.values()],
      catalogo.mapas,
    );
    const antes = structuredClone(db);
    const acao = acoesPorItem(itemId);
    await agir(
      db,
      acao,
      unidade,
      catalogo.perguntas,
      t1,
      itemId,
      [...catalogo.dispositivos.values()],
      catalogo.mapas,
    );
    const token = prepararDesfazerRevisao(antes, db, acao, itemId);
    assert.ok(token, "token de desfazer para " + itemId);
    assert.equal(desfazerUltimaAvaliacao(db, token, t1), true);
    // Segunda tentativa com o mesmo token não duplica nem altera nada.
    assert.equal(desfazerUltimaAvaliacao(db, token, t1), false);

    assert.equal(db.sessao.etapa, "recuperação");
    assert.equal(db.sessao.i, i);
    assert.equal(db.sessao.perguntaId, itemId);
    assert.equal(db.sessao.aberta, true);
    assert.deepEqual(db.cards, antes.cards);
    assert.deepEqual(db.historico, antes.historico);
    assert.deepEqual(db.casos, antes.casos);
    assert.deepEqual(db.revisoesArtigos, antes.revisoesArtigos);
    assert.deepEqual(db.revisoesCasos, antes.revisoesCasos);
    assert.deepEqual(db.revisoesContrastes, antes.revisoesContrastes);

    // Avalia definitivamente para avançar ao próximo item.
    await agir(
      db,
      acao,
      unidade,
      catalogo.perguntas,
      t1,
      itemId,
      [...catalogo.dispositivos.values()],
      catalogo.mapas,
    );
  }
  assert.equal(db.sessao.etapa, "conclusão");
  assert.equal(desfazerAvaliacao(null, null), null);
});

test("E07: leeches em Revisar, pontosCriticos e Caderno de Pontos Críticos offline", async () => {
  const agora = new Date("2026-12-07T12:00:00Z");
  const db = vazio();
  const p = catalogo.perguntas[0];
  const card = (
    await avaliar(null, Rating.Good, new Date("2026-12-01T12:00:00Z"))
  ).card;
  card.lapses = limiteDeLapsos;
  card.dueAt = agora;
  assert.equal(ehPontoCritico(card), true);
  assert.equal(ehPontoCritico({ lapses: limiteDeLapsos - 1 }), false);
  db.cards[p.id] = card;
  for (let i = 0; i < 4; i++) {
    db.historico.push({
      idEvento: "f-" + i,
      id: p.id,
      perguntaId: p.id,
      revisao: true,
      data: agora,
      registro: { rating: Rating.Again, reviewTime: agora },
    });
  }
  const d = catalogo.dispositivos.get("cc.1796.v1");
  await avaliarArtigo(db, d, "revisar", new Date("2026-12-05T12:00:00Z"));
  const unidade = catalogo.unidades[0];
  db.casos.push({
    idEvento: "c-err",
    unidadeId: unidade.id,
    casoId: unidade.casos[0].id,
    data: agora,
    acerto: false,
  });
  const contrasteItem = {
    mapa: mapaSucessoes,
    contraste: mapaSucessoes.contrastes[0],
  };
  await avaliarContraste(
    db,
    contrasteItem,
    "errei",
    new Date("2026-12-05T12:00:00Z"),
  );

  // Orientação sóbria no painel direito de Revisar.
  const sessao = {
    id: "rev-leech",
    revisao: true,
    etapa: "recuperação",
    ids: [p.id],
    i: 0,
    perguntaId: p.id,
    aberta: false,
  };
  const telaRev = revisarSessao(db, sessao, catalogo, agora);
  assert.match(telaRev, /data-ponto-critico/);
  assert.match(telaRev, /Ponto crítico \(4 lapsos\)/);
  assert.doesNotMatch(telaRev, semEmojis);

  // Agregação e Caderno de Pontos Críticos offline.
  const criticos = pontosCriticos(db, catalogo, agora);
  assert.equal(criticos.perguntas.length, 1);
  assert.equal(criticos.perguntas[0].leech, true);
  assert.equal(criticos.artigos.length, 1);
  assert.equal(criticos.casos.length, 1);
  assert.equal(criticos.contrastes.length, 1);
  assert.equal(criticos.total, 4);
  assert.equal(criticos.totalLeeches, 1);

  const html = cadernoDePontosCriticos(criticos, catalogo, agora);
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /@media print/);
  assert.doesNotMatch(html, /<link\b|<script\b/i);
  assert.match(html, /Caderno de Pontos Críticos/);
  assert.match(html, /Perguntas com mais lapsos e falhas/);
  assert.match(html, /Artigos de menor estabilidade/);
  assert.match(html, /Casos errados para refazer/);
  assert.match(html, /Contrastes errados para reforçar/);
  assert.doesNotMatch(html, semEmojis);
});

test("E07: data-alvo projeta carga diária e lista cartões cuja retenção cairá abaixo da meta", async () => {
  const agora = new Date("2026-12-07T12:00:00Z");
  assert.equal(dataAlvoValida("2026-02-30"), null);
  assert.equal(dataAlvoValida("invalida"), null);
  assert.ok(dataAlvoValida("2027-01-15"));

  const db = vazio();
  const passada = projecaoAteDataAlvo(db, catalogo, "2026-12-01", agora);
  assert.equal(passada.passada, true);

  const p1 = catalogo.perguntas[0];
  const p2 = catalogo.perguntas[1];
  const p3 = catalogo.perguntas[2];
  db.cards[p1.id] = (await avaliar(null, Rating.Again, agora)).card;
  db.cards[p2.id] = (await avaliar(null, Rating.Good, agora)).card;
  db.cards[p3.id] = (await avaliar(null, Rating.Easy, agora)).card;

  const proj = projecaoAteDataAlvo(db, catalogo, "2027-01-06", agora);
  assert.equal(proj.passada, false);
  assert.ok(proj.diasRestantes >= 29 && proj.diasRestantes <= 31);
  assert.equal(proj.totalCartoes, 3);
  assert.equal(proj.aVencer, 3);
  assert.ok(proj.cargaDiaria > 0);
  // Again e Good caem abaixo da meta de 90% em 30 dias; Easy fica acima e não entra em risco.
  assert.equal(proj.emRisco.length, 2);
  assert.equal(proj.emRisco[0].id, p1.id);
  assert.equal(proj.emRisco[1].id, p2.id);
  assert.ok(proj.emRisco[0].retencaoNaProva < proj.emRisco[1].retencaoNaProva);

  const html = painelProgresso(
    db,
    catalogo,
    true,
    agora,
    undefined,
    "2027-01-06",
  );
  assert.match(html, /id="pontos-criticos"/);
  assert.match(html, /id="data-alvo"/);
  assert.match(html, /data-em-risco/);
  assert.match(html, /Limpar data/);
  assert.doesNotMatch(html, semEmojis);
});
