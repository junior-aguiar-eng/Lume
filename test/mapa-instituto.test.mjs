import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import { Rating } from "ts-fsrs";
import { criarCatalogo, recortarAcervo } from "../src/dados/catalogo.js";
import { validarAcervo } from "../src/dados/contrato.js";
import { migrarLegado, validarEstado } from "../src/dados/migracao.js";
import {
  agirNoContraste,
  estadoDoContraste,
  etapaFraca,
  etapasDoMapa,
  etapaSugerida,
  integracao,
  pontesDoArtigo,
  praticasDoMapa,
  unidadeLigadaDaEtapa,
} from "../src/dominio/mapa-instituto.js";
import { mapaDoInstitutoHtml } from "../src/interface/mapa-instituto.js";
import { avaliar } from "../src/dominio/revisao.js";
import {
  avaliarCaso,
  casosIntegrados,
  chaveDoCaso,
  estadoDoCaso,
} from "../src/dominio/revisao-casos.js";
import { agir, filaDeRevisao } from "../src/dominio/sessao.js";
import { telaLei } from "../src/interface/tela-lei.js";
import { tela } from "../src/interface/telas.js";
import { resumirProgresso } from "../src/dados/copia.js";

const ler = (padrao) =>
  globSync(padrao).map((f) => ({
    caminho: f.replaceAll("\\", "/"),
    dado: JSON.parse(readFileSync(f, "utf8")),
  }));
const dado = ({ dado }) => dado;
const unidades = ler("acervo/*/*/*.json");
const dispositivos = ler("acervo/dispositivos/*.json");
const arquivosDeMapa = ler("acervo/mapas/*.json");

// O build acrescenta ao caso a versão do conteúdo, que identifica o cartão.
function versionar(mapa) {
  const copia = globalThis.structuredClone(mapa);
  for (const caso of copia.casos)
    caso.versao = createHash("sha256")
      .update(JSON.stringify({ fatos: caso.fatos, quesitos: caso.quesitos }))
      .digest("hex");
  return copia;
}
const versaoTexto = "b".repeat(64);
function montar({ demonstracao = true, mapas = arquivosDeMapa, data } = {}) {
  return criarCatalogo(
    recortarAcervo(
      unidades.map(dado),
      dispositivos.map((d) => ({ ...d.dado, versaoTexto })),
      {
        demonstracao,
        data: data ?? "2026-12-05",
        mapas: mapas.map((m) => versionar(m.dado)),
      },
    ),
  );
}
const catalogo = montar();
const mapa = catalogo.mapas[0];
const agora = new Date("2026-12-05T12:00:00Z");
const dias = (n) => new Date(+agora + n * 864e5);
const vazio = () => migrarLegado(undefined);

test("o mapa de Sucessões segue o contrato e traz oito etapas e um caso integrado", () => {
  validarAcervo(unidades, dispositivos, arquivosDeMapa);
  assert.equal(mapa.etapas.length, 8);
  assert.equal(mapa.situacao, "amostra");
  assert.equal(mapa.conferencia, null);
  assert.equal(mapa.casos.length, 1);
});

function invalidar(alterar) {
  const copia = globalThis.structuredClone(arquivosDeMapa[0]);
  alterar(copia.dado);
  return () => validarAcervo(unidades, dispositivos, [copia]);
}

test("o contrato recusa etapa, referência, nota e caso inválidos pelo campo", () => {
  assert.throws(
    invalidar((m) => (m.etapas[0].funcao = "outra")),
    /etapas\[0\]\.funcao/,
  );
  assert.throws(
    invalidar((m) => (m.etapas[0].cc[0].id = "cc.0.v1")),
    /Referência ausente: cc\.0\.v1/,
  );
  assert.throws(
    invalidar((m) => (m.etapas[0].cc[0].id = "cpc.48.v1")),
    /diploma fora do lado CC/,
  );
  assert.throws(
    invalidar((m) => (m.etapas[1].cc[0].id = "cc.1784.v1")),
    /referência pendente não leva ID|Referência ausente|papel/,
  );
  assert.throws(
    invalidar((m) => (m.etapas[0].cpc = [])),
    /etapas\[0\]\.cpc: lista não vazia/,
  );
  assert.throws(
    invalidar((m) => (m.etapas[2].notas[0].natureza = "opiniao")),
    /natureza/,
  );
  assert.throws(
    invalidar((m) => delete m.etapas[2].notas[0].fonte),
    /fonte/,
  );
  assert.throws(
    invalidar((m) => (m.casos[0].etapas = ["nao.existe"])),
    /etapa ausente/,
  );
  assert.throws(
    invalidar((m) => (m.situacao = "conferido")),
    /conferencia/,
  );
});

