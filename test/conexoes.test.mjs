import test from "node:test";
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { Rating } from "ts-fsrs";
import { criarCatalogo, recortarAcervo } from "../src/dados/catalogo.js";
import { migrarLegado } from "../src/dados/migracao.js";
import { conexoesDoArtigo, mapaDaUnidade } from "../src/dominio/conexoes.js";
import {
  meusGrifos,
  organizarGrifos,
  alterarGrifos,
} from "../src/dominio/grifos.js";
import {
  estados,
  rotulosDeEstado,
  situacaoDoArtigo,
} from "../src/dominio/lei.js";
import { avaliar } from "../src/dominio/revisao.js";
import { avaliarArtigo } from "../src/dominio/revisao-artigos.js";
import { tela } from "../src/interface/telas.js";
import { telaLei } from "../src/interface/tela-lei.js";
import { conexoesDoPainel } from "../src/interface/mapa.js";
import { meusGrifosHtml } from "../src/interface/meus-grifos.js";

const ler = (padrao) =>
  globSync(padrao).map((f) => JSON.parse(readFileSync(f, "utf8")));
const versao = "a".repeat(64);
const t = new Date("2026-12-05T12:00:00Z");
const dias = (n) => new Date(+t + n * 864e5);
const real = criarCatalogo(
  recortarAcervo(
    ler("acervo/*/*/*.json"),
    ler("acervo/dispositivos/*.json").map((d) => ({
      ...d,
      versaoTexto: versao,
    })),
    { demonstracao: true, data: "2026-12-05" },
  ),
);

// Catálogo sintético: cada texto diz o que o artigo cita; `secoes` lista os
// números estudados juntos em cada seção.
function sintetico(textos, secoes) {
  const dispositivos = Object.entries(textos).map(([n, texto]) => ({
    id: `cc.${n}.v1`,
    diploma: "Código Civil",
    sigla: "CC",
    artigo: n,
    ref: `CC, art. ${n}`,
    url: "https://example.org/",
    tipo: "literal",
    texto: `Art. ${n}. ${texto}`,
    versaoNormativa: "v1",
    versaoTexto: versao,
    consultadoEm: "2026-12-05",
    localizacao: [{ nivel: "Livro", numero: "I", titulo: "Livro de teste" }],
    notasRedacao: [],
  }));
  const unidade = {
    id: "teste.unidade",
    titulo: "Unidade de teste",
    ramo: "Direito Civil",
    instituto: "Teste",
    objetivo: "Testar.",
    versaoFormato: 2,
    revisaoEditorial: 1,
    situacao: "conferido",
    conferencia: { data: "2024-01-01", responsavel: "Teste" },
    secoes: secoes.map((numeros, i) => ({
      id: "teste.secao." + i,
      titulo: "Seção " + (i + 1),
      orientacao: "Leia.",
      conexao: "Conexão.",
      referencias: numeros.map((n) => ({
        id: `cc.${n}.v1`,
        papel: `Papel do art. ${n}.`,
      })),
    })),
    perguntas: [],
    casos: [],
  };
  return criarCatalogo({ unidades: [unidade], dispositivos });
}

const vazio = () => migrarLegado(undefined);

test("um artigo sem ligações mostra a ausência em texto, sem desenho", () => {
  const catalogo = sintetico({ 10: "Sem remissões." }, [[10]]);
  const d = catalogo.artigo("CC", "10");
  const c = conexoesDoArtigo(catalogo, d);
  assert.deepEqual(c.ligacoes, []);
  assert.deepEqual(c.foraDoAcervo, []);
  const saida = conexoesDoPainel(vazio(), catalogo, d, t);
  assert.match(saida, /não tem conexões no acervo atual/);
  assert.doesNotMatch(saida, /<svg/);
});

