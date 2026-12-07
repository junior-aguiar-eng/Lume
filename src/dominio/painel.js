import { Rating } from "ts-fsrs";
import { unidadesConcluidas } from "./conclusao.js";
import { dominio, situacaoDoArtigo, estados } from "./lei.js";
import { ehPontoCritico, retencao, retencaoAlvo } from "./revisao.js";
import { artigosAgendados, estadoDoArtigo } from "./revisao-artigos.js";
import { casosIntegrados, estadoDoCaso } from "./revisao-casos.js";
import {
  contrastesAgendados,
  contrastesDoAcervo,
  estadoDoContrasteSalvo,
} from "./revisao-contrastes.js";
import {
  equilibrioPorCamada,
  etapaFraca,
  etapasDoMapa,
  integracao,
} from "./mapa-instituto.js";

// Medidas de Hoje e Progresso (F16). Tudo é derivado do histórico e do
// acervo; nada é gravado. Onde não há dado suficiente, o campo vem vazio e a
// tela diz isso em vez de inventar um número.

export function diaLocal(data) {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return [data.getFullYear(), mes, dia].join("-");
}

// Trilha do método: onde o estudo está em cada passo, com denominador.
export function trilhaDoMetodo(db, catalogo, now, aRevisar = 0) {
  const { unidades, perguntas } = catalogo;
  const avaliadas = perguntas.filter((p) =>
    Object.hasOwn(db.cards, p.id),
  ).length;
  const casosDoAcervo = new Set([
    ...unidades.flatMap((u) => u.casos.map((c) => u.id + "/" + c.id)),
    ...casosIntegrados(catalogo).map(
      ({ mapa, caso }) => mapa.id + "/" + caso.id,
    ),
  ]);
  const casosFeitos = new Set(
    db.casos
      .map((c) => c.unidadeId + "/" + c.casoId)
      .filter((chave) => casosDoAcervo.has(chave)),
  ).size;
  return [
    {
      id: "ler",
      rotulo: "Ler",
      valor: unidadesConcluidas(db, unidades).size,
      total: unidades.length,
      unidade: "unidades",
    },
    {
      id: "recordar",
      rotulo: "Recordar",
      valor: avaliadas,
      total: perguntas.length,
      unidade: "perguntas",
    },
    {
      id: "aplicar",
      rotulo: "Aplicar",
      valor: casosFeitos,
      total: casosDoAcervo.size,
      unidade: "casos",
    },
    {
      id: "revisar",
      rotulo: "Revisar",
      valor: aRevisar,
      unidade: "agora",
      alerta: aRevisar > 0,
    },
  ];
}

// Ritmo de estudo para o "Seu dia" de Hoje: avaliações e casos feitos hoje, os
// últimos `dias` dias com estudo e a sequência de dias seguidos. A sequência
// só quebra quando passa um dia inteiro sem estudo: se hoje ainda não teve,
// ela conta a partir de ontem.
export function ritmoDeEstudo(db, now, dias = 7) {
  const feitos = new Map();
  const marcar = (quando) => {
    const data = new Date(quando);
    if (Number.isNaN(data.getTime())) return;
    const dia = diaLocal(data);
    feitos.set(dia, (feitos.get(dia) ?? 0) + 1);
  };
  for (const e of db.historico) marcar(e.data ?? e.registro.reviewTime);
  for (const r of Object.values(db.revisoesArtigos ?? {}))
    for (const h of r.historico ?? []) marcar(h.registro.reviewTime);
  // Todo caso, da sessão ou integrado, deixa um registro em `db.casos`; o
  // histórico de `revisoesCasos` repete o mesmo evento e não entra de novo.
  for (const c of db.casos) if (c.data) marcar(c.data);
  const dia = (atras) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - atras);
  const hoje = feitos.get(diaLocal(now)) ?? 0;
  let sequencia = 0;
  for (let atras = hoje ? 0 : 1; feitos.has(diaLocal(dia(atras))); atras++)
    sequencia++;
  return {
    hoje,
    sequencia,
    dias: Array.from({ length: dias }, (_, i) => {
      const data = dia(dias - 1 - i);
      return { data, feito: feitos.has(diaLocal(data)), hoje: i === dias - 1 };
    }),
  };
}

