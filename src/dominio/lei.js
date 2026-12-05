import { estadoDoArtigo } from "./revisao-artigos.js";
import { retencao } from "./revisao.js";

// Domínio (seção 7): média da retenção estimada nas perguntas com cartão.
// Sem cartão, não há domínio a mostrar.
export function dominio(cards, perguntas, now = new Date()) {
  const valores = perguntas
    .filter((p) => Object.hasOwn(cards, p.id))
    .map((p) => retencao(cards[p.id], now))
    .filter((valor) => valor !== undefined);
  if (!valores.length) return;
  return valores.reduce((soma, valor) => soma + valor, 0) / valores.length;
}

// O que o estudante já sabe do artigo: domínio pelas perguntas e
// vencimento de qualquer cartão ligado a ele, inclusive o da leitura.
export function situacaoDoArtigo(db, perguntas, d, now = new Date()) {
  const cartoes = perguntas
    .filter((p) => Object.hasOwn(db.cards, p.id))
    .map((p) => db.cards[p.id]);
  const leitura = estadoDoArtigo(db, d)?.card;
  if (leitura) cartoes.push(leitura);
  return {
    dominio: dominio(db.cards, perguntas, now),
    estudado: cartoes.length > 0,
    vencido: cartoes.some((card) => card.dueAt <= now),
  };
}
