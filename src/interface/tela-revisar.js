import { Rating } from "ts-fsrs";
import { notas, previsoes, retencao } from "../dominio/revisao.js";
import { estadoDoArtigo } from "../dominio/revisao-artigos.js";
import { artigoDaChave, ehArtigo } from "../dominio/sessao.js";
import { btn, data, html, intervalo } from "./elementos.js";
import { artigoIntegral } from "./fundamentos.js";
import {
  avaliacoes,
  editor,
  enunciadoDoItem,
  rotuloDoTipo,
  solucao,
} from "./itens.js";

// Revisar (D11, seção 6.2): fila do dia à esquerda, item ao centro e o
// motivo do retorno à direita, tirado do histórico real de cada cartão.

const dia = (d) =>
  d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const hora = (d) =>
  d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function inicioDoDia(now) {
  const inicio = new Date(now);
  inicio.setHours(0, 0, 0, 0);
  return inicio;
}

// Um item da fila: pergunta (dos três tipos) ou artigo avaliado na leitura.
export function descreverItem(id, db, catalogo) {
  const dispositivos = catalogo.dispositivos;
  if (ehArtigo(id)) {
    const d = artigoDaChave(id, dispositivos.values());
    return { id, d, rotulo: "Artigo", card: d && estadoDoArtigo(db, d)?.card };
  }
  const p = catalogo.perguntas.find((q) => q.id === id);
  const d = p && dispositivos.get(p.trecho?.fonte ?? p.fontes[0]);
  return {
    id,
    p,
    d,
    rotulo: p ? rotuloDoTipo(p) : "Pergunta",
    card: db.cards[id],
  };
}

function referencia({ d }) {
  return d
    ? `<span class="diploma diploma-${html(d.sigla.toLowerCase())}">${html(d.sigla)}</span> Art. ${html(d.artigo)}`
    : "Item indisponível";
}

// Contagem do que resta: atrasado (venceu antes de hoje), de hoje e artigos.
function contagem(itens, now) {
  const inicio = inicioDoDia(now);
  const restantes = itens.filter((item) => item.card && item.card.dueAt <= now);
  const artigos = restantes.filter((item) => item.d && ehArtigo(item.id));
  const perguntas = restantes.filter((item) => !ehArtigo(item.id));
  const atrasados = perguntas.filter((item) => item.card.dueAt < inicio).length;
  const valores = [
    ["atrasadas", atrasados],
    ["de hoje", perguntas.length - atrasados],
    ["artigos", artigos.length],
  ];
  return `<dl class="revisar-contagem">${valores
    .map(([nome, total]) => `<div><dt>${nome}</dt><dd>${total}</dd></div>`)
    .join("")}</dl>`;
}

function fila(itens, atual, now, congelada) {
  const linhas = itens
    .map((item, i) => {
      const estado =
        atual < 0
          ? "Na fila"
          : i < atual
            ? "Feito"
            : i === atual
              ? "Agora"
              : "Na fila";
      return `<li data-fila-item="${html(item.id)}"${i === atual ? ' aria-current="step"' : ""} class="fila-${estado === "Feito" ? "feito" : estado === "Agora" ? "agora" : "espera"}">
        <span class="fila-ref">${referencia(item)}<small>${html(item.rotulo)}</small></span>
        <span class="fila-estado">${estado}</span></li>`;
    })
    .join("");
  return `<aside class="revisar-fila" aria-labelledby="titulo-fila"><h2 id="titulo-fila">Fila de hoje</h2>
    ${contagem(atual < 0 ? itens : itens.slice(atual), now)}
    <ol>${linhas}</ol>
    <p class="revisar-nota">${congelada ? "A fila foi fixada no início da rodada. O que vencer agora entra na próxima." : "Perguntas e artigos vencidos, pela ordem de vencimento."}</p></aside>`;
}

