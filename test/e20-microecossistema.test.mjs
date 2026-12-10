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
  unidadesDoInstituto,
} from "../src/dominio/microecossistema.js";
import { agir, filaDeRevisao, perguntasNovas } from "../src/dominio/sessao.js";
import {
  avaliarArtigo,
  chaveDoArtigo,
} from "../src/dominio/revisao-artigos.js";
import {
  casoLiberadoNoCapitulo,
  casosDoCapitulo,
} from "../src/dominio/casos-do-capitulo.js";
import { telaDoCaso } from "../src/interface/fixar-capitulo.js";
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

// R04 (decisão de 9/12): o Recordar sai do capítulo. A pergunta cujas fontes
// já foram lidas entra em Revisar, depois dos itens vencidos, e a primeira
// nota é dada lá, pelo mesmo adaptador FSRS.
test("R04: a pergunta do capítulo lido entra em Revisar depois dos vencidos", async () => {
  const catalogo = catalogoDoInstituto();
  const db = migrarLegado(undefined);
  const fila = (agora) =>
    filaDeRevisao(
      db,
      catalogo.perguntas,
      catalogo.dispositivos.values(),
      agora,
    );
  assert.deepEqual(perguntasNovas(db, catalogo.perguntas, []), []);
  assert.deepEqual(fila(t), []);

  // Ler o art. 11 (Entendi) libera a pergunta que o testa, e só ela.
  assert.ok(await avaliarArtigo(db, catalogo.artigo("CC", "11"), "entendi", t));
  assert.deepEqual(fila(t), ["tema.um.pergunta"]);

  // Um artigo vencido vem antes da pergunta nova.
  const depois = new Date(
    +db.revisoesArtigos[chaveDoArtigo(catalogo.artigo("CC", "11"))].card.dueAt +
      1,
  );
  const ids = fila(depois);
  assert.equal(ids.length, 2);
  assert.ok(ids[0].includes("@"));
  assert.equal(ids[1], "tema.um.pergunta");
});

test("R04: na rodada de Revisar, a primeira nota da pergunta nova cria o cartão", async () => {
  const catalogo = catalogoDoInstituto();
  const db = migrarLegado(undefined);
  const dispositivos = [...catalogo.dispositivos.values()];
  await avaliarArtigo(db, catalogo.artigo("CC", "11"), "entendi", t);
  const u = catalogo.unidades.find((x) => x.id === "tema.um");
  const p = u.perguntas[0];
  assert.equal(
    await agir(
      db,
      "revisar",
      undefined,
      catalogo.perguntas,
      t,
      undefined,
      dispositivos,
    ),
    undefined,
  );
  assert.deepEqual(db.sessao.ids, [p.id]);
  // Sem revelar, a nota não vale.
  assert.equal(
    await agir(db, "3", u, catalogo.perguntas, t, p.id, dispositivos),
    false,
  );
  await agir(db, "abrir", u, catalogo.perguntas, t, p.id, dispositivos);
  await agir(db, "3", u, catalogo.perguntas, t, p.id, dispositivos);
  assert.ok(db.cards[p.id]);
  const [evento] = db.historico.filter((h) => h.perguntaId === p.id);
  assert.equal(evento.revisao, true);
  assert.equal(evento.registro.rating, Rating.Good);
  // Com cartão e ainda não vencida, a pergunta sai da fila.
  assert.deepEqual(perguntasNovas(db, catalogo.perguntas, dispositivos), []);
});

test("R04: o caso que cruza capítulos abre só depois de ler as normas de fora", async () => {
  const catalogo = catalogoDoInstituto();
  const db = migrarLegado(undefined);
  // O caso da unidade "Um" passa a citar também o art. 15, de outro capítulo.
  const u = catalogo.unidades.find((x) => x.id === "tema.um");
  u.casos[0].quesitos[0].fontes = ["cc.11.v1", "cc.15.v1"];
  const capitulo = capituloDe(catalogo, "11");
  const caso = () => casosDoCapitulo(db, catalogo, capitulo).cruzam[0];
  assert.equal(caso().liberado, false);
  assert.equal(casoLiberadoNoCapitulo(db, catalogo, capitulo, caso()), false);
  await avaliarArtigo(db, catalogo.artigo("CC", "15"), "revisar", t);
  assert.equal(caso().liberado, true);
  assert.equal(casoLiberadoNoCapitulo(db, catalogo, capitulo, caso()), true);
});

// R06: o caso aberto pelo capítulo mostra um quesito por vez, com a resposta
// só depois de "Responda de cabeça e confira" e Acertei ou Errei.
test("R06: o caso do capítulo segue quesito a quesito", () => {
  const catalogo = catalogoDoInstituto();
  const db = migrarLegado(undefined);
  const u = catalogo.unidades.find((x) => x.id === "tema.um");
  const caso = u.casos[0];
  caso.quesitos = [
    { ...caso.quesitos[0], texto: "Primeiro quesito?", resposta: "Um." },
    { ...caso.quesitos[0], texto: "Segundo quesito?", resposta: "Dois." },
  ];
  const d = catalogo.artigo("CC", "11");
  const tela = (estado) =>
    telaDoCaso(
      db,
      catalogo,
      instituto,
      d,
      { caso: [u.id, caso.id], ...estado },
      t,
    );
  const fechado = tela({ quesito: 1, aberta: false });
  assert.match(fechado, /Quesito 2 de 2/);
  assert.match(fechado, /Segundo quesito\?/);
  assert.doesNotMatch(fechado, /Primeiro quesito\?/);
  assert.match(fechado, /Responda de cabeça e confira/);
  assert.doesNotMatch(fechado, /Dois\.|data-a="instituto-caso-acerto"/);
  const aberto = tela({ quesito: 1, aberta: true });
  assert.match(aberto, /Dois\./);
  assert.match(aberto, /data-a="instituto-caso-acerto">Acertei</);
  assert.match(aberto, /data-a="instituto-caso-erro">Errei</);
  assert.doesNotMatch(aberto, /Conferir solução|Preciso rever/);
});
