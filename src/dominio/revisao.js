import { DefaultScheduler, FSRSVersion, Rating } from "ts-fsrs";
const motor = await DefaultScheduler();
export const esquemasFsrs = motor.schema;
export const notas = new Map([
  [Rating.Again, "Errei ou faltou algo essencial"],
  [Rating.Hard, "Acertei com dificuldade"],
  [Rating.Good, "Acertei"],
  [Rating.Easy, "Acertei com facilidade"],
]);
export function criarCartao(now) {
  return motor.newCard({ now });
}

export async function avaliar(anterior, grade, now = new Date()) {
  if (!notas.has(grade)) throw Error("Avaliação inválida");
  const resultado = motor.review({
    card: anterior ?? criarCartao(now),
    grade,
    now,
  });
  return {
    ...resultado,
    motor: {
      biblioteca: "ts-fsrs",
      versao: FSRSVersion,
      modelo: motor.definition.model.name,
      parametros: globalThis.structuredClone(motor.config),
    },
  };
}
// Próximo vencimento de cada nota, calculado pelo mesmo motor que agenda
// (sem fuzz), para mostrar o intervalo antes da escolha.
export function previsoes(anterior, now = new Date()) {
  const vencimentos = new Map();
  for (const { card, revlog } of motor.preview({
    card: anterior ?? criarCartao(now),
    now,
  }))
    vencimentos.set(revlog.rating, card.dueAt);
  return vencimentos;
}

export function vencidas(cards, now = new Date()) {
  return Object.keys(cards)
    .filter((id) => cards[id].dueAt <= now)
    .sort(
      (a, b) => cards[a].dueAt - cards[b].dueAt || (a < b ? -1 : a > b ? 1 : 0),
    );
}

export function proximoVencimento(cards, perguntasAtivas, now = new Date()) {
  let proximo;
  for (const { id } of perguntasAtivas) {
    if (!Object.hasOwn(cards, id)) continue;
    const vencimento = cards[id].dueAt;
    if (vencimento > now && (!proximo || vencimento < proximo))
      proximo = vencimento;
  }
  return proximo;
}

// Retenção estimada pelo FSRS no instante dado. Sem revisão, não há estimativa.
export function retencao(card, now = new Date()) {
  if (!card?.lastReviewAt) return;
  const dias = Math.max(0, (now - card.lastReviewAt) / 864e5);
  const valor = motor.model.forgettingCurve(card, dias);
  return Number.isFinite(valor) ? valor : undefined;
}