test("o caso integrado exige fontes dos dois diplomas, nas etapas que ele cita", () => {
  assert.throws(
    invalidar((m) => {
      m.casos[0].quesitos = m.casos[0].quesitos.slice(0, 1);
      m.casos[0].quesitos[0].fontes = ["cpc.48.v1"];
    }),
    /exige fontes do CC e do CPC/,
  );
  assert.throws(
    invalidar((m) => (m.casos[0].quesitos[0].fontes = ["cc.9999.v1"])),
    /cc\.9999\.v1|exige fontes|ausente/,
  );
});

test("só o mapa conferido chega ao estudo, e a amostra só à demonstração", () => {
  const estudo = montar({ demonstracao: false });
  assert.deepEqual(estudo.mapas, []);
  // Os dispositivos que só o mapa cita saem com ele.
  for (const id of ["cc.1785.v1", "cc.1796.v1", "cpc.48.v1", "cpc.611.v1"])
    assert.equal(estudo.dispositivos.has(id), false, id);
  assert.ok(catalogo.dispositivos.has("cc.1796.v1"));
  const conferido = globalThis.structuredClone(arquivosDeMapa[0]);
  conferido.dado.situacao = "conferido";
  conferido.dado.conferencia = {
    responsavel: "teste",
    data: "2026-12-04",
  };
  assert.equal(
    montar({ demonstracao: false, mapas: [conferido] }).mapas.length,
    1,
  );
  // Conferência futura não libera.
  conferido.dado.conferencia.data = "2027-01-01";
  assert.equal(
    montar({ demonstracao: false, mapas: [conferido] }).mapas.length,
    0,
  );
});

test("um mapa com referência vencida sai do recorte inteiro", () => {
  const vencido = dispositivos.map((d) =>
    d.dado.id === "cc.1796.v1"
      ? { ...d.dado, vigenteAte: "2026-01-01", versaoTexto }
      : { ...d.dado, versaoTexto },
  );
  const c = criarCatalogo(
    recortarAcervo(unidades.map(dado), vencido, {
      demonstracao: true,
      data: "2026-12-05",
      mapas: arquivosDeMapa.map(dado),
    }),
  );
  assert.equal(c.mapas.length, 0);
});

test("a unidade encontra o mapa do seu instituto", () => {
  const unidade = catalogo.unidades.find((u) => u.instituto === "Sucessões");
  assert.equal(catalogo.mapaDaUnidade(unidade).id, mapa.id);
  assert.equal(
    catalogo.mapaDaUnidade({ ramo: "X", instituto: "Y" }),
    undefined,
  );
});

test("etapas sem estudo ficam não iniciadas, com os pendentes contados à parte", () => {
  const etapas = etapasDoMapa(vazio(), catalogo, mapa, agora);
  assert.equal(etapas.length, 8);
  assert.ok(etapas.every((e) => e.situacao === "nova"));
  const segunda = etapas[1];
  assert.equal(segunda.cc.pendentes, 1);
  assert.equal(segunda.cc.cadastrados, 0);
  assert.equal(segunda.cc.dominio, undefined);
  assert.deepEqual(integracao(etapas), { integradas: 0, total: 8 });
  assert.equal(etapaFraca(etapas), undefined);
});

async function comCartoes(db, ids) {
  for (const id of ids)
    db.cards[id] = (await avaliar(null, Rating.Easy, dias(-3))).card;
}