test("uma remissão a artigo fora do acervo vira aviso, nunca nó", () => {
  const d = real.artigo("CPC", "615");
  const c = conexoesDoArtigo(real, d);
  assert.deepEqual(c.foraDoAcervo, ["CPC, art. 611"]);
  const saida = conexoesDoPainel(vazio(), real, d, t);
  assert.match(saida, /data-fora-do-acervo>Cita CPC, art\. 611, que ainda não/);
  assert.doesNotMatch(saida, /data-remissao="cpc\.611/);
});

test("uma remissão recíproca é uma só ligação, nos dois sentidos", () => {
  const catalogo = sintetico(
    {
      20: "Aplica-se o art. 21 e este próprio art. 20.",
      21: "Aplica-se o art. 20.",
    },
    [[20, 21]],
  );
  const c = conexoesDoArtigo(catalogo, catalogo.artigo("CC", "20"));
  assert.equal(c.ligacoes.length, 1);
  const [ligacao] = c.ligacoes;
  assert.equal(ligacao.artigo.artigo, "21");
  assert.equal(ligacao.cita, true);
  assert.equal(ligacao.citadoPor, true);
  assert.equal(ligacao.juntos.length, 1);
  // O artigo não liga a si mesmo, nem pela citação do próprio número.
  assert.ok(!c.ligacoes.some((l) => l.artigo.artigo === "20"));
  const saida = conexoesDoPainel(
    vazio(),
    catalogo,
    catalogo.artigo("CC", "20"),
    t,
  );
  assert.match(saida, /Este artigo e o CC, art\. 21 se citam\./);
  assert.match(
    saida,
    /Estudado junto na seção “Seção 1” da unidade “Unidade de teste”: Papel do art\. 21\./,
  );
});

test("com muitas ligações o desenho se limita e a lista traz todas", () => {
  const numeros = Array.from({ length: 12 }, (_, i) => i + 1);
  const textos = Object.fromEntries(
    numeros.map((n) => [n, n === 1 ? "Cita os arts. 2, 3 e 4." : "Texto."]),
  );
  const catalogo = sintetico(textos, [numeros]);
  const d = catalogo.artigo("CC", "1");
  const saida = conexoesDoPainel(vazio(), catalogo, d, t);
  assert.equal(conexoesDoArtigo(catalogo, d).ligacoes.length, 11);
  assert.equal(saida.match(/<g class="mapa-no" data-remissao/g).length, 8);
  assert.equal(saida.match(/<a class="remissao[ "]/g).length, 11);
  assert.match(saida, /O desenho mostra 8 dos 11 artigos ligados/);
  assert.match(saida, /<span class="lei-contador">11<\/span>/);
});

test("o desenho não entra na árvore de acessibilidade e resume as ligações em texto", () => {
  const d = real.artigo("CC", "1.814");
  const saida = conexoesDoPainel(vazio(), real, d, t);
  assert.match(
    saida,
    /<svg[^>]+role="img" aria-label="Mapa de conexões de CC, art\. 1\.814\./,
  );
  assert.match(saida, /<g aria-hidden="true">/);
  const desenho = /<svg[\s\S]+?<\/svg>/.exec(saida)[0];
  assert.doesNotMatch(desenho, /<a\b|tabindex=/);
  assert.match(saida, /CC, art\. 1\.815, nova, cita este artigo/);
  assert.match(saida, /O CC, art\. 1\.815-A cita este artigo\./);
});

test("o mapa da unidade traz os artigos por seção e as remissões entre eles", () => {
  const unidade = real.unidades.find(
    (u) => u.id === "civil.sucessoes.indignidade",
  );
  const mapa = mapaDaUnidade(real, unidade);
  const unicos = new Set(
    unidade.secoes.flatMap((s) =>
      s.referencias.map((r) => real.dispositivos.get(r.id).artigo),
    ),
  );
  assert.deepEqual(new Set(mapa.nos.map((no) => no.artigo.artigo)), unicos);
  const cita = mapa.remissoes.map((r) => `${r.de.artigo}>${r.para.artigo}`);
  assert.ok(cita.includes("1.815>1.814"));
  assert.ok(cita.includes("1.815-A>1.815"));
  // O art. 1.814 aparece em duas seções e fica na primeira.
  const no = mapa.nos.find((n) => n.artigo.artigo === "1.814");
  assert.equal(no.secao, 0);
  assert.deepEqual(no.tambem, [1]);
});

