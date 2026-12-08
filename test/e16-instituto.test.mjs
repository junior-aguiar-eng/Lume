import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { passoNoInstituto } from "../src/app/instituto.js";
import { criarCatalogo } from "../src/dados/catalogo.js";
import {
  validarAcervo,
  validarInstitutoContraLei,
} from "../src/dados/contrato.js";
import { nomeDaLei } from "../src/dados/diplomas.js";
import { hashDoTexto } from "../src/dados/importacao-lei.js";
import { dispositivosDaLei } from "../src/dados/lei-integral.js";
import { migrarLegado } from "../src/dados/migracao.js";
import { ordemDoArtigo } from "../src/dominio/artigos.js";
import {
  areasDoAcervo,
  capituloDoArtigo,
  estruturaDoInstituto,
  institutoDoArtigo,
  pontoDeRetomada,
  progressoDe,
  retomadaDoAcervo,
  vizinhosNoInstituto,
} from "../src/dominio/instituto.js";
import { avaliarArtigo } from "../src/dominio/revisao-artigos.js";
import { remissaoNomeada } from "../src/interface/mapa.js";
import {
  arquivoDispositivo,
  arquivoUnidade,
  dispositivo,
  unidade,
} from "./fixtures/catalogo.mjs";

const t = new Date("2026-12-05T12:00:00Z");
const instituto = {
  id: "teste.instituto",
  versaoFormato: 1,
  ramo: "Direito Civil",
  titulo: "Instituto sintético",
  tronco: { sigla: "CC", de: "10", ate: "16" },
};
const titulo = (numero, nome) => ({ nivel: "Título", numero, titulo: nome });
const capitulo = (numero, nome) => ({
  nivel: "Capítulo",
  numero,
  titulo: nome,
});
const trecho = (localizacao, numeros) => ({
  localizacao: [
    { nivel: "Livro", numero: "V", titulo: "Livro" },
    ...localizacao,
  ],
  artigos: numeros.map((artigo) => {
    const texto = "Art. " + artigo + ". Texto sintético.";
    return { artigo, texto, versaoTexto: hashDoTexto(texto) };
  }),
});
const lei = (capitulos) => ({
  formato: 1,
  sigla: "CC",
  diploma: "Código Civil",
  situacao: "importado",
  versaoNormativa: "Lei de teste",
  fonte: {
    orgao: "Fonte de teste",
    url: "https://exemplo.gov.br/",
    importadoEm: "2026-12-05",
  },
  capitulos,
});
const completa = () =>
  lei([
    trecho(
      [titulo("I", "Primeiro"), capitulo("I", "Um")],
      ["9", "10", "11", "12"],
    ),
    trecho([titulo("I", "Primeiro"), capitulo("II", "Dois")], ["13", "14"]),
    trecho(
      [titulo("II", "Segundo"), capitulo("I", "Três")],
      ["15", "16", "17"],
    ),
  ]);

function catalogoCom(arquivo = completa()) {
  const catalogo = criarCatalogo({
    unidades: [],
    dispositivos: [],
    institutos: [instituto],
  });
  catalogo.incorporar(dispositivosDaLei(arquivo, catalogo.dispositivos));
  return catalogo;
}
const artigo = (catalogo, numero) => catalogo.artigo("CC", numero);

test("a estrutura vem do código: títulos e capítulos na ordem, só o intervalo do tronco", () => {
  const catalogo = catalogoCom();
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  assert.equal(estrutura.completa, true);
  assert.deepEqual(
    estrutura.artigos.map((d) => d.artigo),
    ["10", "11", "12", "13", "14", "15", "16"],
  );
  assert.deepEqual(
    estrutura.capitulos.map((c) => [c.rotulo, c.titulo, c.de, c.ate]),
    [
      ["Capítulo I", "Um", "10", "12"],
      ["Capítulo II", "Dois", "13", "14"],
      ["Capítulo I", "Três", "15", "16"],
    ],
  );
  // Cada título abre uma só vez, antes do primeiro capítulo que ele contém.
  assert.deepEqual(
    estrutura.capitulos.map((c) => c.cabecalhos.map((h) => h.rotulo)),
    [["Título I · Primeiro"], [], ["Título II · Segundo"]],
  );
});