test("uma etapa só é integrada com domínio medido nos dois diplomas", async () => {
  const db = vazio();
  const cc = catalogo.perguntasDoArtigo(catalogo.artigo("CC", "1.813"));
  const cpc = catalogo.perguntasDoArtigo(catalogo.artigo("CPC", "616"));
  assert.ok(cc.length && cpc.length);
  await comCartoes(
    db,
    cc.map((p) => p.id),
  );
  let quinta = etapasDoMapa(db, catalogo, mapa, agora)[4];
  assert.equal(quinta.situacao, "parcial");
  assert.ok(quinta.cc.dominio > 0 && quinta.cpc.dominio === undefined);
  await comCartoes(
    db,
    cpc.map((p) => p.id),
  );
  const etapas = etapasDoMapa(db, catalogo, mapa, agora);
  quinta = etapas[4];
  assert.equal(quinta.situacao, "integrada");
  assert.equal(integracao(etapas).integradas >= 1, true);
});

test("a etapa fraca é a de menor domínio entre as iniciadas, e o lado sem medida pesa zero", async () => {
  const db = vazio();
  const cc = catalogo.perguntasDoArtigo(catalogo.artigo("CC", "1.813"));
  await comCartoes(
    db,
    cc.map((p) => p.id),
  );
  const fraca = etapaFraca(etapasDoMapa(db, catalogo, mapa, agora));
  assert.equal(fraca.etapa.n, 5);
  assert.equal(fraca.lado, "CPC");
  assert.equal(fraca.dominio, 0);
});

test("as pontes de um artigo levam ao outro diploma e acusam o que falta cadastrar", () => {
  const [ponte] = pontesDoArtigo(catalogo, catalogo.artigo("CC", "1.796"));
  assert.equal(ponte.etapa.id, "civil.sucessoes.mapa.abertura-inventario");
  assert.deepEqual(
    ponte.artigos.map((a) => a.ref),
    [
      "CPC, art. 610",
      "CPC, art. 611",
      "CPC, art. 615",
      "CPC, art. 616, caput e VI",
    ],
  );
  const foro = pontesDoArtigo(catalogo, catalogo.artigo("CPC", "48"))[0];
  assert.deepEqual(
    foro.artigos.map((a) => a.ref),
    ["CC, art. 1.784", "CC, art. 1.785"],
  );
  // O art. 1.814 não está em nenhuma etapa do mapa.
  assert.deepEqual(
    pontesDoArtigo(catalogo, catalogo.artigo("CC", "1.814")),
    [],
  );
  // Sem mapa no catálogo, nenhuma ponte.
  assert.deepEqual(
    pontesDoArtigo(
      { mapas: [], dispositivos: new Map() },
      { sigla: "CC", artigo: "1" },
    ),
    [],
  );
});

const item = () => casosIntegrados(catalogo)[0];

test("avaliar o caso cria cartão próprio e registra o resultado como caso", async () => {
  const db = vazio();
  assert.equal(await avaliarCaso(db, item(), "talvez", agora), false);
  assert.equal(await avaliarCaso(db, item(), "errei", agora), true);
  const registro = estadoDoCaso(db, item().caso);
  assert.equal(registro.card.reps, 1);
  assert.equal(registro.escolha, "errei");
  assert.equal(db.casos.length, 1);
  assert.deepEqual(
    {
      u: db.casos[0].unidadeId,
      c: db.casos[0].casoId,
      a: db.casos[0].acerto,
      r: db.casos[0].revisao,
    },
    { u: mapa.id, c: item().caso.id, a: false, r: false },
  );
  assert.deepEqual(Object.keys(db.cards), []);
  // Enquanto não vence, o caso não é avaliado de novo.
  assert.equal(await avaliarCaso(db, item(), "acertei", agora), false);
  assert.equal(db.casos.length, 1);
  assert.equal(await avaliarCaso(db, item(), "acertei", dias(2)), true);
  assert.equal(db.casos.at(-1).revisao, true);
  assert.equal(estadoDoCaso(db, item().caso).historico.length, 2);
  validarEstado(db, { conferirFsrs: true });
});

