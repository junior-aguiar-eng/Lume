import { avaliar, vencidas } from "./revisao.js";
import { registrarConclusao } from "./conclusao.js";

export const fila = (db, perguntas, now = new Date()) => {
  const ids = new Set(perguntas.map((p) => p.id));
  return vencidas(db.cards, now).filter((id) => ids.has(id));
};

export function posicaoSalva(itens, id) {
  return itens.findIndex((item) => item.id === id);
}

export function perguntaAtual(s) {
  return s.perguntaId ?? s.ids?.[s.i];
}

export function unidadeDaSessao(s, unidades) {
  if (!s) return;
  if (s.revisao && s.etapa === "recuperação" && s.versaoFormato === 2)
    return unidades.find((u) =>
      u.perguntas.some((p) => p.id === perguntaAtual(s)),
    );
  return unidades.find((u) => u.id === s.unidadeId);
}

function novaSessao(now) {
  return {
    id: globalThis.crypto.randomUUID(),
    iniciadaEm: now,
    atualizadaEm: now,
  };
}

// Percurso por seção (F13): cada seção tem a leitura e, em seguida, as
// suas perguntas; os casos vêm depois da última seção. Uma pergunta sem
// seção conhecida acompanha a última seção.
export function perguntasDaSecao(unidade, secaoId) {
  const secoes = new Set(unidade.secoes.map((secao) => secao.id));
  const ultima = unidade.secoes.at(-1)?.id === secaoId;
  return unidade.perguntas
    .filter((p) => p.secaoId === secaoId || (ultima && !secoes.has(p.secaoId)))
    .map((p) => p.id);
}

function perguntasPendentes(s, unidade, secaoId) {
  if (s.secoesRespondidas?.includes(secaoId)) return [];
  return perguntasDaSecao(unidade, secaoId);
}

function secaoCompleta(s, unidade, secao) {
  return (
    s.secoesConcluidas?.includes(secao.id) &&
    !perguntasPendentes(s, unidade, secao.id).length
  );
}

// Próxima seção incompleta: primeiro adiante, depois as que ficaram para trás.
export function secaoSeguinte(s, unidade) {
  const indice = posicaoSalva(unidade.secoes, s.secaoId);
  const incompleta = (secao) =>
    secao.id !== s.secaoId && !secaoCompleta(s, unidade, secao);
  return (
    unidade.secoes.slice(indice + 1).find(incompleta) ??
    unidade.secoes.slice(0, Math.max(indice, 0)).find(incompleta)
  );
}

// O que "continuar" faz na leitura: perguntas da seção, outra seção ou casos.
export function destinoDaLeitura(s, unidade) {
  if (perguntasPendentes(s, unidade, s.secaoId).length) return "perguntas";
  const seguinte = secaoSeguinte(s, unidade);
  if (!seguinte) return "aplicação";
  return posicaoSalva(unidade.secoes, seguinte.id) >
    posicaoSalva(unidade.secoes, s.secaoId)
    ? "seção"
    : "pendente";
}

function iniciarPerguntas(s, ids) {
  Object.assign(s, {
    etapa: "recuperação",
    ids,
    i: 0,
    perguntaId: ids[0],
    aberta: false,
  });
}

function irAplicacao(s, unidade) {
  for (const chave of ["ids", "i", "perguntaId"]) delete s[chave];
  s.aberta = false;
  s.etapa = "aplicação";
  s.casoId = unidade.casos[0].id;
}

// Depois das perguntas de uma seção, segue a primeira seção incompleta. Se
// ela já foi lida, vai direto às suas perguntas.
function seguirSecao(s, unidade) {
  const seguinte = secaoSeguinte(s, unidade);
  if (!seguinte) return irAplicacao(s, unidade);
  s.secaoId = seguinte.id;
  s.aberta = false;
  const pendentes = perguntasPendentes(s, unidade, seguinte.id);
  if (s.secoesConcluidas?.includes(seguinte.id) && pendentes.length)
    return iniciarPerguntas(s, pendentes);
  for (const chave of ["ids", "i", "perguntaId"]) delete s[chave];
  s.etapa = "leitura";
}

