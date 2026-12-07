import { Rating } from "ts-fsrs";
import { avaliar, criarCartao } from "./revisao.js";

// Caso integrado do mapa do instituto (F15) na fila de Revisar. Como o
// artigo, tem cartão próprio, separado do das perguntas, e duas escolhas. A
// chave leva a versão do conteúdo: uma mudança material cria outro cartão e
// retira o antigo da fila, sem apagar o histórico.

export const notasDoCaso = new Map([
  ["acertei", Rating.Good],
  ["errei", Rating.Again],
]);

export const ehCaso = (id) => typeof id === "string" && id.startsWith("caso:");

export function chaveDoCaso(caso) {
  if (
    typeof caso?.id !== "string" ||
    !/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(caso.id) ||
    typeof caso.versao !== "string" ||
    !/^[a-f0-9]{64}$/.test(caso.versao)
  )
    return;
  return "caso:" + caso.id + ":" + caso.versao;
}

export function estadoDoCaso(db, caso) {
  const chave = chaveDoCaso(caso);
  return chave ? db.revisoesCasos?.[chave] : undefined;
}

// Todos os casos integrados do catálogo, com o mapa de origem.
export function casosIntegrados(catalogo) {
  return (catalogo.mapas ?? []).flatMap((mapa) =>
    mapa.casos.map((caso) => ({ mapa, caso })),
  );
}

export function casoDaChave(chave, catalogo) {
  return casosIntegrados(catalogo).find(
    ({ caso }) => chaveDoCaso(caso) === chave,
  );
}

// Registra a tentativa: avança o cartão do caso e anota o resultado como
// caso, para que a Aplicação o conte. Devolve falso se a escolha não cabe:
// só se avalia um caso novo ou vencido.
export async function avaliarCaso(
  db,
  { mapa, caso },
  escolha,
  now = new Date(),
  sessaoId,
) {
  const chave = chaveDoCaso(caso);
  if (
    !chave ||
    !notasDoCaso.has(escolha) ||
    !(now instanceof Date) ||
    !Number.isFinite(+now)
  )
    return false;
  const anterior = db.revisoesCasos?.[chave];
  if (
    anterior &&
    (now < anterior.card.lastReviewAt || anterior.card.dueAt > now)
  )
    return false;
  const base = anterior?.card ?? criarCartao(now);
  const { card, revlog, motor } = await avaliar(
    base,
    notasDoCaso.get(escolha),
    now,
  );
  if (db.revisoesCasos?.[chave] !== anterior) return false;
  (db.revisoesCasos ??= {})[chave] = {
    escolha,
    base,
    card,
    historico: [...(anterior?.historico ?? []), { registro: revlog, motor }],
  };
  db.casos.push({
    idEvento: globalThis.crypto.randomUUID(),
    ...(sessaoId ? { sessaoId } : {}),
    unidadeId: mapa.id,
    casoId: caso.id,
    data: now,
    revisao: Boolean(anterior),
    acerto: escolha === "acertei",
    fundamentacaoEsperada: globalThis.structuredClone(caso.quesitos),
  });
  return true;
}

export function casosAgendados(db, catalogo) {
  if (!db.revisoesCasos) return [];
  return casosIntegrados(catalogo)
    .map((item) => ({ item, registro: estadoDoCaso(db, item.caso) }))
    .filter(({ registro }) => registro)
    .sort(
      (a, b) =>
        a.registro.card.dueAt - b.registro.card.dueAt ||
        a.item.caso.id.localeCompare(b.item.caso.id),
    )
    .map(({ item }) => item);
}
