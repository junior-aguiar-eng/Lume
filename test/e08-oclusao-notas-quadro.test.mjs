import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { dependeDaLeiIntegral } from "../src/app/leis.js";
import { criarCatalogo, recortarAcervo } from "../src/dados/catalogo.js";
import { exportarCopia, lerCopia } from "../src/dados/copia.js";
import { migrarLegado, validarEstado } from "../src/dados/migracao.js";
import {
  LIMITE_NOTA_MARGINAL,
  alterarGrifos,
  grifosDoDispositivo,
  meusGrifos,
  notaMarginalDoDispositivo,
  quadroDeMarcacoes,
  salvarNotaMarginal,
  textoDoLeitor,
} from "../src/dominio/grifos.js";
import { caderno, cadernoDoQuadro } from "../src/interface/caderno.js";
import { linhasDaNorma } from "../src/interface/grifos.js";
import {
  filtrosIniciaisDeGrifos,
  meusGrifosHtml,
} from "../src/interface/meus-grifos.js";
import { telaLei } from "../src/interface/tela-lei.js";

const ler = (padrao) =>
  globSync(padrao).map((f) => JSON.parse(readFileSync(f, "utf8")));
const catalogo = criarCatalogo(
  recortarAcervo(
    ler("acervo/*/*/*.json"),
    ler("acervo/dispositivos/*.json").map((d) => ({
      ...d,
      versaoTexto: createHash("sha256").update(d.texto).digest("hex"),
    })),
    {
      demonstracao: true,
      data: "2026-12-07",
      mapas: ler("acervo/mapas/*.json"),
    },
  ),
);

const EMOJI = /\p{Extended_Pictographic}/u;

function dispositivoImportado(id = "cc.1.v1") {
  const texto =
    "Art. 1º Toda pessoa é capaz de direitos e deveres na ordem civil.";
  return {
    id,
    sigla: "CC",
    diploma: "Código Civil",
    artigo: "1",
    ref: "CC, art. 1º",
    texto,
    tipo: "literal",
    situacao: "importado",
    versaoNormativa: "original",
    versaoTexto: createHash("sha256").update(texto).digest("hex"),
    localizacao: [
      { nivel: "Livro", numero: "I", titulo: "Das Pessoas" },
      { nivel: "Título", numero: "I", titulo: "Das Pessoas Naturais" },
      {
        nivel: "Capítulo",
        numero: "I",
        titulo: "Da Personalidade e da Capacidade",
      },
    ],
    url: "https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm",
  };
}

