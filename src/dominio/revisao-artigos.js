import { Rating } from "ts-fsrs";
import { avaliar, criarCartao } from "./revisao.js";

export const notasDoArtigo = new Map([
  ["entendi", Rating.Good],
  ["revisar", Rating.Again],
]);

export function chaveDoArtigo(d) {
  if (
    typeof d?.id !== "string" ||
    !/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(d.id) ||
    typeof d.versaoTexto !== "string" ||
    !/^[a-f0-9]{64}$/.test(d.versaoTexto)
  )
    return;
  return d.id + "@" + d.versaoTexto;
}

export function estadoDoArtigo(db, d) {
  const chave = chaveDoArtigo(d);
  return chave ? db.revisoesArtigos?.[chave] : undefined;
}

export function escolhaVigenteDoArtigo(registro, escolha, agora) {
  return Boolean(
    registro &&
    registro.escolha === escolha &&
    agora >= registro.card.lastReviewAt &&
    agora < registro.card.dueAt,
  );
}

export async function avaliarArtigo(db, d, escolha, now = new Date()) {
  const chave = chaveDoArtigo(d);
  if (
    !chave ||
    !notasDoArtigo.has(escolha) ||
    !(now instanceof Date) ||
    !Number.isFinite(+now)
  )
    return false;
  const anterior = db.revisoesArtigos?.[chave];
  if (anterior && now < anterior.card.lastReviewAt) return false;
  if (escolhaVigenteDoArtigo(anterior, escolha, now)) return false;
  const corrigindo = anterior && now < anterior.card.dueAt;
  const base = corrigindo
    ? anterior.base
    : (anterior?.card ?? criarCartao(now));
  const { card, revlog, motor } = await avaliar(
    base,
    notasDoArtigo.get(escolha),
    now,
  );
  if (db.revisoesArtigos?.[chave] !== anterior) return false;
  const historico = anterior?.historico ?? [];
  const registro = {
    escolha,
    base,
    card,
    historico: [
      ...(corrigindo ? historico.slice(0, -1) : historico),
      { registro: revlog, motor },
    ],
  };
  (db.revisoesArtigos ??= {})[chave] = registro;
  return true;
}

export function artigosAgendados(db, catalogo) {
  if (!db.revisoesArtigos) return [];
  const atuais = [];
  for (const d of catalogo.dispositivos.values()) {
    const registro = estadoDoArtigo(db, d);
    if (registro) atuais.push({ d, vencimento: registro.card.dueAt });
  }
  return atuais
    .sort((a, b) => a.vencimento - b.vencimento || a.d.id.localeCompare(b.d.id))
    .map((item) => item.d);
}
