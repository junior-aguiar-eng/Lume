import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import test from "node:test";
import { criarCatalogo, recortarAcervo } from "../src/dados/catalogo.js";
import {
  validarAcervo,
  validarLeiIntegral,
  validarPerfis,
} from "../src/dados/contrato.js";
import {
  blocosDaPagina,
  capitalizarTitulo,
  compararLeis,
  converterPagina,
  hashDoTexto,
  numeroDoArtigo,
  ordemDoArtigo,
  separarNotas,
} from "../src/dados/importacao-lei.js";
import {
  dispositivosDaLei,
  idDoArtigo,
  refDoArtigo,
  resumoDaLei,
} from "../src/dados/lei-integral.js";
import { mapaDoValeMecum } from "../src/dominio/painel.js";
import { conferenciaDoArtigo } from "../src/dominio/lei.js";
import { LIMITE_RESULTADOS_LEI, telaLei } from "../src/interface/tela-lei.js";
import {
  arquivoDispositivo,
  arquivoUnidade,
  dispositivo,
  unidade,
} from "./fixtures/catalogo.mjs";

const ler = (caminho) => JSON.parse(readFileSync(caminho, "utf8"));
const meta = {
  sigla: "LT",
  diploma: "Lei de Teste",
  versaoNormativa: "Lei de teste, texto atualizado",
  fonte: {
    orgao: "Fonte de teste",
    url: "https://exemplo.gov.br/lei.html",
    importadoEm: "2026-12-05",
  },
};

// Página no feitio da Legislação Informatizada: cada parágrafo é um <p> e
// a quebra de linha do arquivo cai no meio das frases.
const pagina = `<html><head><title>x</title><style>p{}</style></head><body>
<p>LEI Nº 1, DE 1º DE JANEIRO DE 2000</p>
<p>PARTE
GERAL</p>
<p>LIVRO I</p><p>DAS
PESSOAS</p>
<p>TÍTULO ÚNICO</p><p>DAS PESSOAS NATURAIS</p>
<p>CAPÍTULO I</p><p>DA PERSONALIDADE E DA CAPACIDADE DE SUA ADMINISTRAÇÃO</p>
<p>Art. 1º Toda pessoa é capaz
de direitos e deveres. (Artigo com redação dada pela Lei nº 9, de 1/1/2010)</p>
<p>Parágrafo único. Texto do parágrafo.</p>
<p>I - (Revogado pela Lei nº 9, de 1/1/2010)</p>
<p>Art. 2. Segundo artigo &amp; seu texto.</p>
<p>Art. 10. Décimo artigo.</p>
<p>Arts. 11 a 14. (Revogados pela Lei nº 9, de 1/1/2010)</p>
<p>Art 15. Grafia sem ponto na fonte.</p>
<p>Seção II</p><p>Disposições Gerais</p>
<p>Art. 16-A. Artigo incluído. (Incluído pela Lei nº 9, de 1/1/2010)</p>
<p>Art. 17. (Revogado pela Lei nº 9, de 1/1/2010)</p>
<p>PARTE ESPECIAL</p><p>LIVRO COMPLEMENTAR</p><p>DISPOSIÇÕES FINAIS</p>
<p>Art. 18. Fim.</p>
<p>Brasília, 1 de janeiro de 2000</p><p>Art. 99. Assinatura, fora do código.</p>
</body></html>`;

