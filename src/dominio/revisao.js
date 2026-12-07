import { DefaultScheduler, FSRSVersion, Rating } from "ts-fsrs";
const dia = 86400000;
// Limites do Lume sobre a proposta do FSRS. A primeira nota vem minutos
// depois da leitura e mede sobretudo a memória de curto prazo; por isso a
// primeira volta ocorre em até um dia. O teto mantém todo item em circulação
// durante a preparação para a prova.
export const primeiroIntervaloDias = 1;
export const intervaloMaximoDias = 60;
// Retenção-alvo (F16): a probabilidade de lembrar que o estudante quer ter
// quando a revisão chegar. É preferência do aparelho, entre 85% e 95%; o
// padrão do FSRS é 90%. Vale só para as próximas avaliações: cartões já
// agendados e o histórico não mudam, e cada evento guarda os parâmetros com
// que foi calculado.
export const retencaoPadrao = 0.9;
export const retencaoMinima = 0.85;
export const retencaoMaxima = 0.95;
// Limite padrão de lapsos (E07) a partir do qual o cartão é sinalizado como
// ponto crítico (leech), sugerindo releitura do artigo ou do contraste.
export const limiteDeLapsos = 4;
const criarMotor = (alvo) =>
  DefaultScheduler({
    maximumInterval: intervaloMaximoDias,
    desiredRetention: alvo,
    enableFuzz: true,
  });
let alvoDeRetencao = retencaoPadrao;
let motor = await criarMotor(alvoDeRetencao);

export const retencaoAlvo = () => alvoDeRetencao;
export const retencaoValida = (valor) =>
  Number.isFinite(valor) &&
  valor >= retencaoMinima - 1e-9 &&
  valor <= retencaoMaxima + 1e-9;

export function ehPontoCritico(card, limite = limiteDeLapsos) {
  return Boolean(card && (card.lapses ?? 0) >= limite);
}

// Aceita o alvo arredondado a 1%; devolve falso se estiver fora dos limites.
export async function definirRetencaoAlvo(valor) {
  if (!retencaoValida(valor)) return false;
  const alvo = Math.round(valor * 100) / 100;
  motor = await criarMotor(alvo);
  alvoDeRetencao = alvo;
  return true;
}

function limitar(card, novo, desde) {
  const limite = novo ? primeiroIntervaloDias : intervaloMaximoDias;
  if (card.dueAt - desde <= limite * dia) return card;
  return {
    ...card,
    dueAt: new Date(+desde + limite * dia),
    scheduledDays: limite,
  };
}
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
  const card = anterior ?? criarCartao(now);
  const resultado = motor.review({ card, grade, now });
  return {
    ...resultado,
    card: limitar(resultado.card, card.reps === 0, now),
    motor: {
      biblioteca: "ts-fsrs",
      versao: FSRSVersion,
      modelo: motor.definition.model.name,
      parametros: globalThis.structuredClone(motor.config),
    },
  };
}

// Reverte exatamente a última avaliação de um cartão usando o rollback nativo
// do ts-fsrs v6 a partir do revlog salvo (E07, V09).
export function desfazerAvaliacao(card, revlog) {
  if (!card || !revlog) return null;
  return motor.rollback({ card, revlog });
}

// Próximo vencimento de cada nota, calculado pelo mesmo motor que agenda
// (com fuzzing determinístico por cartão), para mostrar o intervalo antes da escolha.
export function previsoes(anterior, now = new Date()) {
  const vencimentos = new Map();
  const base = anterior ?? criarCartao(now);
  for (const { card, revlog } of motor.preview({ card: base, now }))
    vencimentos.set(revlog.rating, limitar(card, base.reps === 0, now).dueAt);
  return vencimentos;
}

// Cartões agendados antes dos limites: o vencimento passa a respeitá-los,
// contado da última avaliação. Estabilidade, dificuldade e histórico ficam
// como estão. Devolve quantos cartões mudaram; repetir não altera nada.
export function ajustarAgenda(db) {
  let ajustados = 0;
  const ajustar = (card) => {
    if (!card?.lastReviewAt) return card;
    const novo = limitar(card, card.reps === 1, card.lastReviewAt);
    if (novo !== card) ajustados += 1;
    return novo;
  };
  for (const id of Object.keys(db.cards)) db.cards[id] = ajustar(db.cards[id]);
  for (const mapa of [
    db.revisoesArtigos,
    db.revisoesCasos,
    db.revisoesContrastes,
  ])
    for (const registro of Object.values(mapa ?? {}))
      registro.card = ajustar(registro.card);
  return ajustados;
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
