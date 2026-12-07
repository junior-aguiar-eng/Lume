import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import test from "node:test";
import { criarCatalogo } from "../src/dados/catalogo.js";
import {
  equilibrioPorCamada,
  etapasDoMapa,
} from "../src/dominio/mapa-instituto.js";
import { integracaoPorInstituto } from "../src/dominio/painel.js";
import { avaliar } from "../src/dominio/revisao.js";
import { cadernoDoMapa } from "../src/interface/caderno.js";
import { entrada } from "../src/interface/entrada.js";
import { integracaoHtml } from "../src/interface/painel.js";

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

test("E06: equilibrioPorCamada separa domínio real por camada sem duplicar artigos repetidos e sem inventar números", async () => {
  const agora = new Date("2026-12-07T12:00:00Z");
  const etapasVazio = etapasDoMapa(vazio(), catalogo, mapaSucessoes, agora);
  const semEstudo = equilibrioPorCamada(etapasVazio, mapaSucessoes);
  assert.equal(semEstudo.length, 2);
  assert.equal(semEstudo[0].sigla, "CC");
  assert.equal(semEstudo[0].dominio, undefined);
  assert.equal(semEstudo[0].medidos, 0);
  assert.equal(semEstudo[1].sigla, "CPC");
  assert.equal(semEstudo[1].dominio, undefined);
  assert.equal(semEstudo[1].medidos, 0);

  // Avalia perguntas no CC (alto domínio) e no CPC (menor domínio, em cpc.616 que aparece em 2 etapas).
  const db = vazio();
  const inicio = new Date("2026-12-01T12:00:00Z");
  const pCC1 = catalogo.perguntasDoArtigo(
    catalogo.dispositivos.get("cc.1784.v1"),
  )[0];
  const pCC2 = catalogo.perguntasDoArtigo(
    catalogo.dispositivos.get("cc.1806.v1"),
  )[0];
  const pCPC = catalogo.perguntasDoArtigo(
    catalogo.dispositivos.get("cpc.616.v1"),
  )[0];
  assert.ok(pCC1 && pCC2 && pCPC);
  db.cards[pCC1.id] = (await avaliar(null, 4, inicio)).card;
  db.cards[pCC2.id] = (await avaliar(null, 4, inicio)).card;
  db.cards[pCPC.id] = (await avaliar(null, 1, inicio)).card;

  const etapas = etapasDoMapa(db, catalogo, mapaSucessoes, agora);
  const camadas = equilibrioPorCamada(etapas, mapaSucessoes);
  const cc = camadas.find((c) => c.id === "cc");
  const cpc = camadas.find((c) => c.id === "cpc");
  // pCC1 cobre cc.1784 e cc.1804; pCC2 cobre cc.1806 (3 artigos únicos no CC).
  // cpc.616 aparece em duas etapas (3 e 5), mas conta uma única vez na média do CPC.
  assert.equal(cc.medidos, 3);
  assert.equal(cpc.medidos, 1);
  assert.ok(cc.dominio > cpc.dominio);

  const institutos = integracaoPorInstituto(db, catalogo, agora);
  assert.equal(institutos.length, 1);
  assert.equal(institutos[0].camadas.length, 2);
  assert.ok(institutos[0].fraca);

  const html = integracaoHtml(institutos);
  assert.match(html, /class="integracao-camadas"/);
  assert.match(html, /class="integracao-fragil"/);
  assert.match(html, /Reforçar etapa/);
  assert.match(
    html,
    new RegExp(
      `data-a="etapa-mapa/${institutos[0].fraca.etapa.etapa.id}" data-lente="instituto"`,
    ),
  );
  assert.doesNotMatch(html, semEmojis);
});