test("E08/V10: grifos livres na Lei funcionam em artigo curado, em recorte (contexto) e em artigo importado sem sessão ativa", () => {
  const db = migrarLegado(undefined);
  const cc1806 = catalogo.dispositivos.get("cc.1806.v1");
  const cpc616 = catalogo.dispositivos.get("cpc.616.v1");
  const imp = dispositivoImportado("cc.1.v1");

  const catalogoComImportado = {
    ...catalogo,
    dispositivos: new Map([...catalogo.dispositivos, [imp.id, imp]]),
    artigos: [...catalogo.artigos, imp],
  };

  // 1. Curado (literal) na Lei, sem sessão aberta.
  const trechoCurado = "instrumento público ou termo judicial";
  const textoCurado = textoDoLeitor(cc1806.texto);
  const iCurado = textoCurado.indexOf(trechoCurado);
  assert.ok(iCurado >= 0);
  assert.equal(
    alterarGrifos(
      db,
      {
        nome: "grifar",
        origem: "lei",
        referenciaId: cc1806.id,
        versaoNormativa: cc1806.versaoNormativa,
        versaoTexto: cc1806.versaoTexto,
        inicio: iCurado,
        fim: iCurado + trechoCurado.length,
        trecho: trechoCurado,
        funcao: "regra",
      },
      catalogoComImportado,
    ),
    true,
  );
  assert.equal(db.grifos.at(-1).escopo, undefined);

  // 2. Artigo de recorte com contexto diferente (cpc.616.v1): grava escopo "contexto".
  const contexto616 = textoDoLeitor(cpc616.contexto);
  const trecho616 = "Têm, contudo, legitimidade concorrente";
  const i616 = contexto616.indexOf(trecho616);
  assert.ok(i616 >= 0);
  assert.equal(
    alterarGrifos(
      db,
      {
        nome: "grifar",
        origem: "lei",
        referenciaId: cpc616.id,
        versaoNormativa: cpc616.versaoNormativa,
        versaoTexto: cpc616.versaoTexto,
        inicio: i616,
        fim: i616 + trecho616.length,
        trecho: trecho616,
        funcao: "quem",
      },
      catalogoComImportado,
    ),
    true,
  );
  assert.equal(db.grifos.at(-1).escopo, "contexto");
  assert.equal(grifosDoDispositivo(db.grifos, cpc616).length, 1);

  // 3. Artigo importado da lei integral: ancora em versaoTexto.
  const trechoImp = "capaz de direitos e deveres";
  const iImp = imp.texto.indexOf(trechoImp);
  assert.equal(
    alterarGrifos(
      db,
      {
        nome: "grifar",
        origem: "lei",
        referenciaId: imp.id,
        versaoNormativa: imp.versaoNormativa,
        versaoTexto: imp.versaoTexto,
        inicio: iImp,
        fim: iImp + trechoImp.length,
        trecho: trechoImp,
        funcao: "prazo",
      },
      catalogoComImportado,
    ),
    true,
  );
  assert.equal(grifosDoDispositivo(db.grifos, imp).length, 1);
  // Se a versão do texto mudar, o grifo não é reaplicado.
  assert.deepEqual(
    grifosDoDispositivo(db.grifos, {
      ...imp,
      versaoTexto: "0".repeat(64),
    }),
    [],
  );
  // Recusa ação com versaoTexto divergente.
  assert.equal(
    alterarGrifos(
      db,
      {
        nome: "grifar",
        origem: "lei",
        referenciaId: imp.id,
        versaoNormativa: imp.versaoNormativa,
        versaoTexto: "0".repeat(64),
        inicio: iImp,
        fim: iImp + trechoImp.length,
        trecho: trechoImp,
        funcao: "prazo",
      },
      catalogoComImportado,
    ),
    false,
  );

  // Remoção na Lei funciona normalmente.
  assert.equal(
    alterarGrifos(
      db,
      {
        nome: "remover-grifo",
        origem: "lei",
        referenciaId: imp.id,
        versaoNormativa: imp.versaoNormativa,
        versaoTexto: imp.versaoTexto,
        inicio: iImp,
        fim: iImp + trechoImp.length,
        trecho: trechoImp,
      },
      catalogoComImportado,
    ),
    true,
  );
  assert.equal(grifosDoDispositivo(db.grifos, imp).length, 0);
  assert.equal(
    meusGrifos(db.grifos, catalogoComImportado.dispositivos.values()).length,
    2,
  );
  validarEstado(db);
});

test("E08/V10: notas marginais curtas (<=280), migração, backup, lei integral e Caderno de Revisão", () => {
  const db = migrarLegado(undefined);
  const d = catalogo.dispositivos.get("cc.1806.v1");
  const imp = dispositivoImportado("cc.1.v1");
  const agora = new Date("2026-12-07T15:00:00.000Z");

  // Rejeita texto acima do limite de 280 caracteres.
  assert.equal(
    salvarNotaMarginal(db, d, "a".repeat(LIMITE_NOTA_MARGINAL + 1), agora),
    false,
  );
  assert.equal(notaMarginalDoDispositivo(db, d), null);

  // Salva nota válida (e faz trim).
  assert.equal(
    salvarNotaMarginal(
      db,
      d,
      "  Exige forma solene: escritura pública ou termo nos autos.  ",
      agora,
    ),
    true,
  );
  const salva = notaMarginalDoDispositivo(db, d);
  assert.ok(salva);
  assert.equal(
    salva.texto,
    "Exige forma solene: escritura pública ou termo nos autos.",
  );
  assert.equal(salva.versaoTexto, d.versaoTexto);
  assert.equal(salva.atualizadaEm.toISOString(), agora.toISOString());

  // Rejeita reaplicação se a versão do texto mudar.
  assert.equal(
    notaMarginalDoDispositivo(db, { ...d, versaoTexto: "f".repeat(64) }),
    null,
  );

  // Salva também em artigo importado: deve sinalizar dependência da lei integral.
  assert.equal(dependeDaLeiIntegral(db, catalogo.dispositivos), false);
  assert.equal(
    salvarNotaMarginal(
      db,
      imp,
      "Capacidade de direito independe de idade.",
      agora,
    ),
    true,
  );
  assert.equal(dependeDaLeiIntegral(db, catalogo.dispositivos), true);

  // Validação e cópia de segurança (round-trip completo preservando Date e escopo).
  validarEstado(db);
  const json = exportarCopia(db, { agora, visitou: true });
  const restaurada = lerCopia(json);
  assert.equal(
    restaurada.estado.notasMarginais[d.id].texto,
    "Exige forma solene: escritura pública ou termo nos autos.",
  );
  assert.ok(
    restaurada.estado.notasMarginais[d.id].atualizadaEm instanceof Date,
  );
  assert.equal(
    restaurada.estado.notasMarginais[imp.id].texto,
    "Capacidade de direito independe de idade.",
  );

  // Caderno de revisão inclui a nota marginal do dispositivo ancorado.
  const unidade = catalogo.unidades.find(
    (u) => u.id === "civil.sucessoes.aceitacao-renuncia",
  );
  const doc = caderno(unidade, catalogo.dispositivos, db.notasMarginais);
  assert.match(doc, /Sua nota marginal:/);
  assert.match(
    doc,
    /Exige forma solene: escritura pública ou termo nos autos\./,
  );
  assert.doesNotMatch(doc, EMOJI);

  // Validação rejeita notas inválidas.
  assert.throws(
    () =>
      validarEstado({
        ...db,
        notasMarginais: {
          [d.id]: {
            ...db.notasMarginais[d.id],
            texto: "x".repeat(LIMITE_NOTA_MARGINAL + 1),
          },
        },
      }),
    /notasMarginais/,
  );

  // Texto vazio remove a nota marginal.
  assert.equal(salvarNotaMarginal(db, d, "   ", agora), true);
  assert.equal(notaMarginalDoDispositivo(db, d), null);
});