test("o caso vencido entra na fila de Revisar e a rodada o avalia", async () => {
  const db = vazio();
  await avaliarCaso(db, item(), "errei", agora);
  const chave = chaveDoCaso(item().caso);
  const vencimento = estadoDoCaso(db, item().caso).card.dueAt;
  assert.deepEqual(
    filaDeRevisao(
      db,
      [],
      [],
      new Date(+vencimento - 1),
      casosIntegrados(catalogo),
    ),
    [],
  );
  const depois = new Date(+vencimento + 1);
  assert.deepEqual(
    filaDeRevisao(db, [], [], depois, casosIntegrados(catalogo)),
    [chave],
  );
  const iniciar = (a, id) =>
    agir(db, a, undefined, [], depois, id, [], catalogo.mapas);
  assert.equal(await iniciar("revisar"), undefined);
  assert.deepEqual(db.sessao.ids, [chave]);
  // Antes de revelar, nenhuma nota vale.
  assert.equal(await iniciar("caso-acerto", chave), false);
  assert.equal(await iniciar("abrir", chave), undefined);
  assert.equal(db.sessao.aberta, true);
  assert.equal(await iniciar("caso-acerto", chave), undefined);
  assert.equal(estadoDoCaso(db, item().caso).historico.length, 2);
  assert.equal(db.casos.at(-1).acerto, true);
  assert.equal(db.casos.at(-1).revisao, true);
  assert.equal(db.sessao.etapa, "conclusão");
});

test("mudar o conteúdo do caso cria outro cartão e retira o antigo da fila", async () => {
  const db = vazio();
  await avaliarCaso(db, item(), "errei", agora);
  const alterado = globalThis.structuredClone(arquivosDeMapa[0]);
  alterado.dado.casos[0].fatos += " Ana tinha dois filhos.";
  const novo = montar({ mapas: [alterado] });
  const depois = dias(30);
  assert.deepEqual(
    filaDeRevisao(db, [], [], depois, casosIntegrados(novo)),
    [],
  );
  assert.equal(estadoDoCaso(db, casosIntegrados(novo)[0].caso), undefined);
  // O histórico do cartão antigo permanece.
  assert.equal(estadoDoCaso(db, item().caso).historico.length, 1);
});

test("a cópia de segurança valida e conta os cartões de caso", async () => {
  const db = vazio();
  await avaliarCaso(db, item(), "acertei", agora);
  validarEstado(db, { conferirFsrs: true });
  const resumo = resumirProgresso(db);
  assert.equal(resumo.cartoes, 1);
  assert.equal(resumo.avaliacoes, 2);
  const falso = globalThis.structuredClone(db);
  const [chave] = Object.keys(falso.revisoesCasos);
  falso.revisoesCasos["caso:x:" + "c".repeat(64)] = falso.revisoesCasos[chave];
  assert.throws(() => validarEstado(falso), /revisoesCasos/);
  const errada = globalThis.structuredClone(db);
  errada.revisoesCasos[chave].escolha = "entendi";
  assert.throws(() => validarEstado(errada), /escolha/);
});

const estadoLei = (extra = {}) => ({
  consulta: "",
  selecao: "civil.sucessoes.aceitacao-renuncia",
  artigo: "cc.1796.v1",
  modo: "unidade",
  lente: "instituto",
  ...extra,
});

test("o mapa do instituto só abre onde há mapa e traz etapas, aviso e a lei lado a lado", () => {
  const html = telaLei(vazio(), catalogo, estadoLei(), () => "", agora, true);
  // Sem seletor de lentes (R03): o mapa sai pelo "Voltar ao texto".
  assert.match(html, /data-a="lei-lente\/texto">Voltar ao texto/);
  assert.match(html, /Sucessões, do óbito à partilha/);
  assert.match(html, /0 de 8 etapas integradas/);
  assert.match(html, /Mapa em demonstração[^<]*conferência humana/);
  assert.equal((html.match(/class="mapa-meio"/g) ?? []).length, 8);
  // A etapa escolhida mostra a lei dos dois diplomas, inalterada.
  const etapa = telaLei(
    vazio(),
    catalogo,
    estadoLei({ etapaDoMapa: "civil.sucessoes.mapa.abertura-inventario" }),
    () => "",
    agora,
    true,
  );
  assert.match(etapa, /Etapa 3 · Abertura do inventário/);
  for (const trecho of [
    "instaurar-se-á inventário do patrimônio hereditário",
    "deve ser instaurado dentro de 2 (dois) meses",
    "Havendo testamento ou interessado incapaz",
  ])
    assert.match(etapa, new RegExp(trecho.replace(/[()]/g, "\\$&")));
  assert.match(etapa, /Interpretação\./);
  assert.match(etapa, /Jurisprudência\./);
  assert.match(etapa, /Pendente de conferência/);
  // Sem a lente pedida, o texto continua sendo o padrão.
  const semMapa = telaLei(
    vazio(),
    montar({ mapas: [] }),
    estadoLei(),
    () => "",
    agora,
    true,
  );
  assert.doesNotMatch(semMapa, /Voltar ao texto/);
  assert.doesNotMatch(semMapa, /lei-instituto/);
});

