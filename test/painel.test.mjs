import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import { Rating } from "ts-fsrs";
import { criarCatalogo, recortarAcervo } from "../src/dados/catalogo.js";
import { migrarLegado } from "../src/dados/migracao.js";
import {
  cargaUnificada,
  integracaoPorInstituto,
  ritmoDeEstudo,
} from "../src/dominio/painel.js";
import { avaliar } from "../src/dominio/revisao.js";
import { avaliarArtigo } from "../src/dominio/revisao-artigos.js";
import { avaliarCaso, casosIntegrados } from "../src/dominio/revisao-casos.js";
import { contrastesDoAcervo } from "../src/dominio/revisao-contrastes.js";
import { filaDeRevisao } from "../src/dominio/sessao.js";
import { tela } from "../src/interface/telas.js";

const ler = (padrao) =>
  globSync(padrao).map((f) => JSON.parse(readFileSync(f, "utf8")));
const versaoTexto = "c".repeat(64);
const mapas = ler("acervo/mapas/*.json").map((m) => {
  for (const caso of m.casos)
    caso.versao = createHash("sha256")
      .update(JSON.stringify({ fatos: caso.fatos, quesitos: caso.quesitos }))
      .digest("hex");
  return m;
});
const catalogo = criarCatalogo(
  recortarAcervo(
    ler("acervo/*/*/*.json"),
    ler("acervo/dispositivos/*.json").map((d) => ({ ...d, versaoTexto })),
    { demonstracao: true, data: "2026-12-05", mapas },
  ),
);
const agora = new Date("2026-12-05T12:00:00Z");
const dias = (n) => new Date(+agora + n * 864e5);
const vazio = () => migrarLegado(undefined);

test("histórico vazio: carga e integração sem medidas fictícias", () => {
  const db = vazio();
  const carga = cargaUnificada(db, catalogo, agora, 7);
  assert.equal(carga.total, 0);
  assert.equal(carga.dias.length, 7);
  assert.equal(integracaoPorInstituto(db, catalogo, agora)[0].fraca, undefined);
});

test("a carga soma perguntas, artigos e casos por dia local e separa o que venceu", async () => {
  const db = vazio();
  const [p, q] = catalogo.perguntas;
  db.cards[p.id] = (await avaliar(undefined, Rating.Good, dias(-5))).card;
  db.cards[q.id] = (await avaliar(undefined, Rating.Easy, agora)).card;
  const d = catalogo.artigo("CC", "1.817");
  assert.ok(await avaliarArtigo(db, d, "entendi", agora));
  await avaliarCaso(db, casosIntegrados(catalogo)[0], "acertei", agora);
  const carga = cargaUnificada(db, catalogo, agora, 14);
  const vencidos = [p, q].filter((x) => db.cards[x.id].dueAt <= agora).length;
  assert.equal(carga.atrasados.perguntas, vencidos);
  const futuros = carga.dias.reduce((s, x) => s + x.total, 0);
  assert.equal(carga.total, carga.atrasados.total + futuros);
  assert.ok(carga.dias.some((x) => x.artigos > 0 || x.total > 0));
  assert.ok(carga.dias.some((x) => x.casos > 0));
  assert.equal(
    carga.maximo,
    Math.max(1, carga.atrasados.total, ...carga.dias.map((x) => x.total)),
  );
});

test("a integração por instituto aponta o mapa da unidade", () => {
  const [i] = integracaoPorInstituto(vazio(), catalogo, agora);
  assert.equal(catalogo.mapaDaUnidade(i.unidade), i.mapa);
  assert.equal(i.total, 8);
});

const contexto = (extra = {}) => ({
  catalogo,
  demonstracao: true,
  perguntas: catalogo.perguntas,
  now: agora,
  ...extra,
});