test("sem o código inteiro a estrutura avisa que está incompleta", () => {
  const parcial = lei([
    trecho([titulo("I", "Primeiro"), capitulo("I", "Um")], ["10", "11"]),
  ]);
  const estrutura = estruturaDoInstituto(catalogoCom(parcial), instituto);
  assert.equal(estrutura.completa, false);
});

test("capítulo com seções mostra o capítulo como cabeçalho e cada seção como entrada", () => {
  const secao = (numero, nome) => ({ nivel: "Seção", numero, titulo: nome });
  const arquivo = lei([
    trecho(
      [titulo("I", "Primeiro"), capitulo("I", "Um"), secao("I", "Alfa")],
      ["10", "11"],
    ),
    trecho(
      [titulo("I", "Primeiro"), capitulo("I", "Um"), secao("II", "Beta")],
      ["12"],
    ),
    trecho(
      [titulo("I", "Primeiro"), capitulo("II", "Dois")],
      ["13", "14", "15", "16"],
    ),
  ]);
  const estrutura = estruturaDoInstituto(catalogoCom(arquivo), instituto);
  assert.deepEqual(
    estrutura.capitulos.map((c) => [
      c.rotulo,
      c.cabecalhos.map((h) => h.rotulo),
    ]),
    [
      ["Seção I", ["Título I · Primeiro", "Capítulo I · Um"]],
      ["Seção II", []],
      ["Capítulo II", []],
    ],
  );
});

test("estudado é ter registro de leitura na versão atual; n de N conta só o intervalo", async () => {
  const catalogo = catalogoCom();
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const db = migrarLegado(undefined);
  assert.deepEqual(progressoDe(db, estrutura.artigos), { n: 0, total: 7 });
  await avaliarArtigo(db, artigo(catalogo, "10"), "entendi", t);
  await avaliarArtigo(db, artigo(catalogo, "11"), "revisar", t);
  // Fora do tronco, a leitura não conta.
  await avaliarArtigo(db, artigo(catalogo, "9"), "entendi", t);
  assert.deepEqual(progressoDe(db, estrutura.artigos), { n: 2, total: 7 });
  const primeiro = estrutura.capitulos[0].artigos;
  assert.deepEqual(progressoDe(db, primeiro), { n: 2, total: 3 });
  // Outra versão do texto não conta como estudada.
  const outra = { ...artigo(catalogo, "12"), versaoTexto: "f".repeat(64) };
  await avaliarArtigo(db, artigo(catalogo, "12"), "entendi", t);
  assert.equal(progressoDe(db, [outra]).n, 0);
});

test("continuar de onde parei: começa, segue depois do último lido e fecha quando tudo foi lido", async () => {
  const catalogo = catalogoCom();
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const db = migrarLegado(undefined);
  assert.equal(retomadaDoAcervo(db, catalogo), undefined);
  assert.deepEqual(
    [
      pontoDeRetomada(db, estrutura).tipo,
      pontoDeRetomada(db, estrutura).artigo.artigo,
    ],
    ["comecar", "10"],
  );
  await avaliarArtigo(db, artigo(catalogo, "10"), "entendi", new Date(+t));
  await avaliarArtigo(
    db,
    artigo(catalogo, "11"),
    "entendi",
    new Date(+t + 1000),
  );
  const ponto = pontoDeRetomada(db, estrutura);
  assert.deepEqual([ponto.tipo, ponto.artigo.artigo], ["continuar", "12"]);
  assert.equal(retomadaDoAcervo(db, catalogo).instituto.id, instituto.id);
  // Lido o final, volta ao primeiro que ficou para trás.
  await avaliarArtigo(
    db,
    artigo(catalogo, "16"),
    "entendi",
    new Date(+t + 2000),
  );
  assert.equal(pontoDeRetomada(db, estrutura).artigo.artigo, "12");
  for (const [i, n] of ["12", "13", "14", "15"].entries())
    await avaliarArtigo(
      db,
      artigo(catalogo, n),
      "entendi",
      new Date(+t + 3000 + i),
    );
  assert.equal(pontoDeRetomada(db, estrutura).tipo, "concluido");
});

