import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import { Rating } from "ts-fsrs";
import { criarCatalogo, recortarAcervo } from "../src/dados/catalogo.js";
import { migrarLegado } from "../src/dados/migracao.js";
import {
  cargaUnificada,
  desempenhoPorTipo,
  integracaoPorInstituto,
  mapaDoValeMecum,
  passoAtivo,
  ritmoDeEstudo,
  trilhaDoMetodo,
  unidadesDoAcervo,
} from "../src/dominio/painel.js";
import { avaliar } from "../src/dominio/revisao.js";
import { avaliarArtigo } from "../src/dominio/revisao-artigos.js";
import { avaliarCaso, casosIntegrados } from "../src/dominio/revisao-casos.js";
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

test("histórico vazio: a trilha traz denominadores e nenhuma medida fictícia", () => {
  const db = vazio();
  const trilha = trilhaDoMetodo(db, catalogo, agora, 0);
  assert.deepEqual(
    trilha.map((p) => p.id),
    ["ler", "recordar", "aplicar", "revisar"],
  );
  for (const p of trilha.slice(0, 3)) {
    assert.equal(p.valor, 0);
    assert.ok(p.total > 0, p.id);
  }
  assert.equal(trilha[3].alerta, false);
  assert.equal(passoAtivo(trilha), "ler");
  const carga = cargaUnificada(db, catalogo, agora, 7);
  assert.equal(carga.total, 0);
  assert.equal(carga.dias.length, 7);
  const t = desempenhoPorTipo(db);
  assert.ok(Object.values(t).every((x) => x.total === 0));
  assert.equal(integracaoPorInstituto(db, catalogo, agora)[0].fraca, undefined);
});