test("os estados de estudo têm um só nome em todas as telas", async () => {
  assert.deepEqual(estados, ["nova", "em estudo", "para revisar", "dominada"]);
  assert.deepEqual(
    [...rotulosDeEstado.values()],
    ["Nova", "Em estudo", "Para revisar", "Dominada"],
  );
  const d = real.artigo("CC", "1.817");
  const perguntas = real.perguntasDoArtigo(d);
  assert.ok(perguntas.length > 0);
  const db = vazio();
  assert.equal(situacaoDoArtigo(db, perguntas, d, t).estado, "nova");
  // Só a leitura avaliada: em estudo até vencer, depois para revisar.
  assert.ok(await avaliarArtigo(db, d, "entendi", t));
  assert.equal(situacaoDoArtigo(db, perguntas, d, t).estado, "em estudo");
  assert.equal(
    situacaoDoArtigo(db, perguntas, d, dias(2)).estado,
    "para revisar",
  );
  // Uma só avaliação por pergunta não basta para dominar.
  const dominada = vazio();
  for (const p of perguntas)
    dominada.cards[p.id] = (await avaliar(undefined, Rating.Good, t)).card;
  assert.equal(
    situacaoDoArtigo(dominada, perguntas, d, dias(0.5)).estado,
    "em estudo",
  );
  // Duas voltas, nada vencido e retenção alta: dominada.
  for (const p of perguntas)
    dominada.cards[p.id] = (
      await avaliar(dominada.cards[p.id], Rating.Good, dias(1))
    ).card;
  const s = situacaoDoArtigo(dominada, perguntas, d, dias(1.2));
  assert.equal(s.estado, "dominada");
  assert.ok(s.dominio >= 0.9);
  // Uma pergunta ainda sem cartão impede o domínio.
  delete dominada.cards[perguntas[0].id];
  assert.equal(
    situacaoDoArtigo(dominada, perguntas, d, dias(1.2)).estado,
    "em estudo",
  );
});

function grifo(d, trecho, funcao, versaoTexto = versao) {
  const inicio = d.texto.indexOf(trecho);
  return {
    referenciaId: d.id,
    versaoNormativa: d.versaoNormativa,
    versaoTexto,
    inicio,
    fim: inicio + trecho.length,
    trecho,
    ...(funcao ? { funcao } : {}),
  };
}

test("meus grifos agrupam por função e por artigo, com filtros e contagem", () => {
  const d1814 = real.dispositivos.get("cc.1814.v1");
  const d1816 = real.dispositivos.get("cc.1816.v1");
  const d615 = real.dispositivos.get("cpc.615.v1");
  const grifos = [
    grifo(d1816, "descendentes", "quem"),
    grifo(d1814, "Art. 1.814", undefined),
    grifo(d615, "inventário", "prazo"),
    grifo(d1814, "herdeiros ou legatários", "quem"),
    // Redação diferente da publicada: fica no histórico e não aparece.
    grifo(d1814, "Art. 1.814", "regra", "b".repeat(64)),
  ];
  const itens = meusGrifos(grifos, real.dispositivos.values());
  assert.equal(itens.length, 4);
  const ordem = new Map(
    real.artigos.map((d, i) => [d.sigla + "|" + d.artigo, i]),
  );
  const porFuncao = organizarGrifos(itens, {}, ordem);
  assert.equal(porFuncao.total, 4);
  assert.deepEqual(
    porFuncao.grupos.map((g) => g.chave),
    ["regra", "prazo", "quem"],
  );
  assert.equal(porFuncao.porFuncao.get("quem"), 2);
  assert.deepEqual(porFuncao.siglas, ["CC", "CPC"]);
  // A marca sem função vale como regra.
  assert.equal(porFuncao.grupos[0].itens[0].grifo.trecho, "Art. 1.814");
  const porArtigo = organizarGrifos(itens, { agrupar: "artigo" }, ordem);
  assert.deepEqual(
    porArtigo.grupos.map((g) => g.chave),
    ["CC|1.814", "CC|1.816", "CPC|615"],
  );
  const soCc = organizarGrifos(itens, { sigla: "CC", funcao: "quem" }, ordem);
  assert.equal(soCc.total, 2);
  assert.equal(soCc.totalDoDiploma, 3);
  assert.equal(soCc.porFuncao.get("prazo"), 0);
});

test("a visão de grifos oferece o retorno ao ponto do texto e o estado vazio", () => {
  const d1814 = real.dispositivos.get("cc.1814.v1");
  const db = vazio();
  assert.match(meusGrifosHtml(db, real), /ainda não grifou nenhum trecho/);
  db.grifos = [grifo(d1814, "herdeiros ou legatários", "quem")];
  const saida = meusGrifosHtml(db, real);
  assert.match(saida, /1 grifo<\/p>/);
  assert.match(
    saida,
    /data-a="artigo\/cc\.1814\.v1" data-lente="texto" data-grifo="cc\.1814\.v1:\d+"/,
  );
  assert.match(saida, /aria-pressed="true">Por função/);
  const filtrado = meusGrifosHtml(db, real, {
    agrupar: "artigo",
    funcao: "prazo",
    sigla: "todos",
  });
  assert.match(filtrado, /Nenhum grifo com esses filtros\./);
  assert.match(filtrado, /aria-pressed="true">Por artigo/);
});