test("o conversor lê estrutura, artigos, notas e faixas revogadas da página", () => {
  const lei = converterPagina(pagina, meta);
  validarLeiIntegral(lei, "teste");
  assert.equal(lei.situacao, "importado");
  const artigos = lei.capitulos.flatMap((c) => c.artigos);
  assert.deepEqual(
    artigos.map((a) => a.artigo),
    ["1", "2", "10", "15", "16-A", "17", "18"],
  );
  const [primeiro] = lei.capitulos;
  assert.deepEqual(primeiro.localizacao, [
    { nivel: "Parte", titulo: "Parte Geral" },
    { nivel: "Livro", numero: "I", titulo: "Das Pessoas" },
    { nivel: "Título", numero: "Único", titulo: "Das Pessoas Naturais" },
    {
      nivel: "Capítulo",
      numero: "I",
      titulo: "Da Personalidade e da Capacidade de sua Administração",
    },
  ]);
  assert.equal(
    primeiro.artigos[0].texto,
    "Art. 1º Toda pessoa é capaz de direitos e deveres.\n\nParágrafo único. Texto do parágrafo.\n\nI - (Revogado pela Lei nº 9, de 1/1/2010)",
  );
  assert.deepEqual(primeiro.artigos[0].notasRedacao, [
    "Artigo com redação dada pela Lei nº 9, de 1/1/2010",
  ]);
  assert.equal(
    primeiro.artigos[1].texto,
    "Art. 2. Segundo artigo & seu texto.",
  );
  assert.equal(primeiro.revogados[0].de, "11");
  assert.equal(primeiro.revogados[0].ate, "14");
  // A fonte às vezes omite o ponto depois de "Art".
  assert.ok(primeiro.artigos.some((a) => a.artigo === "15"));
  // Seção nova abre outro trecho da estrutura, sem apagar o capítulo.
  const secao = lei.capitulos.find((c) =>
    c.artigos.some((a) => a.artigo === "16-A"),
  );
  assert.equal(secao.localizacao.at(-1).nivel, "Seção");
  assert.equal(secao.localizacao.at(-2).nivel, "Capítulo");
  // Artigo só com a marca de revogação mantém essa marca como conteúdo.
  assert.equal(
    artigos.find((a) => a.artigo === "17").texto,
    "Art. 17. (Revogado pela Lei nº 9, de 1/1/2010)",
  );
  const final = lei.capitulos.at(-1);
  assert.deepEqual(
    final.localizacao.map((n) => n.nivel),
    ["Parte", "Livro"],
  );
  assert.equal(final.localizacao[1].numero, undefined);
  // O que vem depois de "Brasília," não é artigo do código.
  assert.ok(!artigos.some((a) => a.artigo === "99"));
  for (const a of artigos) assert.equal(a.versaoTexto, hashDoTexto(a.texto));
});

test("artigos fora de ordem interrompem a importação", () => {
  const ruim = "<p>Art. 5. Cinco.</p><p>Art. 3. Três.</p>";
  assert.throws(() => converterPagina(ruim, meta), /fora de ordem/);
});

test("números de artigo e títulos seguem a grafia do acervo", () => {
  assert.equal(numeroDoArtigo("Art. 1.815-A. Em qualquer"), "1.815-A");
  assert.equal(numeroDoArtigo("Art. 5o Texto"), "5");
  assert.equal(numeroDoArtigo("Artigo qualquer"), null);
  assert.equal(
    capitalizarTitulo("DA HERANÇA E DE SUA ADMINISTRAÇÃO"),
    "Da Herança e de sua Administração",
  );
  assert.equal(capitalizarTitulo("Disposições Gerais"), "Disposições Gerais");
  assert.deepEqual(
    separarNotas("Art. 3º Texto. (Redação dada pela Lei nº 1)"),
    {
      texto: "Art. 3º Texto.",
      notas: ["Redação dada pela Lei nº 1"],
    },
  );
});

test("o comando de conferência lista divergências de texto, estrutura e cobertura", () => {
  const guardada = converterPagina(pagina, meta);
  assert.deepEqual(compararLeis(guardada, converterPagina(pagina, meta)), {
    comparados: 7,
    divergencias: [],
  });
  const alterada = converterPagina(
    pagina
      .replace("Segundo artigo", "Segundo artigo alterado")
      .replace("<p>Art. 10. Décimo artigo.</p>", "")
      .replace(
        "<p>Art. 18. Fim.</p>",
        "<p>Art. 18. Fim.</p><p>Art. 19. Novo.</p>",
      )
      .replace("Seção II", "Seção III"),
    meta,
  );
  const tipos = Object.fromEntries(
    compararLeis(guardada, alterada).divergencias.map((d) => [
      d.artigo,
      d.tipo,
    ]),
  );
  assert.deepEqual(tipos, {
    2: "texto diferente",
    10: "ausente na fonte",
    "16-A": "localização diferente",
    17: "localização diferente",
    19: "ausente no acervo",
  });
});

