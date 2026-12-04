import { avaliar, vencidas } from "./revisao.js";
export const fila = (db, perguntas, now = new Date()) =>
  vencidas(db.cards, now).filter((id) => perguntas.some((p) => p.id === id));
export async function agir(db, a, perguntas, now = new Date()) {
  if (["Hoje", "Acervo", "Progresso"].includes(a)) {
    return a;
  }

  if (a === "voltar") return;
  if (a === "ler") {
    db.sessao = { etapa: "leitura" };
    return;
  }
  if (a === "revisar") {
    if (!fila(db, perguntas, now).length) {
      return "Hoje";
    }
    if (!db.sessao?.revisao) db.pausa = db.sessao;
    if (!db.sessao?.revisao || db.sessao.etapa === "conclusão")
      db.sessao = {
        etapa: "recuperação",
        revisao: true,
        ids: fila(db, perguntas, now),
        i: 0,
      };
    return;
  }
  const s = db.sessao;
  if (a === "fim") {
    db.sessao = s.revisao ? db.pausa : null;
    db.pausa = null;
    return "Hoje";
  }
  if (a === "perguntas") {
    Object.assign(s, {
      etapa: "recuperação",
      ids: perguntas.map((p) => p.id),
      i: 0,
    });
    return;
  }
  if (a === "abrir") {
    s.aberta = true;
    return;
  }
  if (a === "acerto" || a === "erro") {
    if (!s.aberta || s.etapa !== "aplicação") return;
    s.resultado =
      a === "acerto"
        ? "Caso resolvido corretamente."
        : "Caso a rever. Confira a diferença entre legitimidade e autorização.";
    db.casos.push({ acerto: a === "acerto", data: now });
    s.etapa = "conclusão";
    return;
  }
  if (!s.aberta || s.etapa !== "recuperação") return;
  const id = s.ids[s.i],
    r = await avaliar(db.cards[id], Number(a), now);
  db.cards[id] = r.card;
  db.historico.push({ id, revisao: !!s.revisao, registro: r.revlog });
  s.aberta = false;
  if (++s.i === s.ids.length) s.etapa = s.revisao ? "conclusão" : "aplicação";
}
