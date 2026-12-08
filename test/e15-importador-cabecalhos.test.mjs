import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { exportarCopia, lerCopia } from "../src/dados/copia.js";
import { validarLeiIntegral } from "../src/dados/contrato.js";
import { converterPagina, hashDoTexto } from "../src/dados/importacao-lei.js";
import { dispositivosDaLei } from "../src/dados/lei-integral.js";
import { migrarLegado, validarEstado } from "../src/dados/migracao.js";
import {
  reancorarTextos,
  textosReancorados,
} from "../src/dados/reancoragem.js";
import {
  grifosDoDispositivo,
  salvarNotaMarginal,
} from "../src/dominio/grifos.js";
import {
  avaliarArtigo,
  chaveDoArtigo,
  estadoDoArtigo,
} from "../src/dominio/revisao-artigos.js";

const cc = JSON.parse(readFileSync("acervo/lei-integral/cc.json", "utf8"));
const artigos = new Map(
  cc.capitulos.flatMap((c) =>
    c.artigos.map((a) => [a.artigo, { ...a, localizacao: c.localizacao }]),
  ),
);
const meta = {
  sigla: "LT",
  diploma: "Lei de Teste",
  versaoNormativa: "Lei de teste, texto atualizado",
  fonte: {
    orgao: "Fonte de teste",
    url: "https://exemplo.gov.br/lei.html",
    importadoEm: "2026-12-08",
  },
};
const pagina = (...blocos) =>
  "<html><body>" + blocos.map((b) => `<p>${b}</p>`).join("") + "</body></html>";
const rotulos = (trecho) =>
  trecho.localizacao.map((n) => `${n.nivel} ${n.numero ?? ""}`.trim());

test("o importador reconhece rótulos com e sem acento e o nível Subtítulo (V16)", () => {
  const lei = converterPagina(
    pagina(
      "PARTE ESPECIAL",
      "LIVRO II",
      "DO DIREITO DE EMPRESA",
      "TITULO II",
      "DA SOCIEDADE",
      "Art. 985. A sociedade adquire personalidade jurídica.",
      "SUBTÍTULO I",
      "DA SOCIEDADE NÃO PERSONIFICADA",
      "CAPITULO I",
      "DA SOCIEDADE EM COMUM",
      "Art. 986. Enquanto não inscritos os atos constitutivos.",
      "SUBTITULO II",
      "DA SOCIEDADE PERSONIFICADA",
      "CAPÍTULO V",
      "DA SOCIEDADE ANÔNIMA",
      "Seção Única",
      "Da Caracterização",
      "Art. 1.088. Texto.",
      "SECAO I",
      "Da Continuação",
      "Art. 1.089. Outro texto.",
    ),
    meta,
  );
  validarLeiIntegral(lei, "teste");
  const [a985, a986, a1088, a1089] = lei.capitulos.map((c) => c);
  assert.deepEqual(rotulos(a985), ["Parte", "Livro II", "Título II"]);
  assert.deepEqual(rotulos(a986), [
    "Parte",
    "Livro II",
    "Título II",
    "Subtítulo I",
    "Capítulo I",
  ]);
  assert.deepEqual(rotulos(a1088), [
    "Parte",
    "Livro II",
    "Título II",
    "Subtítulo II",
    "Capítulo V",
    "Seção Única",
  ]);
  assert.equal(a1088.localizacao.at(-1).titulo, "Da Caracterização");
  assert.equal(rotulos(a1089).at(-1), "Seção I");
  // Nenhum cabeçalho vaza para o texto do artigo anterior.
  for (const a of lei.capitulos.flatMap((c) => c.artigos))
    assert.doesNotMatch(
      a.texto,
      /SUB?T[IÍ]TULO|CAP[IÍ]TULO|SE[CÇ][AÃ]O|\nDA /i,
    );
});