test("os arquivos importados do CC e do CPC cumprem o contrato e o hash de cada texto", () => {
  const arquivos = globSync("acervo/lei-integral/*.json");
  assert.deepEqual(arquivos.map((a) => a.split("/").at(-1)).sort(), [
    "cc.json",
    "cpc.json",
  ]);
  const contagens = {};
  for (const caminho of arquivos) {
    const lei = ler(caminho);
    validarLeiIntegral(lei, caminho);
    assert.equal(caminho.endsWith(lei.sigla.toLowerCase() + ".json"), true);
    let n = 0;
    for (const t of lei.capitulos)
      for (const a of t.artigos) {
        n++;
        assert.equal(hashDoTexto(a.texto), a.versaoTexto, a.artigo);
        assert.match(a.texto, /^Art\.? ?\d/, a.artigo);
      }
    contagens[lei.sigla] = n;
    assert.deepEqual(resumoDaLei(lei), {
      sigla: lei.sigla,
      diploma: lei.diploma,
      artigos: n,
      importadoEm: lei.fonte.importadoEm,
      orgao: lei.fonte.orgao,
    });
  }
  // O CC tem 2.046 números, menos as faixas revogadas que a fonte funde; o
  // CPC tem 1.072, mais os artigos 529-A, 699-A e 1.035-A.
  assert.equal(contagens.CC, 2031);
  assert.equal(contagens.CPC, 1075);
});

