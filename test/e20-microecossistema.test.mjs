import test from "node:test";
import assert from "node:assert/strict";
import { Rating } from "ts-fsrs";
import { criarCatalogo } from "../src/dados/catalogo.js";
import { hashDoTexto } from "../src/dados/importacao-lei.js";
import { dispositivosDaLei } from "../src/dados/lei-integral.js";
import { migrarLegado } from "../src/dados/migracao.js";
import {
  capituloDoArtigo,
  estruturaDoInstituto,
} from "../src/dominio/instituto.js";
import {
  conteudoDoInstituto,
  perguntasDoCapitulo,
  unidadesDoInstituto,
} from "../src/dominio/microecossistema.js";
import { registrarPerguntaAvulsa } from "../src/dominio/sessao.js";
import { dispositivo, unidade } from "./fixtures/catalogo.mjs";

// E20 (D39): o que pertence ao instituto sai do dado, nunca do nome.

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

function catalogoDoInstituto() {
  const processual = unidade("tema.cpc", "Processual", dispositivo("CPC"));
  const catalogo = criarCatalogo({
    unidades: [
      unidade("tema.um", "Um", fonte("11")),
      unidade("tema.tres", "Três", fonte("15")),
      processual,
    ],
    dispositivos: [...["11", "15"].map(fonte), dispositivo("CPC")],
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

test("a unidade pertence ao instituto quando cita artigo do tronco", () => {
  const catalogo = catalogoDoInstituto();
  assert.deepEqual(
    unidadesDoInstituto(catalogo, instituto).map((u) => u.id),
    ["tema.um", "tema.tres"],
  );
  const conteudo = conteudoDoInstituto(catalogo, instituto);
  assert.equal(conteudo.perguntas, 2);
  assert.equal(conteudo.casos, 2);
  assert.deepEqual(conteudo.mapas, []);
});

test("o Recordar do capítulo traz só as perguntas com fonte nele", () => {
  const catalogo = catalogoDoInstituto();
  const ids = (numero) =>
    perguntasDoCapitulo(catalogo, capituloDe(catalogo, numero)).map(
      ({ pergunta }) => pergunta.id,
    );
  assert.deepEqual(ids("10"), ["tema.um.pergunta"]);
  assert.deepEqual(ids("13"), []);
  assert.deepEqual(ids("16"), ["tema.tres.pergunta"]);
});

test("a primeira nota fora da sessão cria o cartão sem sessaoId e não repete", async () => {
  const catalogo = catalogoDoInstituto();
  const db = migrarLegado(undefined);
  const sessaoAntes = structuredClone(db.sessao ?? null);
  const u = catalogo.unidades.find((x) => x.id === "tema.um");
  const p = u.perguntas[0];
  assert.equal(await registrarPerguntaAvulsa(db, u, p, Rating.Good, t), true);
  assert.ok(db.cards[p.id]);
  assert.equal(db.historico.length, 1);
  assert.equal(db.historico[0].perguntaId, p.id);
  assert.equal(db.historico[0].sessaoId, undefined);
  assert.deepEqual(db.sessao ?? null, sessaoAntes);
  const cartao = structuredClone(db.cards[p.id]);
  assert.equal(await registrarPerguntaAvulsa(db, u, p, Rating.Again, t), false);
  assert.deepEqual(db.cards[p.id], cartao);
  assert.equal(db.historico.length, 1);
});