// Eventos do cartão, do mais antigo ao mais recente, e a situação de hoje.
function motivos(db, item, now) {
  const eventos = [];
  if (ehArtigo(item.id)) {
    const registro = item.d && estadoDoArtigo(db, item.d);
    for (const { registro: r } of registro?.historico ?? [])
      eventos.push([
        r.reviewTime,
        r.rating === Rating.Good ? "Entendi" : "Preciso revisar",
        "Leitura do artigo",
      ]);
  } else
    for (const e of db.historico)
      if (e.id === item.id)
        eventos.push([
          e.data ?? e.registro.reviewTime,
          notas.get(e.registro.rating),
          e.revisao ? "Revisão" : "Primeira tentativa no estudo",
        ]);
  const linhas = eventos
    .slice(-4)
    .map(
      ([quando, nota, contexto]) =>
        `<li><strong><time datetime="${quando.toISOString()}">${dia(quando)}</time> · ${html(nota)}</strong><span>${contexto}</span></li>`,
    );
  if (item.card) {
    const vencimento = item.card.dueAt;
    const atrasado = vencimento < inicioDoDia(now);
    const chance = retencao(item.card, now);
    linhas.push(
      `<li class="${atrasado ? "motivo-alerta" : ""}"><strong>${atrasado ? "Atrasado desde " + dia(vencimento) : "Venceu hoje às " + hora(vencimento)}</strong><span>${chance === undefined ? "Sem estimativa de memória." : "Chance estimada de lembrar: " + Math.round(chance * 100) + "%"}</span></li>`,
    );
  }
  const erros = eventos.filter(([, nota]) =>
    [notas.get(Rating.Again), "Preciso revisar"].includes(nota),
  ).length;
  return `<aside class="revisar-motivo" aria-labelledby="titulo-motivo"><h2 id="titulo-motivo">Por que voltou hoje</h2>
    ${erros ? `<p class="revisar-nota">${erros === 1 ? "Uma falha registrada" : erros + " falhas registradas"} neste item.</p>` : ""}
    <ol class="motivos">${linhas.join("")}</ol></aside>`;
}

function artigoAtual(s, item, now) {
  const { d, card } = item;
  if (!d || !card || card.dueAt > now)
    return `<p>${d ? "Este artigo já foi avaliado em outra tela." : "O artigo salvo está fora do acervo disponível. Seu histórico foi preservado."}</p>
      <div class="revisar-acoes">${btn("pular-indisponivel", "Continuar", true, item.id)}</div>`;
  const enunciado = `<article class="estudo-pergunta"><p class="item-tipo">Lembre o artigo</p><p>${html(d.ref)}</p></article>`;
  if (!s.aberta)
    return `${enunciado}<p>Tente lembrar o que o artigo diz antes de reler.</p>
      <div class="revisar-acoes">${btn("abrir", "Revelar artigo", true, item.id)}</div>`;
  const vencimentos = previsoes(card, now);
  const escolha = (acao, rotulo, nota) =>
    `<div><button data-a="${acao}" data-item="${html(item.id)}" aria-describedby="intervalo-${acao}">${rotulo}</button><small class="intervalo" id="intervalo-${acao}">Volta em ${intervalo(now, vencimentos.get(nota))}.</small></div>`;
  return `${enunciado}<section class="letra-do-item" data-letra="${html(d.id)}"><h3 data-resposta tabindex="-1">${html(d.ref)}</h3>
      <div class="norma-integral">${artigoIntegral(d.contexto || d.texto)}</div>
      <button type="button" data-a="artigo/${html(d.id)}">Abrir na Lei</button></section>
    <section class="estudo-avaliacao"><h3>Como foi a releitura?</h3><div class="avaliacoes avaliacoes-artigo">${escolha("entendi", "Entendi", Rating.Good)}${escolha("preciso-revisar", "Preciso revisar", Rating.Again)}</div></section>`;
}

function perguntaAtualHtml(s, item, catalogo, now) {
  const { p, id } = item;
  if (!p)
    return `<p>O item salvo está fora do acervo disponível. Seu histórico foi preservado.</p>
      <div class="revisar-acoes">${btn("pular-indisponivel", "Continuar com o item disponível", true, id)}</div>`;
  const enunciado = `<article class="estudo-pergunta">${enunciadoDoItem(p)}</article>`;
  if (!s.aberta)
    return `${enunciado}<p>Responda de memória antes de conferir.</p>${editor(s, id)}
      <div class="revisar-acoes">${btn("abrir", "Revelar resposta", true, id)}</div>`;
  const destino =
    s.i + 1 < s.ids.length ? "o próximo item" : "o resumo da revisão";
  return `${enunciado}${editor(s, id)}${solucao(p, catalogo.dispositivos, "Resposta essencial", true)}
    <section class="estudo-avaliacao"><h3>Como foi sua resposta?</h3><p>Escolha a avaliação para agendar a revisão e seguir para ${destino}.</p>${avaliacoes(id, item.card, now)}</section>`;
}