function avancarPergunta(s, unidade) {
  s.aberta = false;
  s.i += 1;
  s.perguntaId = s.ids[s.i];
  if (s.perguntaId !== undefined) return;
  delete s.perguntaId;
  if (s.revisao) {
    s.etapa = "conclusão";
    return;
  }
  if (s.percurso !== "secao") {
    s.etapa = "aplicação";
    s.casoId = unidade.casos[0].id;
    return;
  }
  const respondidas = (s.secoesRespondidas ??= []);
  if (!respondidas.includes(s.secaoId)) respondidas.push(s.secaoId);
  seguirSecao(s, unidade);
}

// Sessão aberta no percurso anterior (todas as leituras e depois todas as
// perguntas). Na leitura, basta marcar o percurso. Na recuperação, a rodada
// passa à seção da pergunta atual, na mesma posição; as seções cujas
// perguntas já foram avaliadas ficam respondidas. Cartões e histórico não
// mudam. Sem a pergunta atual na unidade, a sessão segue no percurso antigo.
export function migrarPercurso(s, unidade) {
  if (!s || s.revisao || s.percurso || s.unidadeId !== unidade?.id)
    return false;
  if (s.etapa === "recuperação") {
    const atual = perguntaAtual(s);
    const secaoId = unidade.secoes.find((secao) =>
      perguntasDaSecao(unidade, secao.id).includes(atual),
    )?.id;
    if (!secaoId) return false;
    const avaliadas = new Set(s.ids.slice(0, s.i));
    const daSecao = new Set(perguntasDaSecao(unidade, secaoId));
    const ids = s.ids.filter((id) => daSecao.has(id));
    s.secoesRespondidas = unidade.secoes
      .filter((secao) => {
        const lista = perguntasDaSecao(unidade, secao.id);
        return (
          secao.id !== secaoId &&
          lista.length &&
          lista.every((id) => avaliadas.has(id))
        );
      })
      .map((secao) => secao.id);
    Object.assign(s, { secaoId, ids, i: ids.indexOf(atual) });
  } else if (s.etapa !== "leitura") return false;
  s.percurso = "secao";
  return true;
}

export function migrarPercursos(db, unidades) {
  let mudou = false;
  for (const s of [db.sessao, db.pausa, ...(db.sessoesGuardadas ?? [])]) {
    const unidade = unidades.find((u) => u.id === s?.unidadeId);
    if (migrarPercurso(s, unidade)) mudou = true;
  }
  return mudou;
}

function registrarLeitura(s) {
  const concluidas = (s.secoesConcluidas ??= []);
  if (s.secaoId && !concluidas.includes(s.secaoId)) concluidas.push(s.secaoId);
}

function tentativa(s, unidade, itemId, now) {
  return {
    idEvento: globalThis.crypto.randomUUID(),
    sessaoId: s.id,
    unidadeId: unidade.id,
    revisaoEditorial: unidade.revisaoEditorial,
    data: now,
    revisao: !!s.revisao,
    ...(s.rascunhos && Object.hasOwn(s.rascunhos, itemId)
      ? { rascunho: s.rascunhos[itemId] }
      : {}),
  };
}

function itemDaEtapa(s) {
  if (s.etapa === "recuperação") return perguntaAtual(s);
  if (s.etapa === "leitura") return s.secaoId;
  if (s.etapa === "aplicação") return s.casoId;
}

export function progressoLeitura(s, unidade) {
  const salvas = new Set(s.secoesConcluidas);
  const concluidas = new Set(
    unidade.secoes
      .filter((secao) => salvas.has(secao.id))
      .map((secao) => secao.id),
  );
  return {
    concluidas,
    percentual: Math.floor((100 * concluidas.size) / unidade.secoes.length),
  };
}

export function secaoAnteriorPendente(s, unidade) {
  const indice = posicaoSalva(unidade.secoes, s.secaoId);
  return unidade.secoes.find(
    (secao, i) => i < indice && !s.secoesConcluidas?.includes(secao.id),
  );
}

