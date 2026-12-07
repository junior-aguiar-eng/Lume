import { Rating } from "ts-fsrs";
import { avaliar, criarCartao } from "./revisao.js";

// Contraste do mapa do instituto (D22 / E04) na fila de Revisar. Assim como
// artigos e casos integrados, tem cartão próprio identificado por chave com
// SHA-256 do conteúdo: uma mudança material cria outro cartão e retira o
// antigo da fila, sem apagar o histórico.

export const notasDoContraste = new Map([
  ["acertei", Rating.Good],
  ["errei", Rating.Again],
]);

export const ehContraste = (id) =>
  typeof id === "string" && id.startsWith("contraste:");

export function chaveDoContraste(contraste) {
  if (
    typeof contraste?.id !== "string" ||
    !/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(contraste.id) ||
    typeof contraste.versao !== "string" ||
    !/^[a-f0-9]{64}$/.test(contraste.versao)
  )
    return;
  return "contraste:" + contraste.id + ":" + contraste.versao;
}

export function estadoDoContrasteSalvo(db, contraste) {
  const chave = chaveDoContraste(contraste);
  return chave ? db?.revisoesContrastes?.[chave] : undefined;
}

// Todos os exercícios de Contraste do catálogo, com o mapa de origem.
export function contrastesDoAcervo(catalogo) {
  return (catalogo?.mapas ?? []).flatMap((mapa) =>
    (mapa.contrastes ?? []).map((contraste) => ({ mapa, contraste })),
  );
}

export function contrasteDaChave(chave, catalogo) {
  return contrastesDoAcervo(catalogo).find(
    ({ contraste }) => chaveDoContraste(contraste) === chave,
  );
}

// Registra a conclusão/revisão do Contraste via FSRS. Só grava quando ainda
// não há cartão (primeira conclusão no Mapa) ou quando o cartão já venceu.
export async function avaliarContraste(
  db,
  { contraste },
  escolha,
  now = new Date(),
  sessaoId,
) {
  const chave = chaveDoContraste(contraste);
  if (
    !chave ||
    !notasDoContraste.has(escolha) ||
    !(now instanceof Date) ||
    !Number.isFinite(+now)
  )
    return false;
  const anterior = db.revisoesContrastes?.[chave];
  if (
    anterior &&
    (now < anterior.card.lastReviewAt || anterior.card.dueAt > now)
  )
    return false;
  const base = anterior?.card ?? criarCartao(now);
  const { card, revlog, motor } = await avaliar(
    base,
    notasDoContraste.get(escolha),
    now,
  );
  if (db.revisoesContrastes?.[chave] !== anterior) return false;
  const entrada = {
    registro: revlog,
    motor,
    ...(sessaoId ? { sessaoId } : {}),
  };
  (db.revisoesContrastes ??= {})[chave] = {
    escolha,
    base,
    card,
    historico: [...(anterior?.historico ?? []), entrada],
  };
  return true;
}

export function contrastesAgendados(db, catalogo) {
  if (!db?.revisoesContrastes) return [];
  return contrastesDoAcervo(catalogo)
    .map((item) => ({
      item,
      registro: estadoDoContrasteSalvo(db, item.contraste),
    }))
    .filter(({ registro }) => registro)
    .sort(
      (a, b) =>
        a.registro.card.dueAt - b.registro.card.dueAt ||
        a.item.contraste.id.localeCompare(b.item.contraste.id),
    )
    .map(({ item }) => item);
}