test("vizinhos e passo seguem dentro do capítulo e, no último artigo, levam a fixá-lo", () => {
  const catalogo = catalogoCom();
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const doze = artigo(catalogo, "12");
  assert.equal(vizinhosNoInstituto(estrutura, doze).seguinte.artigo, "13");
  assert.equal(capituloDoArtigo(estrutura, doze).titulo, "Um");
  // Dentro do capítulo, o passo vai ao artigo seguinte, sem aviso.
  const dentro = passoNoInstituto(
    catalogo,
    instituto.id,
    artigo(catalogo, "11"),
  );
  assert.equal(dentro.destino.artigo, "12");
  assert.equal(dentro.aviso, undefined);
  // No último artigo do capítulo, não segue ao capítulo vizinho: leva ao bloco
  // de fixação, que decide o que vem depois (E17).
  const fixar = passoNoInstituto(catalogo, instituto.id, doze);
  assert.equal(fixar.fixar, true);
  assert.equal(fixar.destino, undefined);
  assert.match(fixar.aviso, /^Capítulo concluído: Um\. Fixe-o com os casos/);
  // Voltar atravessa o limite do capítulo; no primeiro artigo, não há anterior.
  assert.equal(
    passoNoInstituto(catalogo, instituto.id, artigo(catalogo, "13"), -1).destino
      .artigo,
    "12",
  );
  assert.deepEqual(
    passoNoInstituto(catalogo, instituto.id, artigo(catalogo, "10"), -1),
    {},
  );
  // O último artigo do instituto também leva a fixar o capítulo.
  const fim = passoNoInstituto(catalogo, instituto.id, artigo(catalogo, "16"));
  assert.equal(fim.fixar, true);
  assert.match(fim.aviso, /último artigo de Instituto sintético/);
});

test("o artigo de fora do tronco não pertence ao instituto; as áreas agrupam por ramo", () => {
  const catalogo = catalogoCom();
  assert.equal(institutoDoArtigo(catalogo, artigo(catalogo, "9")), undefined);
  assert.equal(institutoDoArtigo(catalogo, artigo(catalogo, "17")), undefined);
  assert.equal(
    institutoDoArtigo(catalogo, artigo(catalogo, "16")).id,
    instituto.id,
  );
  assert.deepEqual(
    areasDoAcervo(catalogo).map((a) => [a.ramo, a.institutos.map((i) => i.id)]),
    [["Direito Civil", [instituto.id]]],
  );
});

test("o número do artigo tem uma só ordenação, usada por catálogo, importador e contrato", () => {
  assert.equal(ordemDoArtigo("1.815-A") > ordemDoArtigo("1.815"), true);
  assert.equal(ordemDoArtigo("1.804") < ordemDoArtigo("1.813"), true);
  const definicoes = [];
  const pasta = (caminho) =>
    readdirSync(caminho, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory()
        ? pasta(join(caminho, e.name))
        : e.name.endsWith(".js")
          ? [join(caminho, e.name)]
          : [],
    );
  for (const arquivo of pasta("src"))
    if (/function ordemDoArtigo\b/.test(readFileSync(arquivo, "utf8")))
      definicoes.push(arquivo);
  assert.deepEqual(definicoes, [join("src", "dominio", "artigos.js")]);
});

test("nenhum instituto é citado pelo nome no código: só o acervo os nomeia", () => {
  const nomes = readdirSync("acervo/institutos").map((arquivo) =>
    JSON.parse(readFileSync(join("acervo/institutos", arquivo), "utf8")),
  );
  const pasta = (caminho) =>
    readdirSync(caminho, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory()
        ? pasta(join(caminho, e.name))
        : e.name.endsWith(".js")
          ? [join(caminho, e.name)]
          : [],
    );
  for (const arquivo of pasta("src")) {
    // A migração do progresso da versão 1 cita unidades antigas por ID.
    if (arquivo.endsWith("migracao.js")) continue;
    const fonte = readFileSync(arquivo, "utf8");
    for (const { id, titulo: nome } of nomes) {
      assert.ok(!fonte.includes(id), arquivo + " cita o instituto " + id);
      assert.ok(
        !fonte.includes(`"${nome}"`),
        arquivo + " cita o instituto " + nome,
      );
    }
  }
});