test("cada artigo importado vira um dispositivo de ID estável; o curado prevalece", () => {
  assert.equal(idDoArtigo("CC", "1.815-A"), "cc.1815-a.v1");
  assert.equal(idDoArtigo("CPC", "48"), "cpc.48.v1");
  assert.equal(refDoArtigo("CC", "1"), "CC, art. 1º");
  assert.equal(refDoArtigo("CC", "10"), "CC, art. 10");
  const cc = ler("acervo/lei-integral/cc.json");
  const todos = dispositivosDaLei(cc);
  assert.equal(todos.length, 2031);
  assert.equal(new Set(todos.map((d) => d.id)).size, todos.length);
  for (const d of todos.slice(0, 50)) {
    assert.equal(d.situacao, "importado");
    assert.equal(d.tipo, "literal");
    assert.match(d.url, /^https:\/\/www2\.camara\.leg\.br\/.+#:~:text=/);
  }
  const curados = new Map(
    globSync("acervo/dispositivos/*.json").map((f) => [ler(f).id, ler(f)]),
  );
  const semCurados = dispositivosDaLei(cc, curados);
  assert.ok(semCurados.length < todos.length);
  assert.ok(!semCurados.some((d) => curados.has(d.id)));
  // Todo dispositivo curado e literal coincide com o texto e a estrutura
  // importados do mesmo artigo: o ID reaproveitado não muda o conteúdo.
  const normal = (t) => t.replace(/\s+/g, " ").trim();
  const porId = new Map(
    [...todos, ...dispositivosDaLei(ler("acervo/lei-integral/cpc.json"))].map(
      (d) => [d.id, d],
    ),
  );
  let comparados = 0;
  for (const c of curados.values()) {
    const i = porId.get(c.id);
    // Recortes e sínteses citam só parte do artigo, por desenho.
    if (!i || c.tipo !== "literal") continue;
    comparados++;
    assert.equal(normal(i.texto), normal(c.texto), c.id);
    assert.deepEqual(i.localizacao, c.localizacao, c.id);
  }
  assert.ok(comparados >= 20);
});

test("o contrato recusa lei integral adulterada", () => {
  const lei = converterPagina(pagina, meta);
  const falha = (mudar, padrao) => {
    const copia = structuredClone(lei);
    mudar(copia);
    assert.throws(() => validarLeiIntegral(copia, "x"), padrao);
  };
  falha((l) => (l.situacao = "conferido"), /situacao/);
  falha((l) => (l.fonte.url = "http://exemplo.gov.br"), /HTTPS/);
  falha((l) => (l.capitulos[0].artigos[0].versaoTexto = "abc"), /SHA-256/);
  falha(
    (l) => l.capitulos[0].artigos.push(l.capitulos[0].artigos[0]),
    /repetido/,
  );
  falha((l) => (l.formato = 2), /formato/);
});

test("o catálogo incorpora a lei integral sem trocar o dispositivo curado", () => {
  const curado = {
    ...dispositivo("CC"),
    id: "cc.1.v1",
    artigo: "1",
    ref: "CC, art. 1º",
    texto: "Art. 1º Texto curado.",
    localizacao: [{ nivel: "Parte", titulo: "Parte Geral" }],
  };
  const catalogo = criarCatalogo({ unidades: [], dispositivos: [curado] });
  assert.equal(catalogo.versao(), 1);
  const artigos = catalogo.artigos;
  const lei = {
    formato: 1,
    sigla: "CC",
    diploma: "Código Civil",
    situacao: "importado",
    versaoNormativa: "v",
    fonte: meta.fonte,
    capitulos: [
      {
        localizacao: [{ nivel: "Parte", titulo: "Parte Geral" }],
        artigos: [
          ["1", "Art. 1º Texto importado."],
          [
            "2",
            "Art. 2º A personalidade civil da pessoa começa do nascimento.",
          ],
          ["10", "Art. 10. Décimo artigo sobre personalidade."],
        ].map(([artigo, texto]) => ({
          artigo,
          texto,
          versaoTexto: hashDoTexto(texto),
        })),
      },
    ],
  };
  catalogo.incorporar(dispositivosDaLei(lei, catalogo.dispositivos));
  assert.equal(catalogo.versao(), 2);
  // A lista e o mapa lidos antes continuam sendo os atuais.
  assert.equal(catalogo.artigos, artigos);
  assert.deepEqual(
    artigos.map((d) => d.artigo),
    ["1", "2", "10"],
  );
  assert.equal(catalogo.artigo("CC", "1").texto, "Art. 1º Texto curado.");
  assert.equal(catalogo.artigo("CC", "2").situacao, "importado");
  assert.equal(catalogo.capitulo(catalogo.artigo("CC", "10")).length, 3);
  assert.deepEqual(
    catalogo.buscarArtigos("personalidade").map((d) => d.artigo),
    ["2", "10"],
  );
  // Sem novidade, nada muda.
  catalogo.incorporar(dispositivosDaLei(lei));
  assert.equal(catalogo.versao(), 2);
});

test("nenhuma unidade cita artigo importado, e a conferência vem do estado do artigo", () => {
  const importado = {
    ...dispositivo("CC"),
    id: "cc.5.v1",
    artigo: "5",
    situacao: "importado",
  };
  const referente = unidade("u.teste", "Teste", importado);
  // O contrato só aceita fontes cadastradas como dispositivo curado.
  assert.throws(
    () => validarAcervo([arquivoUnidade(referente)], [], []),
    /Referência ausente|ausente/,
  );
  assert.equal(
    conferenciaDoArtigo(importado, [{ situacao: "conferido" }]),
    "pendente",
  );
  assert.equal(
    conferenciaDoArtigo(dispositivo("CC"), [{ situacao: "conferido" }]),
    "conferido",
  );
  assert.equal(
    conferenciaDoArtigo(dispositivo("CC"), [{ situacao: "amostra" }]),
    "amostra",
  );
  assert.equal(conferenciaDoArtigo(dispositivo("CC"), []), "amostra");
  // O recorte do estudo só leva dispositivos que alguma unidade cita.
  const curado = dispositivo("CC");
  const ok = unidade("u.ok", "Ok", curado);
  const recorte = recortarAcervo([ok], [curado, importado], {
    data: "2026-12-05",
  });
  assert.deepEqual(
    recorte.dispositivos.map((d) => d.id),
    [curado.id],
  );
  void arquivoDispositivo;
});

test("a tela Lei informa que o artigo importado aguarda conferência", () => {
  const lei = converterPagina(pagina, meta);
  const catalogo = criarCatalogo({ unidades: [], dispositivos: [] });
  const db = {
    cards: {},
    grifos: [],
    historico: [],
    casos: [],
    revisoesArtigos: {},
  };
  const vazio = telaLei(
    db,
    catalogo,
    { integral: "carregando" },
    () => "",
    new Date(),
    false,
  );
  assert.match(vazio, /Carregando o texto integral/);
  const falhou = telaLei(
    db,
    catalogo,
    { integral: "falhou" },
    () => "",
    new Date(),
    false,
  );
  assert.match(falhou, /data-a="lei-integral-tentar"/);
  catalogo.incorporar(dispositivosDaLei(lei));
  const html = telaLei(
    db,
    catalogo,
    { artigo: "lt.1.v1", integral: "pronta" },
    () => "",
    new Date(),
    false,
  );
  assert.match(html, /data-conferencia="pendente"/);
  assert.match(html, /Texto importado em .*Fonte de teste/);
  assert.match(html, /as perguntas só nascem depois da conferência humana/);
  assert.doesNotMatch(html, /Carregando/);
});

test("o mapa do vade-mécum só lista o importado que entrou em estudo", () => {
  const lei = converterPagina(pagina, meta);
  const catalogo = criarCatalogo({ unidades: [], dispositivos: [] });
  catalogo.incorporar(dispositivosDaLei(lei));
  const db = { cards: {}, grifos: [], historico: [], revisoesArtigos: {} };
  const [grupo] = mapaDoValeMecum(db, catalogo, new Date());
  assert.equal(grupo.artigos.length, 0);
  assert.equal(grupo.importados, 7);
});

test("perfis de prova são opcionais, únicos e não filtram a lei seca", () => {
  validarPerfis({}, "u");
  validarPerfis({ perfis: ["enam", "oficial-pmal"] }, "u");
  assert.throws(() => validarPerfis({ perfis: [] }, "u"), /perfis/);
  assert.throws(() => validarPerfis({ perfis: ["ENAM"] }, "u"), /minúsculas/);
  assert.throws(
    () => validarPerfis({ perfis: ["enam", "enam"] }, "u"),
    /repetido/,
  );
  assert.throws(() => validarPerfis({ perfis: "enam" }, "u"), /perfis/);
  const curado = dispositivo("CC");
  const comTag = { ...unidade("u.enam", "A", curado), perfis: ["enam"] };
  const outra = { ...unidade("u.pmal", "B", curado), perfis: ["pmal"] };
  const livre = unidade("u.livre", "C", curado);
  const catalogo = criarCatalogo({
    unidades: [comTag, outra, livre],
    dispositivos: [curado],
  });
  assert.deepEqual(catalogo.perfis, ["enam", "pmal"]);
  const ids = (perfil) =>
    catalogo.doPerfil(catalogo.unidades, perfil).map((u) => u.id);
  assert.deepEqual(ids(undefined), ["u.enam", "u.pmal", "u.livre"]);
  assert.deepEqual(ids("enam"), ["u.enam", "u.livre"]);
  assert.deepEqual(ids("pmal"), ["u.pmal", "u.livre"]);
  // O filtro vale para unidades; os artigos seguem os mesmos.
  assert.equal(catalogo.artigos.length, 1);
});

test("E02: ordemDoArtigo ordena sufixos duplos (-AA > -Z), entidades não herdam protótipo e busca pagina resultados", () => {
  // Ordenação legislativa brasileira: 10 < 10-A < 10-Z < 10-AA < 10-AB < 10-BA < 11.
  const artigos = ["10", "10-A", "10-Z", "10-AA", "10-AB", "10-BA", "11"];
  const ordens = artigos.map(ordemDoArtigo);
  for (let i = 1; i < ordens.length; i++)
    assert.ok(ordens[i] > ordens[i - 1], `${artigos[i - 1]} < ${artigos[i]}`);

  const catalogoOrdem = criarCatalogo({
    unidades: [],
    dispositivos: ["10-AA", "10-Z", "10-A", "10"].map((num) => ({
      ...dispositivo("CC"),
      id: "cc." + num.toLowerCase() + ".v1",
      artigo: num,
      ref: "CC, art. " + num,
      texto: "Art. " + num + " Regra de teste.",
    })),
  });
  assert.deepEqual(
    catalogoOrdem.artigos.map((d) => d.artigo),
    ["10", "10-A", "10-Z", "10-AA"],
  );

  // Entidades desconhecidas com nomes do protótipo não são substituídas por funções.
  assert.deepEqual(
    blocosDaPagina("<p>Art. 1º &constructor; &toString; &amp;</p>"),
    ["Art. 1º &constructor; &toString; &"],
  );

  // Busca com mais de LIMITE_RESULTADOS_LEI artigos exibe botão "Mostrar mais".
  const muitos = Array.from({ length: LIMITE_RESULTADOS_LEI + 5 }, (_, i) => ({
    ...dispositivo("CC"),
    id: `cc.${i + 1}.v1`,
    artigo: String(i + 1),
    ref: `CC, art. ${i + 1}`,
    situacao: "importado",
    consultadoEm: "2026-12-05",
    fonteImportada: "Fonte de teste",
    texto: `Art. ${i + 1} Disposição comum sobre sucessões.`,
  }));
  const catMuitos = criarCatalogo({ unidades: [], dispositivos: muitos });
  const db = {
    cards: {},
    casos: [],
    grifos: [],
    historico: [],
    revisoesArtigos: {},
  };
  const html = telaLei(
    db,
    catMuitos,
    { consulta: "sucessoes", integral: "pronta" },
    () => "",
    new Date(),
    false,
  );
  assert.match(html, /data-a="lei-mais-resultados"/);
  assert.match(html, /5 artigos restantes/);
  assert.doesNotMatch(html, /buscado e grifado/);
});