test("a trilha conta perguntas, casos e o que está vencido; a revisão vencida tem prioridade", async () => {
  const db = vazio();
  const [p] = catalogo.perguntas;
  db.cards[p.id] = (await avaliar(undefined, Rating.Good, dias(-5))).card;
  const item = casosIntegrados(catalogo)[0];
  await avaliarCaso(db, item, "errei", dias(-3));
  const trilha = trilhaDoMetodo(db, catalogo, agora, 2);
  assert.equal(trilha[1].valor, 1);
  assert.equal(trilha[2].valor, 1);
  assert.equal(trilha[3].valor, 2);
  assert.equal(trilha[3].alerta, true);
  assert.equal(passoAtivo(trilha), "revisar");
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

test("o desempenho separa perguntas, artigos relidos e casos", async () => {
  const db = vazio();
  const d = catalogo.artigo("CC", "1.817");
  await avaliarArtigo(db, d, "revisar", dias(-9));
  await avaliarArtigo(db, d, "entendi", dias(-1));
  await avaliarCaso(db, casosIntegrados(catalogo)[0], "errei", agora);
  const t = desempenhoPorTipo(db);
  assert.deepEqual(t.artigos, { acertos: 1, total: 2 });
  assert.deepEqual(t.casos, { acertos: 0, total: 1 });
  assert.deepEqual(t.perguntas, { acertos: 0, total: 0 });
});

test("o mapa do vade-mécum cobre todo artigo cadastrado, por diploma e estado", async () => {
  const db = vazio();
  const d = catalogo.artigo("CC", "1.817");
  const [p] = catalogo.perguntasDoArtigo(d);
  db.cards[p.id] = (await avaliar(undefined, Rating.Good, dias(-5))).card;
  const grupos = mapaDoValeMecum(db, catalogo, agora);
  const total = grupos.reduce((s, g) => s + g.artigos.length, 0);
  assert.equal(total, catalogo.artigos.length);
  for (const g of grupos)
    assert.equal(
      Object.values(g.contagem).reduce((s, n) => s + n, 0),
      g.artigos.length,
    );
  const cc = grupos.find((g) => g.sigla === "CC");
  assert.equal(cc.artigos.find((a) => a.artigo === d).estado, "para revisar");
});

test("as unidades de estudo trazem diplomas, extensão e o mapa do instituto", () => {
  const unidades = unidadesDoAcervo(vazio(), catalogo, agora);
  assert.equal(unidades.length, catalogo.unidades.length);
  assert.ok(unidades.every((u) => u.siglas.length && !u.concluida));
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

test("Hoje, Revisar e Progresso abrem com o hero em trilha, sem números fictícios", () => {
  const db = vazio();
  for (const [area, ctx] of [
    ["Hoje", contexto({ primeiroAcesso: true })],
    ["Revisar", contexto()],
    ["Progresso", contexto({ copia: { persistencia: "indisponivel" } })],
  ]) {
    const saida = tela(db, area, ctx);
    // Hoje e Progresso mantêm o hero completo; Revisar o reduz a uma linha (E14).
    const classe = area === "Revisar" ? " pagina-hero-linha" : "";
    assert.match(
      saida,
      new RegExp(`class="pagina-cabecalho pagina-hero${classe}"`),
      area,
    );
    assert.match(
      saida,
      /<ol class="hero-trilha" aria-label="Trilha do método">/,
    );
    assert.equal(saida.match(/class="hero-no/g).length, 4, area);
    if (area !== "Progresso") assert.doesNotMatch(saida, /\d\s*%/, area);
  }
  const hoje = tela(db, "Hoje", contexto({ primeiroAcesso: true }));
  assert.match(hoje, /Próximos 7 dias/);
  assert.match(hoje, /Ainda não há revisões agendadas/);
  assert.match(hoje, /Unidades de estudo/);
  const progresso = tela(
    db,
    "Progresso",
    contexto({ copia: { persistencia: "indisponivel" } }),
  );
  assert.match(progresso, /Mapa do vade-mécum/);
  assert.match(
    progresso,
    /Ainda sem avaliações para comparar os tipos de item/,
  );
  assert.match(progresso, /Nenhuma etapa iniciada/);
  assert.match(progresso, /Próximos 14 dias/);
});

test("a etapa fraca aparece em Hoje só depois de estudar um lado do mapa", async () => {
  const db = vazio();
  assert.doesNotMatch(
    tela(db, "Hoje", contexto({ primeiroAcesso: true })),
    /Etapa para reforçar/,
  );
  const d = catalogo.artigo("CC", "1.813");
  for (const p of catalogo.perguntasDoArtigo(d))
    db.cards[p.id] = (await avaliar(undefined, Rating.Easy, dias(-3))).card;
  const saida = tela(
    db,
    "Hoje",
    contexto({ filaDoDia: [], proxima: undefined }),
  );
  assert.match(saida, /Etapa para reforçar/);
  assert.match(saida, /data-lente="instituto"/);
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

test("Hoje mostra Seu dia depois do primeiro acesso e a Lei abre com o hero", async () => {
  const db = vazio();
  const primeiro = tela(db, "Hoje", contexto({ primeiroAcesso: true }));
  assert.doesNotMatch(primeiro, /id="titulo-seu-dia"/);
  const item = casosIntegrados(catalogo)[0];
  await avaliarCaso(db, item, "acertei", agora);
  const saida = tela(db, "Hoje", contexto({ filaDoDia: [] }));
  assert.match(saida, /id="titulo-seu-dia"/);
  assert.match(saida, /Fila de hoje concluída/);
  assert.match(saida, /aria-label="1 item feito hoje de 1"/);
  assert.match(saida, /<strong>1<\/strong> dia seguido</);
  assert.match(saida, /aria-label="Últimos 7 dias"/);
  const lei = tela(db, "Lei", contexto());
  assert.match(lei, /class="pagina-cabecalho pagina-hero pagina-hero-linha"/);
  assert.match(lei, /aria-current="step"[^>]*>\s*<span[^>]*>1<\/span>/);
  assert.equal(lei.match(/class="hero-no/g).length, 4);
});

test("Hoje unifica reforço na lateral, exibe fechamento após concluir unidade e legenda na carga (D20, A43)", async () => {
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
  const saida = tela(db, "Hoje", contexto({ filaDoDia: [] }));
  const [trabalho, lateral] = saida.split('class="hoje-lateral"');
  // A coluna de trabalho não carrega o cartão concorrente de reforço do mapa.
  assert.doesNotMatch(trabalho, /Etapa para reforçar/);
  assert.match(lateral, /Etapa para reforçar/);
  assert.match(trabalho, /Unidade concluída/);
  assert.match(trabalho, /Escolher nova unidade/);
  assert.match(trabalho, /carga-legenda/);
  assert.match(trabalho, /Agora \(já vencidos\)/);

  // Lei com modo foco e barra de retorno contextual.
  const leiFoco = tela(
    db,
    "Lei",
    contexto({
      focoLei: true,
      retornoLei: {
        tipo: "mapa",
        etapaId: "civil.sucessoes.mapa.abertura-inventario",
        rotulo: "← Voltar ao Mapa · Etapa 3",
      },
    }),
  );
  assert.match(leiFoco, /class="lei lei-foco"/);
  assert.match(leiFoco, /Sair do modo foco/);
  assert.match(leiFoco, /← Voltar ao Mapa · Etapa 3/);
});

test("E02: cargaUnificada ignora revisões de artigos obsoletas e unidadesDoAcervo isola perguntas da unidade", async () => {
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

  // Avaliar apenas perguntas de uma unidade não deve contaminar o domínio de outra
  // unidade que compartilha um artigo (ex.: cc.1811.v1).
  const [u1, u2] = catalogo.unidades;
  const exclusivamenteU1 = u1.perguntas.filter(
    (p) => !u2.perguntas.some((q) => q.id === p.id),
  );
  assert.ok(exclusivamenteU1.length > 0);
  for (const p of exclusivamenteU1)
    db.cards[p.id] = (await avaliar(undefined, Rating.Easy, agora)).card;
  const resumo = unidadesDoAcervo(db, catalogo, agora);
  const r1 = resumo.find((x) => x.unidade.id === u1.id);
  const r2 = resumo.find((x) => x.unidade.id === u2.id);
  assert.ok(r1.dominio !== undefined);
  assert.equal(r2.dominio, undefined);
});