function leitura(s, a, unidade) {
  const indice = posicaoSalva(unidade.secoes, s.secaoId);
  if (indice < 0) {
    if (a !== "pular-indisponivel") return false;
    s.secaoId = (
      unidade.secoes.find((secao) => !s.secoesConcluidas?.includes(secao.id)) ??
      unidade.secoes[0]
    ).id;
    return true;
  }
  if (a.startsWith("ir-secao/")) {
    const id = a.slice("ir-secao/".length);
    if (id === s.secaoId || !unidade.secoes.some((secao) => secao.id === id))
      return false;
    s.secaoId = id;
    return true;
  }
  if (a === "secao-anterior" && indice > 0) {
    s.secaoId = unidade.secoes[indice - 1].id;
    return true;
  }
  if (a !== "proxima-secao" && a !== "perguntas") return false;
  if (s.percurso !== "secao") return leituraAntiga(s, a, unidade, indice);
  registrarLeitura(s);
  const pendentes = perguntasPendentes(s, unidade, s.secaoId);
  if (pendentes.length) iniciarPerguntas(s, pendentes);
  else seguirSecao(s, unidade);
  return true;
}

// Percurso anterior à F13, para a sessão que não pôde ser convertida.
function leituraAntiga(s, a, unidade, indice) {
  const proxima = unidade.secoes[indice + 1];
  if (a === "proxima-secao") {
    const destino = proxima ?? secaoAnteriorPendente(s, unidade);
    if (!destino) return false;
    registrarLeitura(s);
    s.secaoId = destino.id;
    return true;
  }
  if (proxima || secaoAnteriorPendente(s, unidade)) return false;
  registrarLeitura(s);
  iniciarPerguntas(
    s,
    unidade.perguntas.map((p) => p.id),
  );
  return true;
}

function revelar(s) {
  if (s.aberta) return false;
  s.aberta = true;
  return true;
}

async function recuperacao(db, s, a, unidade, perguntasAtivas, itemId, now) {
  if (s.ids?.[s.i] !== itemId || perguntaAtual(s) !== itemId) return false;
  const ativo = perguntasAtivas.some((p) => p.id === itemId);
  if (!ativo || !unidade?.perguntas.some((p) => p.id === itemId)) {
    if (
      a !== "pular-indisponivel" ||
      (!s.revisao && !unidade) ||
      (s.revisao && !s.unidadeId && ativo)
    )
      return false;
    avancarPergunta(s, unidade);
    return true;
  }
  if (a === "abrir") return revelar(s);
  if (!s.aberta) return false;
  const anterior = Object.hasOwn(db.cards, itemId) ? db.cards[itemId] : null;
  if (!s.revisao && anterior) {
    if (a !== "continuar-consulta") return false;
    avancarPergunta(s, unidade);
    return true;
  }
  if (!["1", "2", "3", "4"].includes(a)) return false;
  if (s.revisao && (!anterior || anterior.dueAt > now)) return false;
  const resultado = await avaliar(anterior, Number(a), now);
  if (
    db.sessao !== s ||
    !s.aberta ||
    perguntaAtual(s) !== itemId ||
    (db.cards[itemId] ?? null) !== anterior
  )
    return false;
  const evento = {
    ...tentativa(s, unidade, itemId, now),
    id: itemId,
    perguntaId: itemId,
    registro: resultado.revlog,
    motor: resultado.motor,
  };
  db.cards[itemId] = resultado.card;
  db.historico.push(evento);
  avancarPergunta(s, unidade);
  return true;
}

// A migração identifica assim as sessões que só guardavam o cursor linear.
export function percursoLinearLegado(s) {
  return s.id?.startsWith("legado.") === true;
}

export function casosPendentes(db, s, unidade) {
  const respondidos = new Set(
    db.casos
      .filter((evento) => evento.sessaoId === s.id)
      .map((evento) => evento.casoId),
  );
  const inicio = percursoLinearLegado(s)
    ? posicaoSalva(unidade.casos, s.casoId)
    : 0;
  return unidade.casos.filter(
    (caso, i) => i >= inicio && !respondidos.has(caso.id),
  );
}