test("E08/V10: Modo Oclusão na Lei oculta trechos curados e grifos sem aninhar botões", () => {
  const db = migrarLegado(undefined);
  const d1807 = catalogo.dispositivos.get("cc.1807.v1");
  const texto1807 = textoDoLeitor(d1807.texto);
  const trechoPrazo = "prazo razoável, não maior de trinta dias";
  const i = texto1807.indexOf(trechoPrazo);
  assert.ok(i >= 0);
  assert.equal(
    alterarGrifos(
      db,
      {
        nome: "grifar",
        origem: "lei",
        referenciaId: d1807.id,
        versaoNormativa: d1807.versaoNormativa,
        versaoTexto: d1807.versaoTexto,
        inicio: i,
        fim: i + trechoPrazo.length,
        trecho: trechoPrazo,
        funcao: "prazo",
      },
      catalogo,
    ),
    true,
  );

  const htmlTodos = telaLei(
    db,
    catalogo,
    {
      selecao: "civil.sucessoes.aceitacao-renuncia",
      artigo: "cc.1806.v1",
      lente: "texto",
      oclusaoLei: {
        ativa: true,
        funcao: "todos",
        reveladas: new Set(),
        todasReveladas: false,
      },
    },
    () => "",
    new Date("2026-12-07T15:00:00.000Z"),
    false,
  );
  assert.match(htmlTodos, /Sair da oclusão/);
  assert.match(htmlTodos, /data-oclusao-barra/);
  // Contém tanto tarja do trecho curado (cc.1806.v1) quanto tarja do grifo (cc.1807.v1).
  assert.match(
    htmlTodos,
    /class="oclusao-tarja oclusao-trecho"[^>]*data-oclusao-tarja="t:cc\.1806\.v1:/,
  );
  assert.match(
    htmlTodos,
    /class="oclusao-tarja oclusao-prazo"[^>]*data-oclusao-tarja="g:cc\.1807\.v1:/,
  );
  // Em modo oclusão, a barra do marca-texto da Lei não aparece para evitar conflito.
  assert.doesNotMatch(htmlTodos, /data-barra-grifo/);
  assert.doesNotMatch(htmlTodos, EMOJI);

  // Filtro "prazo" oculta apenas grifos de prazo (não os trechos curados).
  const htmlPrazo = telaLei(
    db,
    catalogo,
    {
      selecao: "civil.sucessoes.aceitacao-renuncia",
      artigo: "cc.1806.v1",
      lente: "texto",
      oclusaoLei: {
        ativa: true,
        funcao: "prazo",
        reveladas: new Set(),
        todasReveladas: false,
      },
    },
    () => "",
    new Date("2026-12-07T15:00:00.000Z"),
    false,
  );
  assert.match(htmlPrazo, /data-oclusao-tarja="g:cc\.1807\.v1:/);
  assert.doesNotMatch(htmlPrazo, /data-oclusao-tarja="t:cc\.1806\.v1:/);

  // Garante que linhasDaNorma nunca aninha <button> dentro de <button> quando há remissão + oclusão.
  const comRemissao = linhasDaNorma(
    "Aplica-se o art. 1.814 no prazo de 30 dias.",
    [],
    [
      {
        inicio: 12,
        fim: 22,
        destinoId: "cc.1814.v1",
        destinoRef: "CC, art. 1.814",
      },
    ],
    undefined,
    [
      {
        inicio: 10,
        fim: 25,
        funcao: "regra",
        chave: "k1",
        revelada: false,
      },
    ],
  );
  assert.match(comRemissao, /data-oclusao-tarja="k1"/);
  assert.doesNotMatch(comRemissao, /<button[^>]*>[\s\S]*<button/);
});

test("E08/V10: Quadro automático de Prazos, Exceções e Legitimados combina grifos e acervo e gera HTML offline", () => {
  const db = migrarLegado(undefined);
  const d1815 = catalogo.dispositivos.get("cc.1815.v1");
  const texto1815 = textoDoLeitor(d1815.texto);
  const prazo = "quatro anos";
  const i = texto1815.indexOf(prazo);
  assert.ok(i >= 0);
  alterarGrifos(
    db,
    {
      nome: "grifar",
      origem: "lei",
      referenciaId: d1815.id,
      versaoNormativa: d1815.versaoNormativa,
      versaoTexto: d1815.versaoTexto,
      inicio: i,
      fim: i + prazo.length,
      trecho: prazo,
      funcao: "prazo",
    },
    catalogo,
  );
  // Grifo de "regra" não entra no Quadro de Prazos, Exceções e Legitimados.
  const regra = "A exclusão do herdeiro";
  const j = texto1815.indexOf(regra);
  alterarGrifos(
    db,
    {
      nome: "grifar",
      origem: "lei",
      referenciaId: d1815.id,
      versaoNormativa: d1815.versaoNormativa,
      versaoTexto: d1815.versaoTexto,
      inicio: j,
      fim: j + regra.length,
      trecho: regra,
      funcao: "regra",
    },
    catalogo,
  );

  const quadroDiploma = quadroDeMarcacoes(db, catalogo, {
    agrupar: "diploma",
    categoria: "todas",
    sigla: "todos",
  });
  assert.ok(quadroDiploma.total > 1);
  const todosItens = quadroDiploma.grupos.flatMap((g) => g.itens);
  assert.ok(
    todosItens.some(
      (item) =>
        item.origem === "grifo" &&
        item.categoria === "prazo" &&
        item.trecho === "quatro anos",
    ),
  );
  assert.ok(
    todosItens.some(
      (item) => item.origem === "conferido" || item.origem === "amostra",
    ),
  );
  assert.equal(
    todosItens.some((item) => item.trecho === regra),
    false,
  );

  // Agrupamento por unidade e filtro por categoria.
  const quadroUnidade = quadroDeMarcacoes(db, catalogo, {
    agrupar: "unidade",
    categoria: "prazo",
    sigla: "todos",
  });
  assert.ok(quadroUnidade.total >= 1);
  assert.ok(
    quadroUnidade.grupos
      .flatMap((g) => g.itens)
      .every((item) => item.categoria === "prazo"),
  );

  // Renderização na lente Meus grifos -> Quadro.
  const htmlQuadro = meusGrifosHtml(db, catalogo, {
    ...filtrosIniciaisDeGrifos,
    visao: "quadro",
  });
  assert.match(htmlQuadro, /Quadro de prazos, exceções e legitimados/);
  assert.match(htmlQuadro, /class="quadro-tabela"/);
  assert.match(htmlQuadro, /Seu grifo/);
  assert.match(htmlQuadro, /Acervo/);
  assert.match(htmlQuadro, /Abrir na Lei/);
  assert.match(htmlQuadro, /data-a="caderno-quadro\/imprimir"/);
  assert.match(htmlQuadro, /data-a="caderno-quadro\/baixar"/);
  assert.doesNotMatch(htmlQuadro, EMOJI);

  // Documento HTML offline do Quadro.
  const doc = cadernoDoQuadro(quadroDiploma, new Date("2026-12-07T15:00:00Z"));
  assert.match(doc, /^<!doctype html>/);
  assert.match(doc, /Quadro de Prazos, Exceções e Legitimados/);
  assert.match(doc, /quatro anos/);
  assert.match(doc, /Seu grifo/);
  assert.match(doc, /Acervo/);
  assert.doesNotMatch(doc, /<script|<link/i);
  assert.doesNotMatch(doc, EMOJI);
});