// Vencimentos dos próximos `dias` dias locais, somando perguntas, artigos e
// casos integrados. O que já venceu fica à parte, em `atrasados`.
export function cargaUnificada(db, catalogo, now, dias) {
  const inicio = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const lista = Array.from({ length: dias }, (_, i) => {
    const data = new Date(
      inicio.getFullYear(),
      inicio.getMonth(),
      inicio.getDate() + i,
    );
    return {
      dia: diaLocal(data),
      data,
      perguntas: 0,
      artigos: 0,
      casos: 0,
      contrastes: 0,
      total: 0,
    };
  });
  const porDia = new Map(lista.map((d) => [d.dia, d]));
  const atrasados = {
    perguntas: 0,
    artigos: 0,
    casos: 0,
    contrastes: 0,
    total: 0,
  };
  const somar = (tipo, vencimento) => {
    if (!(vencimento instanceof Date)) return;
    if (vencimento <= now) {
      atrasados[tipo]++;
      atrasados.total++;
      return;
    }
    const alvo = porDia.get(diaLocal(vencimento));
    if (!alvo) return;
    alvo[tipo]++;
    alvo.total++;
  };
  for (const { id } of catalogo.perguntas)
    somar("perguntas", db.cards[id]?.dueAt);
  for (const d of artigosAgendados(db, catalogo))
    somar("artigos", estadoDoArtigo(db, d)?.card?.dueAt);
  for (const { caso } of casosIntegrados(catalogo)) {
    const chave = "caso:" + caso.id + ":" + caso.versao;
    somar("casos", db.revisoesCasos?.[chave]?.card?.dueAt);
  }
  for (const { contraste } of contrastesAgendados(db, catalogo))
    somar("contrastes", estadoDoContrasteSalvo(db, contraste)?.card?.dueAt);
  const maximo = Math.max(1, atrasados.total, ...lista.map((d) => d.total));
  return {
    dias: lista,
    atrasados,
    maximo,
    total: lista.reduce((s, d) => s + d.total, 0) + atrasados.total,
  };
}

// Primeira nota de cada tentativa, por tipo de item: perguntas (histórico),
// artigos relidos e casos. `total` zero significa dado insuficiente.
export function desempenhoPorTipo(db) {
  const perguntas = { acertos: 0, total: 0 };
  for (const e of db.historico) {
    if (e.legadoAmbiguo || e.revisao !== true) continue;
    perguntas.total++;
    if (e.registro.rating >= 2) perguntas.acertos++;
  }
  const artigos = { acertos: 0, total: 0 };
  for (const r of Object.values(db.revisoesArtigos ?? {}))
    for (const h of r.historico ?? []) {
      artigos.total++;
      if (h.registro.rating >= 2) artigos.acertos++;
    }
  const casos = { acertos: 0, total: 0 };
  for (const c of db.casos) {
    casos.total++;
    if (c.acerto) casos.acertos++;
  }
  return { perguntas, artigos, casos };
}

// Mapa do vade-mécum: cada artigo em estudo, por diploma, no seu estado. O
// texto importado que ainda não entrou em estudo (D12) só entra na contagem
// `importados`, para o mapa não virar uma grade do código inteiro.
export function mapaDoValeMecum(db, catalogo, now) {
  const porDiploma = new Map();
  for (const artigo of catalogo.artigos) {
    const situacao = situacaoDoArtigo(
      db,
      catalogo.perguntasDoArtigo(artigo),
      artigo,
      now,
    );
    const grupo = porDiploma.get(artigo.sigla) ?? {
      sigla: artigo.sigla,
      diploma: artigo.diploma,
      artigos: [],
      importados: 0,
      contagem: Object.fromEntries(estados.map((e) => [e, 0])),
    };
    porDiploma.set(artigo.sigla, grupo);
    if (artigo.situacao === "importado" && situacao.estado === "nova") {
      grupo.importados++;
      continue;
    }
    grupo.artigos.push({ artigo, estado: situacao.estado });
    grupo.contagem[situacao.estado]++;
  }
  return [...porDiploma.values()];
}