function aplicacao(db, s, a, unidade, now) {
  const pendentes = casosPendentes(db, s, unidade);
  const indice = posicaoSalva(pendentes, s.casoId);
  if (indice < 0) {
    if (a !== "pular-indisponivel") return false;
    s.aberta = false;
    if (pendentes.length) s.casoId = pendentes[0].id;
    else s.etapa = "conclusão";
    return true;
  }
  if (a.startsWith("ir-caso/")) {
    if (percursoLinearLegado(s)) return false;
    const id = a.slice("ir-caso/".length);
    if (id === s.casoId || !pendentes.some((caso) => caso.id === id))
      return false;
    s.casoId = id;
    s.aberta = false;
    return true;
  }
  if (a === "abrir") return revelar(s);
  if (!s.aberta || (a !== "acerto" && a !== "erro")) return false;
  const caso = pendentes[indice];
  db.casos.push({
    ...tentativa(s, unidade, caso.id, now),
    casoId: caso.id,
    acerto: a === "acerto",
    fundamentacaoEsperada: globalThis.structuredClone(caso.quesitos),
  });
  s.aberta = false;
  const proximo =
    pendentes[indice + 1] ?? pendentes.find((c) => c.id !== caso.id);
  if (proximo) s.casoId = proximo.id;
  else {
    s.resultado =
      a === "acerto"
        ? "Último caso resolvido corretamente."
        : "Último caso a rever.";
    s.etapa = "conclusão";
  }
  return true;
}

export async function agir(
  db,
  a,
  unidade,
  perguntasAtivas,
  now = new Date(),
  itemId,
) {
  if (typeof a !== "string") return false;
  if (["Hoje", "Lei", "Revisar", "Progresso"].includes(a)) return a;
  if (a === "voltar") return db.sessao ? undefined : "Hoje";

  if (a === "ler") {
    if (!unidade || db.sessao?.revisao) return "Lei";
    if (db.sessao?.unidadeId === unidade.id) return;
    const guardadas = (db.sessoesGuardadas ??= []);
    if (db.sessao) guardadas.push(db.sessao);
    db.sessao = guardadas.find((s) => s.unidadeId === unidade.id) ?? {
      ...novaSessao(now),
      unidadeId: unidade.id,
      revisaoEditorial: unidade.revisaoEditorial,
      etapa: "leitura",
      percurso: "secao",
      secaoId: unidade.secoes[0].id,
    };
    db.sessoesGuardadas = guardadas.filter((s) => s !== db.sessao);
    return;
  }

  if (a === "revisar") {
    if (db.sessao?.revisao) return;
    const ids = fila(db, perguntasAtivas, now);
    if (!ids.length) return "Hoje";
    db.pausa = db.sessao;
    db.sessao = {
      ...novaSessao(now),
      versaoFormato: 2,
      etapa: "recuperação",
      revisao: true,
      ids,
      i: 0,
      perguntaId: ids[0],
    };
    return;
  }

  const s = db.sessao;
  if (!s) return false;
  if (a === "fim" && s.etapa === "conclusão") {
    registrarConclusao(db, s, unidade);
    db.sessao = s.revisao ? db.pausa : null;
    db.pausa = null;
    return "Hoje";
  }

  // A ação carrega o ID da tela que a originou. Um clique atrasado não
  // deve responder ao novo item, mesmo que as duas telas usem o mesmo botão.
  const esperado = itemDaEtapa(s);
  if (
    !itemId ||
    itemId !== (esperado ?? (a === "pular-indisponivel" ? s.id : undefined))
  )
    return false;
  if (unidade && s.unidadeId && unidade.id !== s.unidadeId) return false;

  let mudou;
  switch (s.etapa) {
    case "leitura":
      mudou = unidade && leitura(s, a, unidade);
      break;
    case "recuperação":
      mudou = await recuperacao(
        db,
        s,
        a,
        unidade,
        perguntasAtivas,
        itemId,
        now,
      );
      break;
    case "aplicação":
      mudou = unidade && aplicacao(db, s, a, unidade, now);
      break;
  }
  if (!mudou) return false;
  s.atualizadaEm = now;
  if (
    !s.revisao &&
    (a === "pular-indisponivel" ||
      s.revisaoEditorial !== unidade?.revisaoEditorial)
  )
    s.percursoAlterado = true;
  if (s.etapa === "conclusão") registrarConclusao(db, s, unidade);
}
