import { avaliar, vencidas } from "./revisao.js";

export const fila = (db, perguntas, now = new Date()) => {
  const ids = new Set(perguntas.map((p) => p.id));
  return vencidas(db.cards, now).filter((id) => ids.has(id));
};

// A base original só criava sessões da unidade demonstrativa. A associação
// é feita em memória e não atribui registros antigos a uma unidade nova.
export function reconhecerLegado(db, idLegado) {
  if (!idLegado) return;
  for (const sessao of [db.sessao, db.pausa, ...(db.sessoesGuardadas ?? [])]) {
    if (sessao && !sessao.unidadeId && !sessao.versaoFormato)
      sessao.unidadeId = idLegado;
  }
}

export function posicaoSalva(itens, id) {
  // A primeira versão tinha uma seção e um caso e não gravava posição.
  return id === undefined ? 0 : itens.findIndex((item) => item.id === id);
}

export function unidadeDaSessao(s, unidades) {
  if (!s) return;
  if (s.revisao && s.etapa === "recuperação" && s.versaoFormato === 2)
    return unidades.find((u) => u.perguntas.some((p) => p.id === s.ids[s.i]));
  return unidades.find((u) => u.id === s.unidadeId);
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
      unidadeId: unidade.id,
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
      versaoFormato: 2,
      etapa: "recuperação",
      revisao: true,
      ids,
      i: 0,
    };
    return;
  }

  const s = db.sessao;
  if (!s) return "Hoje";
  if (a === "fim") {
    db.sessao = s.revisao ? db.pausa : null;
    db.pausa = null;
    return "Hoje";
  }

  if (a === "pular-indisponivel" && s.revisao) {
    s.aberta = false;
    if (++s.i >= s.ids.length) s.etapa = "conclusão";
    return;
  }
  if (!unidade) return "Hoje";
  if (a === "proxima-secao" && s.etapa === "leitura") {
    const posicao = posicaoSalva(unidade.secoes, s.secaoId);
    if (posicao >= 0 && unidade.secoes[posicao + 1])
      s.secaoId = unidade.secoes[posicao + 1].id;
    return;
  }
  if (a === "perguntas" && s.etapa === "leitura") {
    Object.assign(s, {
      etapa: "recuperação",
      ids: unidade.perguntas.map((p) => p.id),
      i: 0,
      aberta: false,
    });
    return;
  }
  if (a === "abrir") {
    s.aberta = true;
    return;
  }
  if (!s.aberta) return;
  if ((a === "acerto" || a === "erro") && s.etapa === "aplicação") {
    const posicao = posicaoSalva(unidade.casos, s.casoId);
    if (posicao < 0) return;
    db.casos.push({
      unidadeId: unidade.id,
      casoId: unidade.casos[posicao].id,
      acerto: a === "acerto",
      data: now,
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
  const id = s.ids[s.i];
  const anterior = Object.hasOwn(db.cards, id) ? db.cards[id] : null;
  const r = await avaliar(anterior, Number(a), now);
  db.cards[id] = r.card;
  db.historico.push({ id, revisao: !!s.revisao, registro: r.revlog });
  s.aberta = false;
  if (++s.i === s.ids.length) {
    s.etapa = s.revisao ? "conclusão" : "aplicação";
    if (!s.revisao) s.casoId = unidade.casos[0].id;
  }
}