function unidadeDoItem(item, catalogo) {
  if (!item.p) return;
  return catalogo.unidades.find((u) =>
    u.perguntas.some((q) => q.id === item.p.id),
  );
}

export function cabecalhoRevisar(s, demonstracao) {
  const progresso = s
    ? `<p class="revisar-progresso"><strong>${Math.min(s.i ?? s.ids.length, s.ids.length)} de ${s.ids.length}</strong> feitos<progress max="${s.ids.length}" value="${Math.min(s.i ?? s.ids.length, s.ids.length)}" aria-label="Itens feitos nesta rodada"></progress></p>`
    : "";
  return `<div class="pagina-cabecalho"><h1>Revisar</h1>${demonstracao ? "<small>Demonstração</small>" : ""}${progresso}</div>`;
}

// Rodada em andamento.
export function revisarSessao(db, s, catalogo, now) {
  const itens = s.ids.map((id) => descreverItem(id, db, catalogo));
  const item = itens[s.i];
  const unidade = unidadeDoItem(item, catalogo);
  const meta = [
    referencia(item),
    unidade ? html(unidade.titulo) : "",
    html(item.rotulo),
  ]
    .filter(Boolean)
    .join(" · ");
  const centro = ehArtigo(item.id)
    ? artigoAtual(s, item, now)
    : perguntaAtualHtml(s, item, catalogo, now);
  const restantes = s.ids.length - s.i - 1;
  return `<div class="revisar">${fila(itens, s.i, now, true)}
    <section class="revisar-item" aria-labelledby="titulo-item">
      <p class="revisar-meta">${meta}</p>
      <h2 id="titulo-item" tabindex="-1" data-foco>Item ${s.i + 1} de ${s.ids.length}</h2>
      ${centro}
      <p class="revisar-nota">${restantes ? (restantes === 1 ? "Mais 1 item" : "Mais " + restantes + " itens") + " nesta rodada." : "Último item da rodada."}</p>
    </section>${motivos(db, item, now)}</div>`;
}

// Fora da rodada: o que está vencido, o próximo vencimento e o início.
export function revisarVisao(db, catalogo, filaDoDia, proximo, now) {
  if (!filaDoDia.length)
    return `<div class="revisar revisar-vazia"><section class="revisar-item" id="agenda-revisar" data-agenda aria-labelledby="titulo-vazio">
      <h2 id="titulo-vazio" tabindex="-1">Nada para revisar agora</h2>
      ${proximo ? `<p>Próxima revisão: <time datetime="${proximo.toISOString()}">${data(proximo)}</time>.</p>` : "<p>Perguntas e artigos entram aqui depois da primeira leitura.</p>"}
      <div class="revisar-acoes">${btn("Lei", "Abrir a Lei", false)}</div></section></div>`;
  const itens = filaDoDia.map((id) => descreverItem(id, db, catalogo));
  const artigos = itens.filter((item) => ehArtigo(item.id)).length;
  const perguntas = itens.length - artigos;
  const partes = [
    perguntas && (perguntas === 1 ? "1 pergunta" : perguntas + " perguntas"),
    artigos && (artigos === 1 ? "1 artigo" : artigos + " artigos"),
  ].filter(Boolean);
  return `<div class="revisar" id="agenda-revisar" data-agenda>${fila(itens, -1, now, false)}
    <section class="revisar-item" aria-labelledby="titulo-inicio">
      <h2 id="titulo-inicio" tabindex="-1">${partes.join(" e ")} para revisar agora</h2>
      <p>Cada item começa pela tentativa de lembrar. Depois de revelar, a letra da lei fica aberta.</p>
      <div class="revisar-acoes">${btn("revisar", "Iniciar revisões")}</div></section></div>`;
}

// Artigos relidos na rodada, para o resumo.
export function artigosDaRodada(db, s, catalogo) {
  const contagem = { entendi: 0, revisar: 0 };
  for (const id of s.ids.filter(ehArtigo)) {
    const d = artigoDaChave(id, catalogo.dispositivos.values());
    const registro = d && estadoDoArtigo(db, d);
    const ultimo = registro?.historico.at(-1)?.registro;
    if (ultimo && s.iniciadaEm && ultimo.reviewTime >= s.iniciadaEm)
      contagem[registro.escolha] += 1;
  }
  const total = contagem.entendi + contagem.revisar;
  return total
    ? `<p>Artigos relidos nesta rodada · ${total} (Entendi ${contagem.entendi}, Preciso revisar ${contagem.revisar})</p>`
    : "";
}
