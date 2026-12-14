import test from "node:test";
import assert from "node:assert/strict";
import { criarCatalogo } from "../src/dados/catalogo.js";
import { hashDoTexto } from "../src/dados/importacao-lei.js";
import { dispositivosDaLei } from "../src/dados/lei-integral.js";
import { exportarCopia, lerCopia } from "../src/dados/copia.js";
import { migrarLegado, validarEstado } from "../src/dados/migracao.js";
import {
  casoPodeSerAvaliado,
  casosDoCapitulo,
  registrarCasoDoCapitulo,
  ultimoResultado,
} from "../src/dominio/casos-do-capitulo.js";
import {
  capituloDoArtigo,
  estruturaDoInstituto,
} from "../src/dominio/instituto.js";
import { motivosDosCasos } from "../src/dominio/progresso.js";
import { avaliarArtigo } from "../src/dominio/revisao-artigos.js";
import { chaveDoCaso } from "../src/dominio/revisao-casos.js";
import { agir, casosPendentes } from "../src/dominio/sessao.js";
import { dispositivo, unidade } from "./fixtures/catalogo.mjs";

const t = new Date("2026-12-05T12:00:00Z");
const instituto = {
  id: "teste.instituto",
  versaoFormato: 1,
  ramo: "Direito Civil",
  titulo: "Instituto sintético",
  tronco: { sigla: "CC", de: "10", ate: "16" },
};
const titulo = (numero, nome) => ({ nivel: "Título", numero, titulo: nome });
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
const codigo = {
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
  capitulos: [
    trecho([titulo("I", "Um")], ["10", "11", "12"]),
    trecho([titulo("II", "Dois")], ["13", "14"]),
    trecho([titulo("III", "Três")], ["15", "16"]),
  ],
};

// O artigo conferido do acervo traz a mesma localização do código inteiro.
const tituloDe = { 10: "I", 11: "I", 12: "I", 13: "II", 14: "II", 15: "III" };
const nomeDe = { I: "Um", II: "Dois", III: "Três" };
const fonte = (numero) => ({
  ...dispositivo(),
  id: "cc." + numero + ".v1",
  artigo: numero,
  ref: "CC, art. " + numero,
  versaoTexto: hashDoTexto("Art. " + numero + ". Texto sintético."),
  localizacao: [
    { nivel: "Livro", numero: "V", titulo: "Livro" },
    titulo(tituloDe[numero], nomeDe[tituloDe[numero]]),
  ],
});
const quesito = (...fontes) => ({
  texto: "Quesito?",
  resposta: "Resposta.",
  essenciais: ["Elemento."],
  fontes: fontes.map((n) => "cc." + n + ".v1"),
});

function catalogoDoCapitulo() {
  const base = unidade("tema.um", "Um", fonte("11"));
  base.casos = [
    // Só artigos do capítulo Um.
    { id: "tema.um.dentro", fatos: "Fatos.", quesitos: [quesito("11", "12")] },
    // Toca o capítulo Um e o Dois: cruza.
    {
      id: "tema.um.cruza",
      fatos: "Fatos.",
      quesitos: [quesito("12"), quesito("13")],
    },
  ];
  const outra = unidade("tema.tres", "Três", fonte("15"));
  outra.casos = [
    { id: "tema.tres.fora", fatos: "Fatos.", quesitos: [quesito("15")] },
  ];
  const catalogo = criarCatalogo({
    unidades: [base, outra],
    dispositivos: ["11", "12", "13", "15"].map(fonte),
    institutos: [instituto],
  });
  catalogo.incorporar(dispositivosDaLei(codigo, catalogo.dispositivos));
  return catalogo;
}
const capituloDe = (catalogo, numero) =>
  capituloDoArtigo(
    estruturaDoInstituto(catalogo, instituto),
    catalogo.artigo("CC", numero),
  );
const ids = (itens) => itens.map(({ caso }) => caso.id);

test("o caso é do capítulo quando todas as fontes estão nele, e cruza quando alguma está fora", () => {
  const catalogo = catalogoDoCapitulo();
  const db = migrarLegado(undefined);
  const um = casosDoCapitulo(db, catalogo, capituloDe(catalogo, "10"));
  assert.deepEqual(ids(um.proprios), ["tema.um.dentro"]);
  assert.deepEqual(ids(um.cruzam), ["tema.um.cruza"]);
  assert.deepEqual(
    um.cruzam[0].fora.map((a) => [a.ref, a.estudado]),
    [["CC, art. 13", false]],
  );
  // O mesmo caso aparece no outro capítulo que toca, com as fontes de fora dele.
  const dois = casosDoCapitulo(db, catalogo, capituloDe(catalogo, "13"));
  assert.deepEqual(ids(dois.proprios), []);
  assert.deepEqual(ids(dois.cruzam), ["tema.um.cruza"]);
  assert.deepEqual(
    dois.cruzam[0].fora.map((a) => a.ref),
    ["CC, art. 12"],
  );
  // Capítulo que nenhum caso cita fica sem caso, sem inventar um.
  const tres = casosDoCapitulo(db, catalogo, capituloDe(catalogo, "15"));
  assert.deepEqual(ids(tres.proprios), ["tema.tres.fora"]);
  assert.deepEqual(
    casosDoCapitulo(
      db,
      { ...catalogo, unidades: [] },
      capituloDe(catalogo, "10"),
    ),
    { proprios: [], cruzam: [] },
  );
});