test("o contrato reprova cabeçalho dentro do texto de artigo e aceita o acervo atual (V16)", () => {
  const lei = converterPagina(pagina("Art. 1. Texto.", "Art. 2. Outro."), meta);
  validarLeiIntegral(lei, "teste");
  for (const colado of [
    "TITULO III",
    "SUBTÍTULO I",
    "CAPÍTULO ÚNICO",
    "Seção Única",
  ]) {
    const ruim = structuredClone(lei);
    ruim.capitulos[0].artigos[0].texto += "\n\n" + colado + "\n\nDA SUCESSÃO";
    assert.throws(
      () => validarLeiIntegral(ruim, "teste"),
      /cabeçalho da estrutura colado/,
      colado,
    );
  }
  validarLeiIntegral(cc, "cc.json");
  validarLeiIntegral(
    JSON.parse(readFileSync("acervo/lei-integral/cpc.json", "utf8")),
    "cpc.json",
  );
});

test("o art. 1.857 fica no Título III, Capítulo I, e o Subtítulo entra na localização (V16)", () => {
  assert.deepEqual(
    artigos.get("1.857").localizacao.map((n) => n.titulo),
    [
      "Parte Especial",
      "Do Direito das Sucessões",
      "Da Sucessão Testamentária",
      "Do Testamento em Geral",
    ],
  );
  assert.deepEqual(
    artigos
      .get("1.857")
      .localizacao.slice(2)
      .map((n) => n.nivel + " " + n.numero),
    ["Título III", "Capítulo I"],
  );
  assert.ok(
    artigos.get("996").localizacao.some((n) => n.nivel === "Subtítulo"),
  );
  assert.equal(artigos.get("1.088").localizacao.at(-1).nivel, "Seção");
});

test("a tabela de reancoragem descreve exatamente os sete textos que mudaram (V17)", () => {
  assert.deepEqual(
    textosReancorados.map((t) => t.id),
    [
      "cc.985.v1",
      "cc.996.v1",
      "cc.1590.v1",
      "cc.1688.v1",
      "cc.1693.v1",
      "cc.1710.v1",
      "cc.1856.v1",
    ],
  );
  const dispositivos = new Map(dispositivosDaLei(cc).map((d) => [d.id, d]));
  for (const t of textosReancorados) {
    const d = dispositivos.get(t.id);
    assert.equal(d.versaoTexto, t.para, t.id);
    assert.equal(d.texto.length, t.tamanho, t.id);
    // O texto antigo era o novo mais a cauda colada; seu hash é o "de" da tabela.
    assert.equal(hashDoTexto(d.texto + t.cauda), t.de, t.id);
    assert.match(t.cauda, /^\n\n(?:SUB)?T[IÍ]TULO /i);
  }
});

const agora = new Date("2026-12-08T12:00:00Z");
const antigo = (id) => {
  const t = textosReancorados.find((x) => x.id === id);
  const d = dispositivosDaLei(cc).find((x) => x.id === id);
  return {
    t,
    atual: d,
    velho: { ...d, texto: d.texto + t.cauda, versaoTexto: t.de },
  };
};

async function estadoAntigo() {
  const { t, atual, velho } = antigo("cc.1856.v1");
  const db = migrarLegado(undefined);
  assert.equal(await avaliarArtigo(db, velho, "entendi", agora), true);
  const outro = dispositivosDaLei(cc).find((d) => d.id === "cc.1857.v1");
  assert.equal(await avaliarArtigo(db, outro, "revisar", agora), true);
  const trecho = atual.texto.slice(10, 40);
  const naCauda = velho.texto.length - 5;
  db.grifos = [
    // Inteiro dentro do texto que ficou.
    {
      referenciaId: velho.id,
      versaoNormativa: velho.versaoNormativa,
      versaoTexto: t.de,
      inicio: 10,
      fim: 40,
      trecho,
      funcao: "regra",
    },
    // Invade a cauda: o que sobra é o fim do artigo.
    {
      referenciaId: velho.id,
      versaoNormativa: velho.versaoNormativa,
      versaoTexto: t.de,
      inicio: t.tamanho - 8,
      fim: t.tamanho + 12,
      trecho: velho.texto.slice(t.tamanho - 8, t.tamanho + 12),
    },
    // Só na cauda: some.
    {
      referenciaId: velho.id,
      versaoNormativa: velho.versaoNormativa,
      versaoTexto: t.de,
      inicio: naCauda,
      fim: naCauda + 5,
      trecho: velho.texto.slice(naCauda),
    },
    // Outro artigo: não muda.
    {
      referenciaId: outro.id,
      versaoNormativa: outro.versaoNormativa,
      versaoTexto: outro.versaoTexto,
      inicio: 0,
      fim: 4,
      trecho: outro.texto.slice(0, 4),
    },
  ];
  assert.equal(salvarNotaMarginal(db, velho, "minha nota", agora), true);
  db.sessao = {
    id: "s1",
    etapa: "recuperação",
    revisao: true,
    ids: ["cc.1856.v1@" + t.de, "cc.1857.v1@" + outro.versaoTexto],
    i: 0,
    perguntaId: "cc.1856.v1@" + t.de,
    aberta: true,
    rascunhos: { ["cc.1856.v1@" + t.de]: "rascunho" },
  };
  validarEstado(db, { conferirFsrs: true });
  return { db, t, atual, velho, outro };
}