test("E06: cadernoDoMapa gera documento HTML offline completo com quadro comparativo, conceitos, tensões, contrastes e casos", () => {
  const html = cadernoDoMapa(mapaSucessoes, catalogo.dispositivos);
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /@media print/);
  assert.doesNotMatch(html, /<link\b|<script\b/i);
  assert.match(html, /Mapa em demonstração/);
  assert.match(html, /Quadro comparativo entre diplomas/);
  assert.match(html, /Mapa conceitual do instituto/);
  assert.match(html, /Etapa 1 · Abertura e foro/);
  assert.match(html, /Etapa 3 · Abertura do inventário/);
  assert.match(html, /Superado na prática · CPC 611/);
  assert.match(html, /class="nota"/);
  assert.match(html, /Exercícios de Contraste/);
  assert.match(html, /Renúncia × Indignidade/);
  assert.match(html, /Casos integrados/);
  assert.match(html, /Gabarito/);
  assert.doesNotMatch(html, semEmojis);

  // Valida também o CLI scripts/caderno-revisao.mjs para mapa do instituto.
  const saidaCli = execFileSync(
    "node",
    ["scripts/caderno-revisao.mjs", "civil.sucessoes.mapa"],
    { encoding: "utf8" },
  );
  assert.match(saidaCli, /Quadro comparativo entre diplomas/);
  assert.match(saidaCli, /Sucessões, do óbito à partilha/);

  const saidaFlag = execFileSync(
    "node",
    ["scripts/caderno-revisao.mjs", "--mapa", "civil.sucessoes.mapa"],
    { encoding: "utf8" },
  );
  assert.equal(saidaFlag, saidaCli);
});

test("E06: degustação do primeiro acesso inclui ponte interdiploma e mini-contraste sem alterar o banco", () => {
  const agora = new Date("2026-12-07T12:00:00Z");
  const db = vazio();
  const antes = JSON.stringify(db);

  const inicial = entrada(db, "Hoje", {
    catalogo,
    filaDoDia: [],
    primeiroAcesso: true,
    now: agora,
    degustacao: { etapa: "pergunta" },
  });
  assert.match(
    inicial,
    /data-a="degustar\/modo\/pergunta" aria-pressed="true"/,
  );
  assert.match(inicial, /data-a="degustar\/modo\/ponte" aria-pressed="false"/);
  assert.match(inicial, /Revelar resposta na amostra/);

  const ponteFechada = entrada(db, "Hoje", {
    catalogo,
    filaDoDia: [],
    primeiroAcesso: true,
    now: agora,
    degustacao: { etapa: "pergunta", modo: "ponte" },
  });
  assert.match(
    ponteFechada,
    /data-a="degustar\/modo\/ponte" aria-pressed="true"/,
  );
  assert.match(ponteFechada, /Superado na prática · CPC 611/);
  assert.match(ponteFechada, /Revelar conexão na amostra/);

  const ponteAberta = entrada(db, "Hoje", {
    catalogo,
    filaDoDia: [],
    primeiroAcesso: true,
    now: agora,
    degustacao: { etapa: "pergunta", modo: "ponte", ponteAberta: true },
  });
  assert.match(ponteAberta, /CC, art\. 1\.796/);
  assert.match(ponteAberta, /CPC, art\. 611/);
  assert.match(ponteAberta, /Mini-contraste/);
  assert.match(ponteAberta, /Nada foi salvo/);
  assert.doesNotMatch(ponteAberta, semEmojis);
  assert.equal(JSON.stringify(db), antes);

  // Sem mapas (modo estudo), usa fallback interdiploma a partir das seções das unidades.
  const catalogoSemMapa = criarCatalogo({ unidades, dispositivos, mapas: [] });
  const fallback = entrada(db, "Hoje", {
    catalogo: catalogoSemMapa,
    filaDoDia: [],
    primeiroAcesso: true,
    now: agora,
    degustacao: { etapa: "pergunta", modo: "ponte", ponteAberta: true },
  });
  assert.match(fallback, /Ponte entre diplomas/);
  assert.match(fallback, /degustacao-lado/);
  assert.match(fallback, /Nada foi salvo/);
});