function acervoCom(instituto) {
  const fonte = dispositivo("CC");
  const u = unidade("civil.teste", "Tema", fonte);
  u.instituto = "Instituto sintético";
  return () =>
    validarAcervo(
      [arquivoUnidade(u)],
      [arquivoDispositivo(fonte)],
      [],
      [{ caminho: "acervo/institutos/teste.json", dado: instituto }],
    );
}

test("o contrato aceita o instituto e localiza cada violação pelo campo", () => {
  acervoCom(instituto)();
  const falha = (dado, campo) =>
    assert.throws(acervoCom(dado), (erro) => erro.message.includes(campo));
  falha({ ...instituto, versaoFormato: 2 }, "versaoFormato");
  falha({ ...instituto, titulo: "" }, "titulo");
  falha(
    { ...instituto, tronco: { ...instituto.tronco, sigla: "XYZ" } },
    "tronco.sigla",
  );
  falha(
    { ...instituto, tronco: { ...instituto.tronco, de: "1.784 a" } },
    "tronco.de",
  );
  falha(
    { ...instituto, tronco: { ...instituto.tronco, de: "20", ate: "10" } },
    "tronco",
  );
  falha({ ...instituto, titulo: "Sem unidade" }, "nenhuma unidade");
});

test("o contrato recusa ID de instituto repetido e extremos que a lei integral não tem", () => {
  const fonte = dispositivo("CC");
  const u = unidade("civil.teste", "Tema", fonte);
  u.instituto = "Instituto sintético";
  const arquivo = { caminho: "acervo/institutos/teste.json", dado: instituto };
  assert.throws(
    () =>
      validarAcervo(
        [arquivoUnidade(u)],
        [arquivoDispositivo(fonte)],
        [],
        [arquivo, { ...arquivo, caminho: "acervo/institutos/outro.json" }],
      ),
    /duplicado|repetido/i,
  );
  validarInstitutoContraLei(instituto, completa(), "teste");
  assert.throws(
    () =>
      validarInstitutoContraLei(
        { ...instituto, tronco: { ...instituto.tronco, ate: "99" } },
        completa(),
        "teste",
      ),
    /tronco\.ate/,
  );
  assert.throws(
    () =>
      validarInstitutoContraLei(
        { ...instituto, tronco: { ...instituto.tronco, sigla: "CPC" } },
        completa(),
        "teste",
      ),
    /outro diploma/,
  );
});

test("D33: a conexão traz o nome da lei, com o assunto quando o cadastro o tem", () => {
  const cpc = {
    id: "cpc.611.v1",
    sigla: "CPC",
    artigo: "611",
    diploma: "Código de Processo Civil",
  };
  assert.deepEqual(nomeDaLei(cpc), {
    nome: "Código de Processo Civil",
    assunto: undefined,
  });
  const especial = {
    id: "lei-6858-1980.1.v1",
    sigla: "Lei 6.858/80",
    artigo: "1",
    diploma: "x",
  };
  assert.deepEqual(nomeDaLei(especial), {
    nome: "Lei nº 6.858/1980",
    assunto: "Valores não recebidos em vida pelo titular",
  });
  const html = remissaoNomeada(especial);
  assert.match(
    html,
    /<span class="remissao-lei">Lei nº 6\.858\/1980 · Valores não recebidos em vida pelo titular<\/span><span class="remissao-art">Lei 6\.858\/80, art\. 1<\/span>/,
  );
  assert.match(
    remissaoNomeada(cpc),
    /<span class="remissao-lei">Código de Processo Civil<\/span>/,
  );
});