test("a migração leva revisão, grifos, nota e rodada do art. 1.856 ao texto novo e não perde histórico (V17)", async () => {
  const { db, t, atual, velho, outro } = await estadoAntigo();
  const historico = structuredClone(
    db.revisoesArtigos[chaveDoArtigo(velho)].historico,
  );
  assert.equal(estadoDoArtigo(db, atual), undefined);
  assert.equal(reancorarTextos(db), true);
  validarEstado(db, { conferirFsrs: true });

  const revisao = estadoDoArtigo(db, atual);
  assert.equal(revisao.escolha, "entendi");
  assert.deepEqual(revisao.historico, historico);
  assert.equal(estadoDoArtigo(db, velho), undefined);
  assert.equal(estadoDoArtigo(db, outro).escolha, "revisar");

  // A nota segue o artigo.
  assert.equal(db.notasMarginais[atual.id].versaoTexto, t.para);
  assert.equal(db.notasMarginais[atual.id].texto, "minha nota");

  // Grifos: inteiro, recortado, descartado e o de outro artigo intacto.
  const marcas = grifosDoDispositivo(db.grifos, atual);
  assert.equal(marcas.length, 2);
  assert.equal(marcas[0].trecho, atual.texto.slice(10, 40));
  assert.equal(marcas[1].fim, atual.texto.length);
  assert.equal(marcas[1].trecho, atual.texto.slice(t.tamanho - 8));
  assert.equal(db.grifos.length, 3);
  assert.equal(grifosDoDispositivo(db.grifos, outro).length, 1);

  // A rodada aberta, o item atual e o rascunho acompanham a nova chave.
  const nova = "cc.1856.v1@" + t.para;
  assert.deepEqual(db.sessao.ids, [nova, "cc.1857.v1@" + outro.versaoTexto]);
  assert.equal(db.sessao.perguntaId, nova);
  assert.deepEqual(Object.keys(db.sessao.rascunhos), [nova]);
});

test("a migração é idempotente e não toca estado que já está na versão nova nem o de outros artigos", async () => {
  const { db } = await estadoAntigo();
  assert.equal(reancorarTextos(db), true);
  const depois = structuredClone(db);
  assert.equal(reancorarTextos(db), false);
  assert.deepEqual(db, depois);
  assert.equal(reancorarTextos(migrarLegado(undefined)), false);
  const limpo = migrarLegado(undefined);
  limpo.grifos = [];
  limpo.notasMarginais = {};
  assert.equal(reancorarTextos(limpo), false);
});

test("se a versão nova já tem registro, o da versão antiga fica como está, sem sobrescrever", async () => {
  const { db, atual, velho } = await estadoAntigo();
  assert.equal(await avaliarArtigo(db, atual, "revisar", agora), true);
  const novo = structuredClone(estadoDoArtigo(db, atual));
  reancorarTextos(db);
  assert.deepEqual(estadoDoArtigo(db, atual), novo);
  assert.ok(estadoDoArtigo(db, velho));
});

test("a cópia de segurança feita antes da E15 é reancorada ao importar (V17)", async () => {
  const { db, atual } = await estadoAntigo();
  const texto = exportarCopia(db, { agora });
  assert.match(texto, new RegExp(antigo("cc.1856.v1").t.de));
  const { estado } = lerCopia(texto);
  assert.equal(estadoDoArtigo(estado, atual).escolha, "entendi");
  assert.equal(grifosDoDispositivo(estado.grifos, atual).length, 2);
  assert.equal(
    estado.notasMarginais[atual.id].versaoTexto,
    antigo("cc.1856.v1").t.para,
  );
});
