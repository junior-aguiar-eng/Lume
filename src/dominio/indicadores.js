import { diaLocal } from "./painel.js";

const diasDaJanela = 30;

// Primeira exposição de cada pergunta e, por dia civil local, a primeira nota
// de revisão dentro da janela.
function observarPerguntas(historico, inicio, agora) {
  const porPergunta = new Map();
  for (const evento of historico) {
    const id = evento.perguntaId ?? evento.id;
    const { reviewTime, lastReviewAt } = evento.registro;
    if (!id || evento.legadoAmbiguo || reviewTime > agora) continue;
    let item = porPergunta.get(id);
    if (!item) {
      item = { exposicao: reviewTime, dias: new Map() };
      porPergunta.set(id, item);
    }
    // Um log parcial pode comprovar uma exposição anterior sem revelar a nota
    // inicial; a revisão no dia dessa exposição não conta.
    if (reviewTime < item.exposicao) item.exposicao = reviewTime;
    if (lastReviewAt && lastReviewAt < item.exposicao)
      item.exposicao = lastReviewAt;
    if (reviewTime < inicio) continue;
    // A base anterior à F05 também gerava logs de FSRS numa releitura.
    if (evento.revisao !== true) continue;
    const dia = diaLocal(reviewTime);
    const anterior = item.dias.get(dia);
    if (!anterior || reviewTime < anterior.reviewTime)
      item.dias.set(dia, evento.registro);
  }
  return porPergunta;
}

// Indicadores do Progresso (R09): "Lembrou na revisão" nos últimos 30 dias e
// "Casos certos" na autoavaliação.
export function indicadores(db, agora = new Date()) {
  const inicio = new Date(
    agora.getFullYear(),
    agora.getMonth(),
    agora.getDate() - diasDaJanela + 1,
  );
  const revisao = { acertos: 0, total: 0, dias: diasDaJanela };
  for (const item of observarPerguntas(db.historico, inicio, agora).values()) {
    const diaInicial = diaLocal(item.exposicao);
    for (const [dia, registro] of item.dias) {
      if (dia === diaInicial) continue;
      revisao.total++;
      if (registro.rating >= 2) revisao.acertos++;
    }
  }
  const aplicacao = { acertos: 0, total: 0 };
  for (const caso of db.casos) {
    if (caso.data > agora) continue;
    aplicacao.total++;
    if (caso.acerto) aplicacao.acertos++;
  }
  return { revisao, aplicacao };
}