test("as marcas novas de grifo continuam se unindo na mesma função", () => {
  const d = real.dispositivos.get("cc.1814.v1");
  const db = vazio();
  db.sessao = {
    id: "s",
    etapa: "leitura",
    secaoId: "civil.sucessoes.indignidade.causas",
    unidadeId: "civil.sucessoes.indignidade",
  };
  const acao = (inicio, fim) => ({
    nome: "grifar",
    sessaoId: "s",
    secaoId: "civil.sucessoes.indignidade.causas",
    referenciaId: d.id,
    versaoNormativa: d.versaoNormativa,
    versaoTexto: d.versaoTexto,
    inicio,
    fim,
    trecho: d.texto.slice(inicio, fim),
    funcao: "regra",
  });
  assert.ok(alterarGrifos(db, acao(0, 10), real));
  assert.ok(alterarGrifos(db, acao(10, 20), real));
  assert.equal(db.grifos.length, 1);
  assert.equal(db.grifos[0].fim, 20);
});

const contexto = (extra = {}) => ({
  catalogo: real,
  demonstracao: true,
  perguntas: real.perguntas,
  now: t,
  ...extra,
});

test("as lentes da Lei trocam o centro e mantêm as conexões no painel", () => {
  const estado = {
    selecao: "civil.sucessoes.indignidade",
    artigo: "cc.1815.v1",
    consulta: "",
  };
  const db = vazio();
  const render = (lente) =>
    telaLei(db, real, { ...estado, lente }, () => "<div>unidade</div>", t);
  const texto = render(undefined);
  assert.match(texto, /class="lei-capitulo"/);
  assert.match(
    texto,
    /aria-pressed="true" ?>Texto|data-a="lei-lente\/texto" aria-pressed="true"/,
  );
  assert.match(render("mapa"), /Mapa da unidade · Indignidade sucessória/);
  assert.match(render("grifos"), /<h2 id="titulo-meus-grifos"/);
  assert.match(render("unidades"), /Unidades que estudam CC, art\. 1\.815/);
  for (const lente of ["texto", "mapa", "grifos", "unidades"]) {
    const saida = render(lente);
    assert.match(
      saida,
      new RegExp(`data-a="lei-lente/${lente}" aria-pressed="true"`),
    );
    assert.match(saida, /<section class="lei-conexoes-bloco"/);
    assert.match(saida, /<h1>Lei<\/h1>/);
  }
  // Uma lente desconhecida volta ao texto.
  assert.match(render("outra"), /class="lei-capitulo"/);
});

test("cada área tem cabeçalho com objeto e estado, trabalho e contexto (Hoje, desde a R02, é uma coluna só)", () => {
  const db = vazio();
  const casos = [
    ["Hoje", contexto({ primeiroAcesso: true })],
    ["Lei", contexto({ selecao: "civil.sucessoes.indignidade" })],
    ["Revisar", contexto()],
    ["Progresso", contexto({ copia: { persistencia: "indisponivel" } })],
  ];
  for (const [area, ctx] of casos) {
    const saida = tela(db, area, ctx);
    assert.match(
      saida,
      new RegExp(`<header class="pagina-cabecalho[^"]*"><h1>${area}</h1>`),
      area,
    );
    assert.match(saida, /class="pagina-objeto"/, area);
    assert.equal(saida.match(/data-regiao="trabalho"/g)?.length, 1, area);
    if (area === "Hoje") {
      assert.doesNotMatch(saida, /data-regiao="contexto"/);
      continue;
    }
    assert.match(saida, /class="pagina-estado"/, area);
    assert.ok(saida.match(/data-regiao="contexto"/g)?.length >= 1, area);
  }
});

test("Revisar tem abas contadas e o Progresso termina em ações", async () => {
  const db = vazio();
  const d = real.artigo("CC", "1.817");
  const [p] = real.perguntasDoArtigo(d);
  // Uma pergunta que venceu há dias e um artigo que vence agora.
  db.cards[p.id] = (await avaliar(undefined, Rating.Good, dias(-5))).card;
  assert.ok(await avaliarArtigo(db, d, "revisar", dias(-1)));
  const saida = tela(db, "Revisar", contexto());
  assert.match(saida, /role="tablist"/);
  for (const [aba, total] of [
    ["todos", 2],
    ["atrasadas", 1],
    ["hoje", 0],
    ["artigos", 1],
  ])
    assert.match(
      saida,
      new RegExp(
        `data-aba="${aba}"[^>]+>[^<]+<span class="revisar-aba-total">${total}</span>`,
      ),
      aba,
    );
  assert.match(saida, /data-grupo="atrasadas"/);
  assert.match(saida, /data-grupo="artigos"/);
  const progresso = tela(db, "Progresso", contexto());
  const acoes = progresso.slice(progresso.indexOf('id="acoes"'));
  assert.match(acoes, /Próximas ações/);
  assert.match(acoes, /data-a="revisar"[^>]*>Iniciar revisões/);
  assert.match(acoes, /data-a="Lei"/);
});