test("dispositivos pendentes aparecem como tais, sem texto nem link", () => {
  const html = telaLei(
    vazio(),
    catalogo,
    estadoLei({ etapaDoMapa: "civil.sucessoes.mapa.administracao" }),
    () => "",
    agora,
    true,
  );
  assert.match(html, /CC, art\. 1\.797/);
  assert.match(html, /CPC, arts\. 613 e 614/);
  assert.match(html, /Cadastro pendente de conferência na fonte oficial/);
  const area = html.slice(html.indexOf('id="mapa-detalhe"'));
  assert.doesNotMatch(
    area.slice(0, area.indexOf("</section>")),
    /data-a="artigo\//,
  );
});

test("a etapa é acessível: botões com estado, barras com rótulo e texto em lista", () => {
  const html = telaLei(vazio(), catalogo, estadoLei(), () => "", agora, true);
  assert.match(
    html,
    /<ol class="mapa-etapas" aria-label="Etapas do instituto">/,
  );
  assert.match(html, /aria-pressed="true" aria-controls="mapa-detalhe"/);
  assert.match(html, /role="img" aria-label="CC: sem domínio medido"/);
  assert.match(html, /<details[^>]*open[^>]*><summary>Texto da lei<\/summary>/);
  // Nenhum rótulo depende só da cor: a situação da etapa tem texto.
  assert.match(html, /Não iniciada/);
});

