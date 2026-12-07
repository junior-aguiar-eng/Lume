import { unidadesConcluidas } from "./conclusao.js";
import { artigosAgendados, estadoDoArtigo } from "./revisao-artigos.js";
import { casosAgendados, estadoDoCaso } from "./revisao-casos.js";
import {
  contrastesAgendados,
  estadoDoContrasteSalvo,
} from "./revisao-contrastes.js";

const diasDaJanela = 30;

function diaLocal(data) {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return [data.getFullYear(), mes, dia].join("-");
}

function cargaDeRevisoes(db, catalogo, agora) {
  let disponiveis = 0;
  const porDia = new Map();
  const contar = (vencimento) => {
    if (!vencimento) return;
    if (vencimento <= agora) {
      disponiveis++;
      return;
    }
    const dia = diaLocal(vencimento);
    const grupo = porDia.get(dia);
    if (!grupo) porDia.set(dia, { dia, quantidade: 1, vencimento });
    else {
      grupo.quantidade++;
      if (vencimento < grupo.vencimento) grupo.vencimento = vencimento;
    }
  };
  for (const { id } of catalogo.perguntas) contar(db.cards[id]?.dueAt);
  if (catalogo.dispositivos) {
    for (const d of artigosAgendados(db, catalogo))
      contar(estadoDoArtigo(db, d)?.card.dueAt);
  }
  if (catalogo.mapas) {
    for (const { caso } of casosAgendados(db, catalogo))
      contar(estadoDoCaso(db, caso)?.card.dueAt);
    for (const { contraste } of contrastesAgendados(db, catalogo))
      contar(estadoDoContrasteSalvo(db, contraste)?.card.dueAt);
  }
  const dias = [...porDia.values()].sort((a, b) => a.vencimento - b.vencimento);
  return { agora: disponiveis, dias, proximo: dias[0]?.vencimento };
}

function observarPerguntas(historico, inicio, agora) {
  const porPergunta = new Map();
  for (const evento of historico) {
    const id = evento.perguntaId ?? evento.id;
    const { reviewTime, lastReviewAt, scheduleStatus, rating } =
      evento.registro;
    if (!id || evento.legadoAmbiguo || reviewTime > agora) continue;
    let item = porPergunta.get(id);
    if (!item) {
      item = { exposicao: reviewTime, dias: new Map(), falhas: 0 };
      porPergunta.set(id, item);
    }
    // Um log parcial pode comprovar uma exposição anterior sem revelar a nota
    // inicial. Nessa situação ela segue fora da taxa de primeira recordação.
    if (reviewTime < item.exposicao) item.exposicao = reviewTime;
    if (lastReviewAt && lastReviewAt < item.exposicao)
      item.exposicao = lastReviewAt;
    if (
      scheduleStatus === "new" &&
      !lastReviewAt &&
      (!item.primeira || reviewTime < item.primeira.reviewTime)
    ) {
      item.primeira = evento.registro;
    }
    if (reviewTime < inicio) continue;
    if (rating === 1) {
      item.falhas++;
      if (!item.ultimaFalha || reviewTime > item.ultimaFalha) {
        item.ultimaFalha = reviewTime;
        item.unidadeId = evento.unidadeId;
      }
    }
    // A base anterior à F05 também gerava logs de FSRS numa releitura.
    if (evento.revisao !== true) continue;
    const dia = diaLocal(reviewTime);
    const anterior = item.dias.get(dia);
    if (!anterior || reviewTime < anterior.reviewTime)
      item.dias.set(dia, evento.registro);
  }
  return porPergunta;
}

export function indicadores(db, catalogo, agora = new Date()) {
  const { unidades } = catalogo;
  const inicio = new Date(
    agora.getFullYear(),
    agora.getMonth(),
    agora.getDate() - diasDaJanela + 1,
  );
  const observacoes = observarPerguntas(db.historico, inicio, agora);
  const primeira = { acertos: 0, total: 0 };
  const revisao = { acertos: 0, total: 0, dias: diasDaJanela };
  for (const item of observacoes.values()) {
    if (item.primeira && +item.primeira.reviewTime === +item.exposicao) {
      primeira.total++;
      if (item.primeira.rating >= 2) primeira.acertos++;
    }
    const diaInicial = diaLocal(item.exposicao);
    for (const [dia, registro] of item.dias) {
      if (dia === diaInicial) continue;
      revisao.total++;
      if (registro.rating >= 2) revisao.acertos++;
    }
  }
  const porId = new Map();
  for (const unidade of unidades) {
    for (const pergunta of unidade.perguntas) {
      const item = observacoes.get(pergunta.id);
      if (!item?.falhas) continue;
      if (porId.has(pergunta.id) && unidade.id !== item.unidadeId) continue;
      porId.set(pergunta.id, {
        perguntaId: pergunta.id,
        texto: pergunta.texto,
        unidadeId: unidade.id,
        fontes: pergunta.fontes,
        falhas: item.falhas,
      });
    }
  }
  const dificuldades = [...porId.values()];
  dificuldades.sort(
    (a, b) =>
      b.falhas - a.falhas ||
      observacoes.get(b.perguntaId).ultimaFalha -
        observacoes.get(a.perguntaId).ultimaFalha ||
      a.perguntaId.localeCompare(b.perguntaId),
  );
  const aplicacao = { acertos: 0, total: 0 };
  for (const caso of db.casos) {
    if (caso.data > agora) continue;
    aplicacao.total++;
    if (caso.acerto) aplicacao.acertos++;
  }
  return {
    cobertura: {
      concluidas: unidadesConcluidas(db, unidades).size,
      total: unidades.length,
    },
    primeira,
    revisao,
    aplicacao,
    dificuldades,
    carga: cargaDeRevisoes(db, catalogo, agora),
  };
}