test("a fonte de fora sai da lista de não estudados depois do 'Entendi' na versão atual", async () => {
  const catalogo = catalogoDoCapitulo();
  const db = migrarLegado(undefined);
  const fora = () =>
    casosDoCapitulo(db, catalogo, capituloDe(catalogo, "10")).cruzam[0].fora[0];
  assert.equal(fora().estudado, false);
  await avaliarArtigo(db, catalogo.artigo("CC", "13"), "entendi", t);
  assert.equal(fora().estudado, true);
});

test("resolver pelo capítulo grava o mesmo evento da aplicação, sem sessão, e preserva a sessão aberta", async () => {
  const catalogo = catalogoDoCapitulo();
  const [u] = catalogo.unidades;
  const db = migrarLegado({
    cards: {},
    historico: [],
    casos: [],
    sessao: {
      unidadeId: u.id,
      etapa: "aplicação",
      casoId: "tema.um.dentro",
    },
  });
  // O evento da sessão guiada serve de referência para o formato.
  await agir(db, "abrir", u, u.perguntas, t, "tema.um.dentro");
  await agir(db, "acerto", u, u.perguntas, t, "tema.um.dentro");
  const [daSessao] = db.casos;
  assert.ok(daSessao.sessaoId);

  const sessaoAntes = structuredClone(db.sessao);
  const conclusoesAntes = structuredClone(db.conclusoes ?? []);
  const pendentesAntes = casosPendentes(db, db.sessao, u).map((c) => c.id);
  const item = casosDoCapitulo(db, catalogo, capituloDe(catalogo, "10"))
    .cruzam[0];
  assert.equal(await registrarCasoDoCapitulo(db, item, false, t), true);
  const [, doCapitulo] = db.casos;

  const sem = (e) =>
    Object.keys(e)
      .filter((k) => k !== "sessaoId")
      .sort();
  assert.deepEqual(Object.keys(doCapitulo).sort(), sem(daSessao));
  assert.equal(doCapitulo.sessaoId, undefined);
  assert.equal(doCapitulo.unidadeId, u.id);
  assert.equal(doCapitulo.casoId, "tema.um.cruza");
  assert.equal(doCapitulo.acerto, false);
  assert.equal(doCapitulo.revisao, false);
  assert.equal(doCapitulo.revisaoEditorial, u.revisaoEditorial);
  assert.deepEqual(doCapitulo.fundamentacaoEsperada, item.caso.quesitos);
  assert.deepEqual(ultimoResultado(db, item), { acerto: false, data: t });

  // A sessão não muda, e o caso do capítulo não conta nem como respondido nela
  // nem como conclusão da unidade.
  assert.deepEqual(db.sessao, sessaoAntes);
  assert.deepEqual(db.conclusoes ?? [], conclusoesAntes);
  assert.deepEqual(
    casosPendentes(db, db.sessao, u).map((c) => c.id),
    pendentesAntes,
  );
});

test("R09: os motivos dos quesitos errados vão no evento do caso, validados na migração", async () => {
  const catalogo = catalogoDoCapitulo();
  const db = migrarLegado(undefined);
  const item = casosDoCapitulo(db, catalogo, capituloDe(catalogo, "10"))
    .cruzam[0];
  // Acerto sem motivo: o evento não ganha o campo.
  assert.equal(await registrarCasoDoCapitulo(db, item, true, t), true);
  assert.equal(Object.hasOwn(db.casos[0], "motivos"), false);
  // Motivo desconhecido é descartado; os conhecidos ficam, na ordem.
  assert.equal(
    await registrarCasoDoCapitulo(db, item, false, t, [
      "norma",
      "inventado",
      "artigo",
    ]),
    true,
  );
  assert.deepEqual(db.casos[1].motivos, ["norma", "artigo"]);
  assert.deepEqual(motivosDosCasos(db, t), [
    { motivo: "norma", vezes: 1 },
    { motivo: "artigo", vezes: 1 },
    { motivo: "aplicacao", vezes: 0 },
  ]);
  // V27 (E19): a cópia leva os motivos de ida e volta, e a cópia anterior,
  // sem o campo, continua válida e igual.
  const lida = lerCopia(exportarCopia(db, { agora: t })).estado;
  assert.deepEqual(lida.casos[1].motivos, ["norma", "artigo"]);
  assert.equal(Object.hasOwn(lida.casos[0], "motivos"), false);
  const anterior = structuredClone(db);
  delete anterior.casos[1].motivos;
  assert.deepEqual(
    lerCopia(exportarCopia(anterior, { agora: t })).estado.casos,
    anterior.casos,
  );
  // A migração aceita o campo e recusa um motivo fora da lista.
  validarEstado(db);
  db.casos[1].motivos = ["qualquer"];
  assert.throws(() => validarEstado(db), /casos\[1\]\.motivos/);
});

test("o caso integrado só é avaliado novo ou vencido, e o de unidade sempre", () => {
  const caso = {
    id: "mapa.caso",
    versao: "a".repeat(64),
    quesitos: [quesito("11")],
  };
  const item = { origem: "mapa", container: { id: "mapa" }, caso };
  const db = migrarLegado(undefined);
  assert.equal(casoPodeSerAvaliado(db, item, t), true);
  db.revisoesCasos = {
    [chaveDoCaso(caso)]: { card: { dueAt: new Date(+t + 86_400_000) } },
  };
  assert.equal(casoPodeSerAvaliado(db, item, t), false);
  assert.equal(
    casoPodeSerAvaliado(db, item, new Date(+t + 2 * 86_400_000)),
    true,
  );
  assert.equal(
    casoPodeSerAvaliado(db, { ...item, origem: "unidade" }, t),
    true,
  );
});