// Integração por instituto: etapas dos dois diplomas já medidas.
export function integracaoPorInstituto(db, catalogo, now) {
  return (catalogo.mapas ?? []).map((mapa) => {
    const etapas = etapasDoMapa(db, catalogo, mapa, now);
    return {
      mapa,
      unidade: catalogo.unidades.find(
        (u) => catalogo.mapaDaUnidade(u) === mapa,
      ),
      etapas,
      camadas: equilibrioPorCamada(etapas, mapa),
      ...integracao(etapas),
      fraca: etapaFraca(etapas),
    };
  });
}

// Unidades de estudo com os diplomas que reúnem, a extensão e o domínio.
export function unidadesDoAcervo(db, catalogo, now) {
  return catalogo.unidades.map((u) => {
    const artigos = u.secoes
      .flatMap((s) => s.referencias.map((r) => catalogo.dispositivos.get(r.id)))
      .filter(Boolean)
      .map((d) => catalogo.artigo(d.sigla, d.artigo) ?? d);
    return {
      unidade: u,
      siglas: [...new Set(artigos.map((a) => a.sigla))],
      dominio: dominio(db.cards, u.perguntas, now),
      concluida: unidadesConcluidas(db, [u]).size > 0,
    };
  });
}

// Primeiro passo da trilha que ainda não foi cumprido; a revisão vencida
// tem prioridade. Sem acervo, nenhum passo fica em destaque.
export function passoAtivo(trilha) {
  if (trilha.find((p) => p.id === "revisar")?.alerta) return "revisar";
  return trilha.find((p) => p.total && p.valor < p.total)?.id;
}

