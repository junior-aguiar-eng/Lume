import { DefaultScheduler, Rating } from "ts-fsrs";
const motor = await DefaultScheduler();
export const esquemasFsrs = motor.schema;
export const notas = new Map([
  [Rating.Again, "Errei ou faltou algo essencial"],
  [Rating.Hard, "Acertei com dificuldade"],
  [Rating.Good, "Acertei"],
  [Rating.Easy, "Acertei com facilidade"],
]);
export async function avaliar(anterior, grade, now = new Date()) {
  if (!notas.has(grade)) throw Error("Avaliação inválida");
  return motor.review({ card: anterior ?? motor.newCard({ now }), grade, now });
}
export function vencidas(cards, now = new Date()) {
  return Object.keys(cards)
    .filter((id) => cards[id].dueAt <= now)
    .sort((a, b) => cards[a].dueAt - cards[b].dueAt);
}