test("Hoje, Revisar e Progresso abrem sem a trilha do método (R01) e sem números fictícios", () => {
  const db = vazio();
  for (const [area, ctx] of [
    ["Hoje", contexto({ primeiroAcesso: true })],
    ["Revisar", contexto()],
    ["Progresso", contexto({ copia: { persistencia: "indisponivel" } })],
  ]) {
    const saida = tela(db, area, ctx);
    // Revisar mantém o cabeçalho em linha (E14).
    const classe = area === "Revisar" ? " pagina-cabecalho-linha" : "";
    assert.match(saida, new RegExp(`class="pagina-cabecalho${classe}"`), area);
    assert.doesNotMatch(saida, /Trilha do método|hero-trilha/, area);
    if (area !== "Progresso") assert.doesNotMatch(saida, /\d\s*%/, area);
  }
  const hoje = tela(db, "Hoje", contexto({ primeiroAcesso: true }));
  // Hoje (R02): só as linhas do protótipo; carga e unidades saem de Hoje.
  assert.match(hoje, /Para revisar/);
  assert.match(hoje, /Nenhuma revisão agendada/);
  assert.match(hoje, /Escolher o que estudar/);
  assert.doesNotMatch(hoje, /Próximos 7 dias|Unidades de estudo|Como estudar/);
  const progresso = tela(
    db,
    "Progresso",
    contexto({ copia: { persistencia: "indisponivel" } }),
  );
  // R10: os blocos fora do registro de superfícies saíram.
  assert.doesNotMatch(
    progresso,
    /Mapa do vade-mécum|Desempenho por tipo|Dificuldades recentes|Data da prova|Agendamento por pergunta/,
  );
  // R09: os quatro indicadores e os blocos do protótipo.
  for (const rotulo of [
    "Artigos lidos",
    "Lembrou na revisão",
    "Casos certos",
    "Dias estudados",
    "Domínio por artigo",
    "Por que você erra",
    "Últimos 7 dias",
    "Revisões dos próximos 14 dias",
  ])
    assert.match(progresso, new RegExp(rotulo), rotulo);
  assert.doesNotMatch(
    progresso,
    /Cobertura do acervo|Próximas ações|Integração por instituto|Cópia de segurança|Retenção-alvo/,
  );
});

test("Reler agora aparece em Progresso (não em Hoje) com o artigo de menor domínio (R02, R09)", async () => {
  const db = vazio();
  const progresso = () =>
    tela(
      db,
      "Progresso",
      contexto({ copia: { persistencia: "indisponivel" } }),
    );
  assert.doesNotMatch(progresso(), /Reler agora/);
  const forte = catalogo.artigo("CC", "1.813");
  const fraco = catalogo.artigo("CC", "1.814");
  assert.ok(await avaliarArtigo(db, forte, "entendi", dias(-3)));
  assert.ok(await avaliarArtigo(db, fraco, "revisar", dias(-3)));
  const saida = progresso();
  assert.match(saida, /Reler agora/);
  // O de menor domínio vem primeiro e abre direto na Lei.
  const reler = saida.slice(saida.indexOf('id="reler"'));
  assert.ok(
    reler.indexOf(`artigo/${fraco.id}`) < reler.indexOf(`artigo/${forte.id}`),
  );
  assert.match(reler, /Art\. 1\.814 · menor domínio/);
  // Domínio por artigo mostra os dois, agrupados por diploma, com a medida.
  const dominio = saida.slice(saida.indexOf('id="dominio"'));
  assert.match(dominio, /<h3>Código Civil<\/h3>/);
  assert.match(dominio, /Art\. 1\.813[\s\S]*\d+%/);
  assert.match(saida, /Artigos lidos[\s\S]*?<strong>2<\/strong>[\s\S]*?CC 2/);
  const hoje = tela(
    db,
    "Hoje",
    contexto({ filaDoDia: [], proxima: undefined }),
  );
  assert.doesNotMatch(hoje, /Reler agora|Etapa para reforçar/);
});

test("o ritmo de estudo conta o dia, a semana e a sequência sem gravar nada", () => {
  const db = vazio();
  const vazioRitmo = ritmoDeEstudo(db, agora);
  assert.equal(vazioRitmo.hoje, 0);
  assert.equal(vazioRitmo.sequencia, 0);
  assert.equal(vazioRitmo.dias.length, 7);
  assert.ok(vazioRitmo.dias.every((d) => !d.feito));
  assert.equal(vazioRitmo.dias.at(-1).hoje, true);
  const caso = (data) => db.casos.push({ casoId: "x", data });
  const pergunta = (data) =>
    db.historico.push({ id: "p", registro: { reviewTime: data } });
  caso(dias(-3));
  pergunta(dias(-1));
  const antes = JSON.stringify(db);
  // Hoje ainda sem estudo: a sequência conta a partir de ontem e não zera.
  const ontem = ritmoDeEstudo(db, agora);
  assert.equal(ontem.hoje, 0);
  assert.equal(ontem.sequencia, 1);
  assert.deepEqual(
    ontem.dias.map((d) => d.feito),
    [false, false, false, true, false, true, false],
  );
  caso(dias(-2));
  caso(agora);
  pergunta(agora);
  const cheio = ritmoDeEstudo(db, agora);
  assert.equal(cheio.hoje, 2);
  assert.equal(cheio.sequencia, 4);
  assert.notEqual(JSON.stringify(db), antes);
  assert.equal(JSON.stringify(ritmoDeEstudo(db, agora)), JSON.stringify(cheio));
});

