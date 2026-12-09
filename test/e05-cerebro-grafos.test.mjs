import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import test from "node:test";
import { criarCatalogo } from "../src/dados/catalogo.js";
import { conexoesDoArtigo, seloDaLigacao } from "../src/dominio/conexoes.js";
import {
  conceitosDoArtigo,
  conceitosDoMapa,
  notasEditoriaisDoArtigo,
  tensoesDoArtigo,
} from "../src/dominio/mapa-instituto.js";
import { conexoesDoPainel } from "../src/interface/mapa.js";
import { mapaDoInstitutoHtml } from "../src/interface/mapa-instituto.js";
import { telaLei } from "../src/interface/tela-lei.js";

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

test("V08 (E05): conceitosDoMapa e conceitosDoArtigo resolvem conceitos didáticos, artigos e fallback v1", () => {
  const agora = new Date("2026-12-07T12:00:00Z");
  const conceitos = conceitosDoMapa(vazio(), catalogo, mapaSucessoes, agora);
  assert.equal(conceitos.length, 5);
  const abertura = conceitos.find((c) => c.conceito.id === "abertura-foro");
  assert.ok(abertura);
  assert.deepEqual(
    abertura.itens.map((i) => i.canonico.id),
    ["cc.1784.v1", "cc.1785.v1", "cpc.48.v1"],
  );
  assert.deepEqual(abertura.diplomas, ["CC", "CPC"]);

  const via = conceitos.find((c) => c.conceito.id === "via-prazo-inventario");
  const cc1796 = via.itens.find((i) => i.canonico.id === "cc.1796.v1");
  assert.equal(cc1796.tensao, "Superado na prática · CPC 611");
  assert.ok(via.notas.length >= 1);

  const achados = conceitosDoArtigo(catalogo, catalogo.artigo("CPC", "48"));
  assert.equal(achados.length, 1);
  assert.equal(achados[0].conceito.id, "abertura-foro");

  // Fallback automático para mapa v1 sem lista `conceitos`.
  const mapaSemConceitos = structuredClone(mapaSucessoes);
  delete mapaSemConceitos.conceitos;
  const derivados = conceitosDoMapa(vazio(), catalogo, mapaSemConceitos, agora);
  assert.ok(derivados.length >= 3);
});

test("V08 (E05): Cérebro Conceitual abre todos os artigos completos abaixo, destaca chip e suporta seletor de visões sem emojis", () => {
  const agora = new Date("2026-12-07T12:00:00Z");
  const htmlAbertura = mapaDoInstitutoHtml(
    vazio(),
    catalogo,
    mapaSucessoes,
    undefined,
    agora,
    {},
    {
      visao: "conceitos",
      conceitoId: "abertura-foro",
      artigoConceitoId: "cpc.48.v1",
    },
  );
  assert.match(htmlAbertura, /class="cerebro-canvas"/);
  assert.match(htmlAbertura, /id="cerebro-leitura"/);
  assert.match(htmlAbertura, /3 artigos completos · CC \+ CPC/);
  assert.match(
    htmlAbertura,
    /data-conceito-artigo-card="cpc\.48\.v1" data-artigo-destaque="true"/,
  );
  assert.match(htmlAbertura, /class="norma-integral"/);
  assert.doesNotMatch(htmlAbertura, semEmojis);

  // Seletor de visões isola Por etapas, Contraste e Caso integrado.
  const htmlContraste = mapaDoInstitutoHtml(
    vazio(),
    catalogo,
    mapaSucessoes,
    undefined,
    agora,
    {},
    { visao: "contraste" },
  );
  assert.match(htmlContraste, /data-contraste=/);
  assert.doesNotMatch(htmlContraste, /class="cerebro-canvas"/);

  const htmlCaso = mapaDoInstitutoHtml(
    vazio(),
    catalogo,
    mapaSucessoes,
    undefined,
    agora,
    {},
    { visao: "caso" },
  );
  assert.match(htmlCaso, /data-caso-id="civil\.sucessoes\.mapa\.caso-ana"/);
  assert.doesNotMatch(htmlCaso, /class="cerebro-canvas"/);
});

test("V08 (E05, R05): o painel lista o que mexe no artigo, sem desenho, com o atalho do conceito", () => {
  const agora = new Date("2026-12-07T12:00:00Z");
  const cc1815 = catalogo.artigo("CC", "1.815");
  const painel = conexoesDoPainel(vazio(), catalogo, cc1815, agora);
  assert.doesNotMatch(painel, /<svg/);
  assert.match(painel, /O que mexe neste artigo/);
  assert.match(painel, /data-a="conceito-painel\/exclusao-indignidade"/);
  assert.doesNotMatch(painel, semEmojis);
});

test("V08 (E05): Leitura Espelhada fixa o artigo correlato no painel direito preservando o artigo principal", () => {
  const agora = new Date("2026-12-07T12:00:00Z");
  const html = telaLei(
    vazio(),
    catalogo,
    {
      artigo: "cc.1796.v1",
      lente: "texto",
      artigoEspelhado: "cpc.611.v1",
    },
    () => "",
    agora,
    true,
  );
  assert.match(html, /class="lei-espelhada" data-espelhada="cpc\.611\.v1"/);
  assert.match(html, /id="espelhada-titulo"[^>]*>CPC, art\. 611</);
  assert.match(html, /id="painel-titulo"[^>]*>CC, art\. 1\.796</);
  assert.match(html, /data-a="espelhada-fechar"/);
  assert.doesNotMatch(html, semEmojis);
});

// R05: o selo e as notas saem do dado do mapa, nunca do nome do instituto.
test("R05: o CPC 611 altera o CC 1.796, a outra ponte completa e a etapa traz notas", () => {
  const cc1796 = catalogo.artigo("CC", "1.796");
  const { ligacoes } = conexoesDoArtigo(catalogo, cc1796);
  const selo = (sigla, artigo) =>
    seloDaLigacao(
      catalogo,
      ligacoes.find(
        (l) => l.artigo.sigla === sigla && l.artigo.artigo === artigo,
      ),
    );
  assert.equal(selo("CPC", "611"), "altera");
  assert.equal(selo("CPC", "610"), "completa");
  const notas = notasEditoriaisDoArtigo(catalogo, cc1796);
  assert.ok(notas.length >= 1);
  assert.ok(notas.every((n) => n.rotulo && n.texto));
  assert.deepEqual(
    tensoesDoArtigo(catalogo, cc1796).map((t) => t.rotulo),
    ["Superado na prática · CPC 611"],
  );
});