// Pontos críticos (E07): reúne perguntas com mais lapsos/falhas, artigos de
// menor estabilidade, casos errados e contrastes errados. Tudo derivado do
// histórico real; nada é gravado.
export function pontosCriticos(db, catalogo, now = new Date()) {
  const falhasPorPergunta = new Map();
  for (const h of db.historico ?? []) {
    if (h.legadoAmbiguo || h.registro?.rating !== Rating.Again) continue;
    const id = h.perguntaId ?? h.id;
    falhasPorPergunta.set(id, (falhasPorPergunta.get(id) ?? 0) + 1);
  }

  const unidadeDaPergunta = new Map();
  for (const u of catalogo.unidades ?? [])
    for (const p of u.perguntas ?? []) unidadeDaPergunta.set(p.id, u);

  const perguntas = [];
  for (const p of catalogo.perguntas ?? []) {
    const card = db.cards?.[p.id];
    if (!card) continue;
    const lapses = card.lapses ?? 0;
    const falhas = falhasPorPergunta.get(p.id) ?? 0;
    const leech = ehPontoCritico(card);
    if (!leech && lapses < 1 && falhas < 2) continue;
    perguntas.push({
      pergunta: p,
      unidade: unidadeDaPergunta.get(p.id),
      card,
      lapses,
      falhas,
      leech,
      estabilidade: card.stability ?? 0,
      retencao: retencao(card, now),
    });
  }
  perguntas.sort(
    (a, b) =>
      Number(b.leech) - Number(a.leech) ||
      b.lapses - a.lapses ||
      b.falhas - a.falhas ||
      a.estabilidade - b.estabilidade ||
      a.pergunta.id.localeCompare(b.pergunta.id),
  );

  const artigos = [];
  for (const d of artigosAgendados(db, catalogo)) {
    const reg = estadoDoArtigo(db, d);
    if (!reg?.card) continue;
    const lapses = reg.card.lapses ?? 0;
    const falhas = (reg.historico ?? []).filter(
      (h) => h.registro?.rating === Rating.Again,
    ).length;
    const leech = ehPontoCritico(reg.card);
    const estabilidade = reg.card.stability ?? 0;
    if (!leech && lapses < 1 && reg.escolha !== "revisar" && estabilidade >= 3)
      continue;
    artigos.push({
      dispositivo: d,
      card: reg.card,
      escolha: reg.escolha,
      lapses,
      falhas,
      leech,
      estabilidade,
      retencao: retencao(reg.card, now),
    });
  }
  artigos.sort(
    (a, b) =>
      Number(b.leech) - Number(a.leech) ||
      b.lapses - a.lapses ||
      a.estabilidade - b.estabilidade ||
      a.dispositivo.id.localeCompare(b.dispositivo.id),
  );

  const casosPorChave = new Map();
  for (const ev of db.casos ?? []) {
    if (ev.acerto) continue;
    const unidade = (catalogo.unidades ?? []).find(
      (u) => u.id === ev.unidadeId,
    );
    const mapa = unidade
      ? undefined
      : (catalogo.mapas ?? []).find((m) => m.id === ev.unidadeId);
    const caso =
      unidade?.casos?.find((c) => c.id === ev.casoId) ??
      mapa?.casos?.find((c) => c.id === ev.casoId);
    if (!caso) continue;
    const chave = ev.unidadeId + "/" + ev.casoId;
    const atual = casosPorChave.get(chave) ?? {
      caso,
      unidade,
      mapa,
      erros: 0,
      lapses: 0,
      leech: false,
    };
    atual.erros += 1;
    casosPorChave.set(chave, atual);
  }
  for (const { mapa, caso } of casosIntegrados(catalogo)) {
    const reg = estadoDoCaso(db, caso);
    if (!reg?.card) continue;
    const lapses = reg.card.lapses ?? 0;
    const leech = ehPontoCritico(reg.card);
    if (!leech && lapses < 1 && reg.escolha !== "errei") continue;
    const chave = mapa.id + "/" + caso.id;
    const atual = casosPorChave.get(chave) ?? {
      caso,
      mapa,
      erros: 0,
      lapses: 0,
      leech: false,
    };
    atual.lapses = Math.max(atual.lapses, lapses);
    atual.leech = atual.leech || leech;
    if (!atual.erros)
      atual.erros = (reg.historico ?? []).filter(
        (h) => h.registro?.rating === Rating.Again,
      ).length;
    casosPorChave.set(chave, atual);
  }
  const casos = [...casosPorChave.values()].sort(
    (a, b) =>
      Number(b.leech) - Number(a.leech) ||
      b.lapses - a.lapses ||
      b.erros - a.erros ||
      a.caso.id.localeCompare(b.caso.id),
  );

  const contrastes = [];
  for (const { mapa, contraste } of contrastesDoAcervo(catalogo)) {
    const reg = estadoDoContrasteSalvo(db, contraste);
    if (!reg?.card) continue;
    const lapses = reg.card.lapses ?? 0;
    const falhas = (reg.historico ?? []).filter(
      (h) => h.registro?.rating === Rating.Again,
    ).length;
    const leech = ehPontoCritico(reg.card);
    if (!leech && lapses < 1 && reg.escolha !== "errei") continue;
    contrastes.push({
      mapa,
      contraste,
      card: reg.card,
      lapses,
      falhas,
      leech,
      estabilidade: reg.card.stability ?? 0,
      retencao: retencao(reg.card, now),
    });
  }
  contrastes.sort(
    (a, b) =>
      Number(b.leech) - Number(a.leech) ||
      b.lapses - a.lapses ||
      a.estabilidade - b.estabilidade ||
      a.contraste.id.localeCompare(b.contraste.id),
  );

  const totalLeeches =
    perguntas.filter((x) => x.leech).length +
    artigos.filter((x) => x.leech).length +
    casos.filter((x) => x.leech).length +
    contrastes.filter((x) => x.leech).length;

  return {
    perguntas,
    artigos,
    casos,
    contrastes,
    total: perguntas.length + artigos.length + casos.length + contrastes.length,
    totalLeeches,
  };
}

