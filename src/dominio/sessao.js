import { avaliar, vencidas } from "./revisao.js";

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

function avancarPergunta(s, unidade) {
  s.aberta = false;
  const indice = s.ids.indexOf(perguntaAtual(s));
  s.i = (indice < 0 ? s.i : indice) + 1;
  s.perguntaId = s.ids[s.i];
  if (s.perguntaId !== undefined) return;
  delete s.perguntaId;
  s.etapa = s.revisao ? "conclusão" : "aplicação";
  if (!s.revisao) s.casoId = unidade.casos[0].id;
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

export async function agir(db, a, unidade, perguntasAtivas, now = new Date()) {
  if (["Hoje", "Acervo", "Progresso"].includes(a)) return a;
  if (a === "voltar") return;

  if (a === "ler") {
    if (!unidade || db.sessao?.revisao) return "Acervo";
    if (db.sessao?.unidadeId === unidade.id) return;
    const guardadas = (db.sessoesGuardadas ??= []);
    if (db.sessao) guardadas.push(db.sessao);
    db.sessao = guardadas.find((s) => s.unidadeId === unidade.id) ?? {
      ...novaSessao(now),
      unidadeId: unidade.id,
      revisaoEditorial: unidade.revisaoEditorial,
      etapa: "leitura",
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
  if (!s) return "Hoje";
  if (a === "fim" && s.etapa === "conclusão") {
    db.sessao = s.revisao ? db.pausa : null;
    db.pausa = null;
    return "Hoje";
  }

  s.atualizadaEm = now;
  if (a === "pular-indisponivel") {
    if (s.etapa === "recuperação" && (s.revisao || unidade)) {
      avancarPergunta(s, unidade);
    } else if (unidade && s.etapa === "leitura") {
      s.secaoId =
        unidade.secoes.find((secao) => !s.secoesConcluidas?.includes(secao.id))
          ?.id ?? unidade.secoes[0].id;
    } else if (unidade && s.etapa === "aplicação") {
      const respondidos = new Set(
        db.casos.filter((c) => c.sessaoId === s.id).map((c) => c.casoId),
      );
      const proximo = unidade.casos.find((c) => !respondidos.has(c.id));
      s.aberta = false;
      if (proximo) s.casoId = proximo.id;
      else s.etapa = "conclusão";
    }
    return;
  }

  if (!unidade) return "Hoje";
  if (a === "proxima-secao" && s.etapa === "leitura") {
    const posicao = posicaoSalva(unidade.secoes, s.secaoId);
    if (posicao >= 0 && unidade.secoes[posicao + 1]) {
      registrarLeitura(s);
      s.secaoId = unidade.secoes[posicao + 1].id;
    }
    return;
  }
  if (a === "perguntas" && s.etapa === "leitura") {
    registrarLeitura(s);
    Object.assign(s, {
      etapa: "recuperação",
      ids: unidade.perguntas.map((p) => p.id),
      i: 0,
      perguntaId: unidade.perguntas[0].id,
      aberta: false,
    });
    return;
  }
  if (a === "abrir" && ["recuperação", "aplicação"].includes(s.etapa)) {
    s.aberta = true;
    return;
  }
  if (!s.aberta) return;
  if ((a === "acerto" || a === "erro") && s.etapa === "aplicação") {
    const posicao = posicaoSalva(unidade.casos, s.casoId);
    if (posicao < 0) return;
    const casoId = unidade.casos[posicao].id;
    db.casos.push({
      ...tentativa(s, unidade, casoId, now),
      casoId,
      acerto: a === "acerto",
    });
    s.aberta = false;
    const proximo = unidade.casos[posicao + 1];
    if (proximo) s.casoId = proximo.id;
    else {
      s.resultado =
        a === "acerto"
          ? "Último caso resolvido corretamente."
          : "Último caso a rever.";
      s.etapa = "conclusão";
    }
    return;
  }
  if (s.etapa !== "recuperação") return;
  const id = perguntaAtual(s);
  if (!unidade.perguntas.some((p) => p.id === id)) return;
  const anterior = Object.hasOwn(db.cards, id) ? db.cards[id] : null;
  const r = await avaliar(anterior, Number(a), now);
  db.cards[id] = r.card;
  db.historico.push({
    ...tentativa(s, unidade, id, now),
    id,
    perguntaId: id,
    registro: r.revlog,
  });
  avancarPergunta(s, unidade);
}
