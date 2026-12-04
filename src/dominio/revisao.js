import { DefaultScheduler, Rating } from "ts-fsrs";
const motor = DefaultScheduler();
export const notas = new Map([
  [Rating.Again, "Errei ou faltou algo essencial"],
  [Rating.Hard, "Acertei com dificuldade"],
  [Rating.Good, "Acertei"],
  [Rating.Easy, "Acertei com facilidade"],
]);
export async function avaliar(anterior, grade, now = new Date()) {
  if (!notas.has(grade)) throw Error("Avaliação inválida");
  const s = await motor;
  return s.review({ card: anterior ?? s.newCard({ now }), grade, now });
}
export function vencidas(cards, now = new Date()) {
  return Object.keys(cards)
    .filter((id) => cards[id].dueAt <= now)
    .sort((a, b) => cards[a].dueAt - cards[b].dueAt);
}