test("V01 (E01): erros consecutivos em learning ou lapso em relearning não marcam artigo como dominada", async () => {
  const d = real.artigo("CC", "1.817");
  const perguntas = real.perguntasDoArtigo(d);
  assert.ok(perguntas.length > 0);
  // Duas falhas seguidas (Again -> Again): reps === 2 e !vencido, mas ainda em learning.
  const falhas = vazio();
  for (const p of perguntas) {
    const primeira = (await avaliar(undefined, Rating.Again, t)).card;
    falhas.cards[p.id] = (
      await avaliar(primeira, Rating.Again, new Date(+primeira.dueAt + 1000))
    ).card;
  }
  assert.equal(falhas.cards[perguntas[0].id].reps, 2);
  assert.notEqual(falhas.cards[perguntas[0].id].scheduleStatus, "review");
  assert.equal(
    situacaoDoArtigo(
      falhas,
      perguntas,
      d,
      new Date(+falhas.cards[perguntas[0].id].dueAt - 1000),
    ).estado,
    "em estudo",
  );
  // Após graduar (Good -> Good) e sofrer um lapso (Again -> relearning), perde "dominada".
  const lapso = vazio();
  for (const p of perguntas) {
    const c1 = (await avaliar(undefined, Rating.Good, t)).card;
    const c2 = (await avaliar(c1, Rating.Good, dias(1))).card;
    assert.equal(c2.scheduleStatus, "review");
    lapso.cards[p.id] = (await avaliar(c2, Rating.Again, dias(4))).card;
  }
  assert.notEqual(lapso.cards[perguntas[0].id].scheduleStatus, "review");
  assert.equal(
    situacaoDoArtigo(
      lapso,
      perguntas,
      d,
      new Date(+lapso.cards[perguntas[0].id].dueAt - 1000),
    ).estado,
    "em estudo",
  );
});

test("V03 (E01): remissões de 4 dígitos sem ponto não truncam e cabeçalho próprio não gera ligação falsa", () => {
  const base = {
    diploma: "Código Civil",
    sigla: "CC",
    tipo: "literal",
    versaoNormativa: "Teste",
    versaoTexto: versao,
    url: "https://example.com/cc",
    localizacao: [{ nivel: "Livro", titulo: "Teste" }],
    notasRedacao: [],
    consultadoEm: "2026-12-05",
  };
  const sintetico = criarCatalogo({
    unidades: [],
    dispositivos: [
      {
        ...base,
        id: "cc.133.v1",
        artigo: "133",
        ref: "CC, art. 133",
        texto: "Art. 133. Regra 133.",
      },
      {
        ...base,
        id: "cc.159.v1",
        artigo: "159",
        ref: "CC, art. 159",
        texto: "Art. 159. Regra 159.",
      },
      {
        ...base,
        id: "cc.1337.v1",
        artigo: "1.337",
        ref: "CC, art. 1.337",
        texto:
          "Art. 1337. O condômino, ou possuidor, que não cumpre reiteradamente...",
      },
      {
        ...base,
        id: "cc.1597.v1",
        artigo: "1.597",
        ref: "CC, art. 1.597",
        texto: "Art. 1.597. Presumem-se concebidos na constância do casamento.",
      },
      {
        ...base,
        id: "cc.1598.v1",
        artigo: "1.598",
        ref: "CC, art. 1.598",
        texto:
          "Art. 1.598. Salvo prova em contrário, prevalece o inciso I do art. 1597.",
      },
    ],
  });
  const c1598 = conexoesDoArtigo(
    sintetico,
    sintetico.dispositivos.get("cc.1598.v1"),
  );
  assert.deepEqual(
    c1598.ligacoes.map((l) => l.artigo.id),
    ["cc.1597.v1"],
  );
  const c1337 = conexoesDoArtigo(
    sintetico,
    sintetico.dispositivos.get("cc.1337.v1"),
  );
  assert.deepEqual(c1337.ligacoes, []);
});
