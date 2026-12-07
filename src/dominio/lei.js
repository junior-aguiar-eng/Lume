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

// Estados de estudo, com o mesmo nome em todas as telas. "Dominada" exige
// que todas as perguntas do artigo tenham voltado ao menos uma vez em
// revisão, que nada tenha vencido e que a retenção estimada seja de 90% ou
// mais (a retenção-alvo padrão do FSRS). Um acerto isolado não basta.
export const limiteDeDominio = 0.9;
export const estados = ["nova", "em estudo", "para revisar", "dominada"];
export const rotulosDeEstado = new Map([
  ["nova", "Nova"],
  ["em estudo", "Em estudo"],
  ["para revisar", "Para revisar"],
  ["dominada", "Dominada"],
]);

// O que o estudante já sabe do artigo: domínio pelas perguntas, vencimento
// de qualquer cartão ligado a ele, inclusive o da leitura, e o estado.
export function situacaoDoArtigo(db, perguntas, d, now = new Date()) {
  const cartoesDasPerguntas = perguntas
    .filter((p) => Object.hasOwn(db.cards, p.id))
    .map((p) => db.cards[p.id]);
  const cartoes = [...cartoesDasPerguntas];
  const leitura = estadoDoArtigo(db, d)?.card;
  if (leitura) cartoes.push(leitura);
  const valor = dominio(db.cards, perguntas, now);
  const vencido = cartoes.some((card) => card.dueAt <= now);
  const estudado = cartoes.length > 0;
  const dominada =
    estudado &&
    !vencido &&
    perguntas.length > 0 &&
    cartoesDasPerguntas.length === perguntas.length &&
    cartoesDasPerguntas.every(
      (card) => card.reps >= 2 && card.scheduleStatus === "review",
    ) &&
    valor !== undefined &&
    valor >= limiteDeDominio;
  return {
    dominio: valor,
    estudado,
    vencido,
    estado: !estudado
      ? "nova"
      : vencido
        ? "para revisar"
        : dominada
          ? "dominada"
          : "em estudo",
  };
}

// Situação de conferência do texto do artigo (seção 5.4). O texto importado
// ainda não passou por conferência humana; o curado só chega ao estudo por uma
// unidade conferida, e na demonstração aparece como amostra.
export const rotulosDeConferencia = new Map([
  ["pendente", "Conferência pendente"],
  ["conferido", "Conferido"],
  ["amostra", "Amostra sem conferência"],
]);

export function conferenciaDoArtigo(d, unidadesDoArtigo = []) {
  if (d.situacao === "importado") return "pendente";
  return unidadesDoArtigo.some((u) => u.situacao === "conferido")
    ? "conferido"
    : "amostra";
}