test("Últimos 7 dias ficam em Progresso (R02, R09), não em Hoje, e a Lei abre sem a trilha", async () => {
  const db = vazio();
  const item = casosIntegrados(catalogo)[0];
  await avaliarCaso(db, item, "acertei", agora);
  assert.doesNotMatch(
    tela(db, "Hoje", contexto({ filaDoDia: [] })),
    /aria-label="Últimos 7 dias"/,
  );
  const saida = tela(
    db,
    "Progresso",
    contexto({ filaDoDia: [], copia: { persistencia: "indisponivel" } }),
  );
  assert.match(saida, /id="semana-titulo"/);
  assert.match(saida, /aria-label="Últimos 7 dias"/);
  assert.match(saida, /1 dia seguido com estudo/);
  assert.match(saida, /Dias estudados[\s\S]*?<strong>1<\/strong> <span>de 7/);
  assert.doesNotMatch(saida, /titulo-seu-dia|Fila de hoje concluída/);
  const lei = tela(db, "Lei", contexto());
  assert.match(lei, /class="pagina-cabecalho pagina-cabecalho-linha"/);
  assert.doesNotMatch(lei, /Trilha do método|aria-current="step"/);
});

test("Hoje, depois de concluir uma unidade, mostra só as linhas do protótipo (R02) e a Lei, sem modo foco (R05)", async () => {
  const db = vazio();
  const primeira = catalogo.unidades[0];
  // Conclui a primeira unidade e agenda revisões futuras para exibir fechamento e legenda da carga.
  for (const p of primeira.perguntas)
    db.cards[p.id] = (await avaliar(undefined, Rating.Easy, agora)).card;
  db.conclusoes = [
    {
      sessaoId: "s-ok",
      unidadeId: primeira.id,
      revisaoEditorial: primeira.revisaoEditorial,
      data: agora,
    },
  ];
  const saida = tela(
    db,
    "Hoje",
    contexto({ filaDoDia: [], proxima: new Date(+agora + 864e5) }),
  );
  // Unidade concluída, carga e reforço saíram de Hoje (registro de superfícies).
  assert.doesNotMatch(
    saida,
    /Unidade concluída|Escolher nova unidade|carga-legenda|hoje-lateral/,
  );
  assert.match(saida, /Próxima revisão em/);
  assert.match(saida, /Escolher o que estudar/);

  // Lei com barra de retorno contextual; o modo foco saiu (R05).
  const leiFoco = tela(
    db,
    "Lei",
    contexto({
      retornoLei: {
        tipo: "mapa",
        etapaId: "civil.sucessoes.mapa.abertura-inventario",
        rotulo: "← Voltar ao Mapa · Etapa 3",
      },
    }),
  );
  assert.doesNotMatch(leiFoco, /lei-foco"|Modo foco|Sair do modo foco/);
  assert.match(leiFoco, /← Voltar ao Mapa · Etapa 3/);
});

test("E02: cargaUnificada ignora revisões de artigos obsoletas", async () => {
  const db = vazio();
  const artigo = catalogo.artigo("CC", "1.817");
  // Versão obsoleta e artigo removido do catálogo não devem entrar como atrasados.
  const { card: vencido } = await avaliar(undefined, Rating.Again, dias(-5));
  db.revisoesArtigos = {
    [artigo.id + "@" + "0".repeat(64)]: {
      escolha: "revisar",
      base: vencido,
      card: vencido,
      historico: [],
    },
    ["cc.99999.v1@" + "1".repeat(64)]: {
      escolha: "revisar",
      base: vencido,
      card: vencido,
      historico: [],
    },
  };
  const carga = cargaUnificada(db, catalogo, agora, 7);
  assert.equal(carga.atrasados.artigos, 0);
  assert.equal(carga.total, 0);
});

test("R10: o “hoje” do Progresso e a coluna Já contam a mesma fila do selo de Revisar", async () => {
  const db = vazio();
  const [p, q] = catalogo.perguntas;
  db.cards[p.id] = (await avaliar(undefined, Rating.Again, dias(-3))).card;
  db.cards[q.id] = (await avaliar(undefined, Rating.Easy, agora)).card;
  assert.ok(
    await avaliarArtigo(
      db,
      catalogo.artigo("CC", "1.817"),
      "entendi",
      dias(-5),
    ),
  );
  const fila = filaDeRevisao(
    db,
    catalogo.perguntas,
    catalogo.dispositivos.values(),
    agora,
    casosIntegrados(catalogo),
    contrastesDoAcervo(catalogo),
  );
  const esperado = fila.length;
  // As perguntas novas do artigo lido entram na fila sem cartão.
  assert.ok(fila.some((id) => !id.includes("@") && !db.cards[id]));
  const carga = cargaUnificada(db, catalogo, agora, 14, fila);
  assert.equal(carga.atrasados.total, esperado);
  assert.ok(
    carga.atrasados.total >
      cargaUnificada(db, catalogo, agora, 14).atrasados.total,
  );
  const progresso = tela(
    db,
    "Progresso",
    contexto({ copia: { persistencia: "indisponivel" } }),
  );
  assert.match(progresso, new RegExp(`hoje: <strong>${esperado}</strong>`));
});