test("a margem marca a ponte e o painel liga o artigo à etapa", () => {
  const html = telaLei(
    vazio(),
    catalogo,
    estadoLei({ lente: "texto", artigo: "cc.1796.v1" }),
    () => "",
    agora,
    true,
  );
  assert.match(html, /lei-ponte">Ponte · CPC, art\. 610</);
  assert.match(html, /Ponte CC × CPC/);
  assert.match(html, /data-lente="instituto"/);
  const outro = telaLei(
    vazio(),
    catalogo,
    estadoLei({ lente: "texto", artigo: "cc.1814.v1" }),
    () => "",
    agora,
    true,
  );
  assert.doesNotMatch(outro, /Ponte CC × CPC/);
});

test("Revisar descreve o caso vencido sem revelar a solução antes da hora", async () => {
  const db = vazio();
  await avaliarCaso(db, item(), "errei", agora);
  const depois = new Date(+estadoDoCaso(db, item().caso).card.dueAt + 1);
  const contexto = {
    catalogo,
    demonstracao: true,
    perguntas: catalogo.perguntas,
    now: depois,
  };
  const fila = tela(db, "Revisar", contexto);
  assert.match(fila, /1 caso integrado para revisar agora/);
  await agir(
    db,
    "revisar",
    undefined,
    catalogo.perguntas,
    depois,
    undefined,
    [],
    catalogo.mapas,
  );
  const antes = tela(db, "Revisar", contexto);
  assert.match(antes, /Ana morreu em 10 de março/);
  assert.match(antes, /Revelar solução/);
  assert.doesNotMatch(antes, /Maceió\. O último domicílio/);
  const id = db.sessao.ids[0];
  await agir(
    db,
    "abrir",
    undefined,
    catalogo.perguntas,
    depois,
    id,
    [],
    catalogo.mapas,
  );
  const aberta = tela(db, "Revisar", contexto);
  assert.match(aberta, /Maceió\. O último domicílio/);
  assert.match(aberta, /CC, art\. 1\.785/);
  assert.match(aberta, /CPC, art\. 611/);
  assert.match(aberta, /data-a="caso-acerto"/);
  assert.match(aberta, /data-a="caso-erro"/);
});

test("contrato valida unidadeLigadaId e contrastes orientados por dados (D21, D22, A42)", () => {
  assert.throws(
    invalidar((m) => (m.etapas[0].unidadeLigadaId = "unidade.inexistente")),
    /unidadeLigadaId: unidade ausente/,
  );
  assert.throws(
    invalidar((m) => (m.contrastes[0].etapas = ["etapa.inexistente"])),
    /contrastes\[0\]\.etapas\[0\]: etapa ausente/,
  );
  assert.throws(
    invalidar(
      (m) => (m.contrastes[0].opcoes = m.contrastes[0].opcoes.slice(0, 1)),
    ),
    /contrastes\[0\]\.opcoes: o contraste exige ao menos duas opções/,
  );
  assert.throws(
    invalidar(
      (m) =>
        (m.contrastes[0].hipoteses = m.contrastes[0].hipoteses.slice(0, 1)),
    ),
    /contrastes\[0\]\.hipoteses: o contraste exige ao menos duas hipóteses/,
  );
  assert.throws(
    invalidar((m) => (m.contrastes[0].hipoteses[0].gabarito = "opcao-falsa")),
    /gabarito: opção de gabarito ausente/,
  );
  assert.throws(
    invalidar((m) => (m.contrastes[0].hipoteses[0].fontes = ["cc.9999.v1"])),
    /fontes\[0\]: Referência ausente/,
  );
});

test("Consulta livre, etapa Sugerida, unidadeLigadaId e marco de conclusão N/N (D19, D21, A42)", async () => {
  const db = vazio();
  const etapas = etapasDoMapa(db, catalogo, mapa, agora);
  const sugerida = etapaSugerida(etapas);
  assert.equal(sugerida.etapa.id, "civil.sucessoes.mapa.foro");
  const etapaLigada = mapa.etapas.find(
    (e) => e.id === "civil.sucessoes.mapa.aceitacao-credores",
  );
  assert.equal(
    unidadeLigadaDaEtapa(etapaLigada, catalogo)?.id,
    "civil.sucessoes.aceitacao-renuncia",
  );
  assert.equal(unidadeLigadaDaEtapa(mapa.etapas[0], catalogo), undefined);

  const html = mapaDoInstitutoHtml(db, catalogo, mapa, etapaLigada.id, agora);
  assert.match(html, /Consulta livre/);
  assert.match(html, /Sugerida/);
  assert.match(html, /data-unidade="civil\.sucessoes\.aceitacao-renuncia"/);
  assert.match(html, /Estudar unidade →/);
  assert.doesNotMatch(html, /data-mapa-conclusao/);

  // Marco de conclusão N/N aparece quando todas as etapas ficam integradas,
  // independentemente do instituto (ex.: mapa sintético de 2 etapas).
  const etapaB = {
    ...structuredClone(mapa.etapas[4]),
    id: "civil.prescricao.mapa.efeitos",
    titulo: "Efeitos da interrupção",
  };
  const mapaDois = {
    ...structuredClone(mapa),
    id: "civil.prescricao.mapa",
    instituto: "Prescrição",
    titulo: "Prescrição em duas etapas",
    etapas: [mapa.etapas[4], etapaB],
    casos: [
      {
        ...structuredClone(mapa.casos[0]),
        id: "civil.prescricao.mapa.caso-a",
        versao: "a".repeat(64),
        etapas: [mapa.etapas[4].id],
      },
      {
        ...structuredClone(mapa.casos[0]),
        id: "civil.prescricao.mapa.caso-b",
        versao: "c".repeat(64),
        etapas: [etapaB.id],
      },
    ],
    contrastes: [
      {
        id: "civil.prescricao.mapa.contraste-interrupcao",
        etapas: [mapa.etapas[4].id],
        titulo: "Sem interrupção × Com interrupção",
        cenario: "Crédito vence em 2024 com prazo de 3 anos.",
        pergunta: "Quando termina o prazo?",
        opcoes: [
          { id: "mantem", rotulo: "Em 2027, sem reinício" },
          {
            id: "reinicia",
            rotulo: "Reinicia por inteiro da causa interruptiva",
          },
        ],
        hipoteses: [
          {
            id: "sem",
            rotulo: "Sem evento",
            fatoVariavel: "Nenhuma causa interruptiva ocorre.",
            gabarito: "mantem",
            resultado: "O prazo consuma-se em 2027.",
            explicacao: "Sem causa interruptiva, o prazo corre continuamente.",
            fontes: ["cc.1813.v1"],
          },
          {
            id: "com",
            rotulo: "Com interrupção",
            fatoVariavel: "Há despacho citatório válido.",
            gabarito: "reinicia",
            resultado: "O prazo recomeça por inteiro.",
            explicacao: "A interrupção zera o tempo decorrido.",
            fontes: ["cpc.616.v1"],
          },
        ],
      },
    ],
  };
  // Avalia apenas o caso B: caso A permanece sem avaliação (isolamento por casoId).
  await avaliarCaso(
    db,
    { mapa: mapaDois, caso: mapaDois.casos[1] },
    "acertei",
    agora,
  );
  assert.equal(estadoDoCaso(db, mapaDois.casos[0]), undefined);
  assert.equal(estadoDoCaso(db, mapaDois.casos[1])?.escolha, "acertei");
  assert.equal(praticasDoMapa(db, mapaDois, {}).casosConcluidos, 1);

  // Integra os dois lados das duas etapas para acionar o marco N/N.
  await comCartoes(db, [
    ...catalogo
      .perguntasDoArtigo(catalogo.artigo("CC", "1.813"))
      .map((p) => p.id),
    ...catalogo
      .perguntasDoArtigo(catalogo.artigo("CPC", "616"))
      .map((p) => p.id),
  ]);
  const htmlCompleto = mapaDoInstitutoHtml(
    db,
    catalogo,
    mapaDois,
    mapaDois.etapas[0].id,
    agora,
  );
  assert.match(htmlCompleto, /data-mapa-conclusao/);
  assert.match(htmlCompleto, /2 de 2 etapas concluídas/);
  assert.match(htmlCompleto, /Sem interrupção × Com interrupção/);
});

test("Contraste exige previsão antes de conferir e preserva prática concluída ao refazer (D19, D22, A42)", () => {
  const c = mapa.contrastes[0];
  let estado = {};
  // Alternar hipóteses não conclui nada silenciosamente.
  estado = agirNoContraste(estado, c, {
    tipo: "hipotese",
    hipoteseId: "indignidade",
  });
  assert.equal(estadoDoContraste(estado, c).conferidas, 0);
  assert.equal(estadoDoContraste(estado, c).jaConcluido, false);

  // Conferir sem opção gera aviso e mantém sem conferência.
  estado = agirNoContraste(estado, c, {
    tipo: "conferir",
    hipoteseId: "indignidade",
  });
  assert.match(
    estadoDoContraste(estado, c).hipoteses.indignidade.aviso,
    /Escolha uma previsão/,
  );
  assert.equal(estadoDoContraste(estado, c).conferidas, 0);

  // Conferir ambas as hipóteses marca jaConcluido e conta na prática.
  estado = agirNoContraste(estado, c, {
    tipo: "escolher",
    hipoteseId: "indignidade",
    opcaoId: "carla-daniel",
  });
  estado = agirNoContraste(estado, c, {
    tipo: "conferir",
    hipoteseId: "indignidade",
  });
  estado = agirNoContraste(estado, c, {
    tipo: "hipotese",
    hipoteseId: "renuncia",
  });
  estado = agirNoContraste(estado, c, {
    tipo: "escolher",
    hipoteseId: "renuncia",
    opcaoId: "carla-tudo",
  });
  estado = agirNoContraste(estado, c, {
    tipo: "conferir",
    hipoteseId: "renuncia",
  });
  assert.equal(estadoDoContraste(estado, c).todasConferidas, true);
  assert.equal(estadoDoContraste(estado, c).jaConcluido, true);
  assert.equal(praticasDoMapa(vazio(), mapa, estado).contrastesConcluidos, 1);

  // Refazer hipótese limpa a tentativa atual sem apagar o contador de prática concluída.
  estado = agirNoContraste(estado, c, {
    tipo: "refazer",
    hipoteseId: "renuncia",
  });
  assert.equal(
    estadoDoContraste(estado, c).hipoteses.renuncia.conferido,
    false,
  );
  assert.equal(estadoDoContraste(estado, c).jaConcluido, true);
  assert.equal(praticasDoMapa(vazio(), mapa, estado).contrastesConcluidos, 1);
});

test("V04 (E01): artigo presente só no mapa (CPC, art. 48) abre a lente Instituto e casos integrados aparecem no resumo da rodada", async () => {
  const db = vazio();
  const htmlMapa = tela(db, "Lei", {
    catalogo,
    demonstracao: true,
    perguntas: catalogo.perguntas,
    artigo: "cpc.48.v1",
    lente: "instituto",
    etapaDoMapa: "civil.sucessoes.mapa.foro",
    now: agora,
  });
  assert.match(htmlMapa, /Sucessões, do óbito à partilha/);
  assert.match(htmlMapa, /Etapa 1 · Abertura e foro/);

  // Caso integrado vencido avaliado em rodada de Revisar entra no resumo final.
  await avaliarCaso(db, item(), "errei", agora);
  const depois = new Date(+estadoDoCaso(db, item().caso).card.dueAt + 1);
  // Hoje descreve o tipo de item vencido na linha "Para revisar" (R02).
  const hojeCaso = tela(db, "Hoje", {
    catalogo,
    demonstracao: true,
    perguntas: catalogo.perguntas,
    now: depois,
  });
  assert.match(hojeCaso, /Venceram: 1 caso integrado/);
  assert.match(hojeCaso, /1 item</);
  // Progresso mostra a mesma contagem unificada e o botão Iniciar revisões.
  const progCaso = tela(db, "Progresso", {
    catalogo,
    demonstracao: true,
    perguntas: catalogo.perguntas,
    now: depois,
  });
  assert.match(progCaso, /1 caso integrado para revisar agora\./);
  assert.match(progCaso, /data-a="revisar"[^>]*>Iniciar revisões/);

  await agir(
    db,
    "revisar",
    undefined,
    catalogo.perguntas,
    depois,
    undefined,
    [],
    catalogo.mapas,
  );
  const chave = db.sessao.ids[0];
  await agir(
    db,
    "abrir",
    undefined,
    catalogo.perguntas,
    depois,
    chave,
    [],
    catalogo.mapas,
  );
  await agir(
    db,
    "caso-erro",
    undefined,
    catalogo.perguntas,
    depois,
    chave,
    [],
    catalogo.mapas,
  );
  assert.equal(db.sessao.etapa, "conclusão");
  const conclusao = tela(db, "Revisar", {
    catalogo,
    demonstracao: true,
    perguntas: catalogo.perguntas,
    now: depois,
  });
  assert.match(conclusao, /Casos resolvidos corretamente · 0 de 1/);
  assert.match(conclusao, /Casos a rever/);
  assert.match(conclusao, /Caso integrado · Sucessões, do óbito à partilha/);
  assert.doesNotMatch(
    conclusao,
    /Nenhuma avaliação de pergunta vinculada a esta sessão/,
  );
});

test("V04 (E01): pergunta multi-fonte em Revisar exibe todos os artigos de p.fontes", async () => {
  const db = vazio();
  const p = catalogo.perguntas.find(
    (q) => q.id === "civil.sucessoes.indignidade.condenacao-definitiva",
  );
  assert.ok(p && p.fontes.length === 3);
  const vencido = new Date(+agora - 2 * 864e5);
  db.cards[p.id] = (await avaliar(undefined, Rating.Good, vencido)).card;
  await agir(
    db,
    "revisar",
    undefined,
    catalogo.perguntas,
    agora,
    undefined,
    [],
    catalogo.mapas,
  );
  const unidadeDaPergunta = catalogo.unidades.find((u) =>
    u.perguntas.some((q) => q.id === p.id),
  );
  await agir(
    db,
    "abrir",
    unidadeDaPergunta,
    catalogo.perguntas,
    agora,
    p.id,
    [],
    catalogo.mapas,
  );
  const aberta = tela(db, "Revisar", {
    catalogo,
    demonstracao: true,
    perguntas: catalogo.perguntas,
    now: agora,
  });
  for (const id of p.fontes)
    assert.match(aberta, new RegExp(`data-letra="${id}"`));
});