export function dataAlvoValida(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor))
    return null;
  const [ano, mes, dia] = valor.split("-").map(Number);
  const data = new Date(ano, mes - 1, dia, 23, 59, 59, 999);
  if (
    data.getFullYear() !== ano ||
    data.getMonth() !== mes - 1 ||
    data.getDate() !== dia
  )
    return null;
  return data;
}

// Projeção até a data-alvo da prova (E07): carga média diária prevista até o
// dia da prova e cartões cuja retenção estimada cairá abaixo da meta atual.
export function projecaoAteDataAlvo(
  db,
  catalogo,
  dataAlvoIso,
  now = new Date(),
) {
  const alvo = dataAlvoValida(dataAlvoIso);
  if (!alvo) return null;
  const meta = retencaoAlvo();
  const msRestantes = alvo - now;
  const diasRestantes = Math.ceil(msRestantes / 86400000);
  if (diasRestantes <= 0) {
    return {
      dataAlvo: dataAlvoIso,
      alvo,
      passada: true,
      diasRestantes: 0,
      totalCartoes: 0,
      aVencer: 0,
      cargaDiaria: 0,
      meta,
      emRisco: [],
    };
  }
  const todos = [];
  for (const p of catalogo.perguntas ?? []) {
    const card = db.cards?.[p.id];
    if (!card) continue;
    const d = catalogo.dispositivos.get(p.trecho?.fonte ?? p.fontes?.[0]);
    todos.push({
      tipo: "pergunta",
      id: p.id,
      titulo: p.texto,
      dispositivo: d,
      card,
    });
  }
  for (const d of artigosAgendados(db, catalogo)) {
    const reg = estadoDoArtigo(db, d);
    if (!reg?.card) continue;
    todos.push({
      tipo: "artigo",
      id: d.id,
      titulo: d.ref,
      dispositivo: d,
      card: reg.card,
    });
  }
  for (const { mapa, caso } of casosIntegrados(catalogo)) {
    const reg = estadoDoCaso(db, caso);
    if (!reg?.card) continue;
    todos.push({
      tipo: "caso",
      id: caso.id,
      titulo: "Caso integrado · " + mapa.titulo,
      mapa,
      card: reg.card,
    });
  }
  for (const { mapa, contraste } of contrastesDoAcervo(catalogo)) {
    const reg = estadoDoContrasteSalvo(db, contraste);
    if (!reg?.card) continue;
    todos.push({
      tipo: "contraste",
      id: contraste.id,
      titulo: "Contraste · " + contraste.titulo,
      mapa,
      card: reg.card,
    });
  }

  let aVencer = 0;
  const emRisco = [];
  for (const item of todos) {
    if (item.card.dueAt <= alvo) aVencer += 1;
    const estimada = retencao(item.card, alvo);
    if (estimada !== undefined && estimada < meta) {
      emRisco.push({ ...item, retencaoNaProva: estimada });
    }
  }
  emRisco.sort(
    (a, b) => a.retencaoNaProva - b.retencaoNaProva || a.id.localeCompare(b.id),
  );
  return {
    dataAlvo: dataAlvoIso,
    alvo,
    passada: false,
    diasRestantes,
    totalCartoes: todos.length,
    aVencer,
    cargaDiaria: aVencer / diasRestantes,
    meta,
    emRisco,
  };
}
