import { Rating } from "ts-fsrs";
import {
  ehPontoCritico,
  notas,
  previsoes,
  retencao,
} from "../dominio/revisao.js";
import { estadoDoArtigo } from "../dominio/revisao-artigos.js";
import {
  artigoDaChave,
  ehArtigo,
  ehCaso,
  ehContraste,
} from "../dominio/sessao.js";
import { casoDaChave, estadoDoCaso } from "../dominio/revisao-casos.js";
import {
  contrasteDaChave,
  estadoDoContrasteSalvo,
} from "../dominio/revisao-contrastes.js";
import { btn, classeDaSigla, data, html, intervalo } from "./elementos.js";
import { cabecalhoDaPagina } from "./esqueleto.js";
import { artigoIntegral } from "./fundamentos.js";
import {
  avaliacoes,
  editor,
  enunciadoDoItem,
  rotuloDoTipo,
  solucao,
} from "./itens.js";

// Revisar (D11, seção 6.2, E04): fila do dia à esquerda, item ao centro e o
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

// Um item da fila: pergunta, artigo, caso integrado ou contraste do mapa.
export function descreverItem(id, db, catalogo) {
  const dispositivos = catalogo.dispositivos;
  if (ehCaso(id)) {
    const item = casoDaChave(id, catalogo);
    return {
      id,
      caso: item?.caso,
      mapa: item?.mapa,
      rotulo: "Caso integrado",
      card: item && estadoDoCaso(db, item.caso)?.card,
    };
  }
  if (ehContraste(id)) {
    const item = contrasteDaChave(id, catalogo);
    return {
      id,
      contraste: item?.contraste,
      mapa: item?.mapa,
      rotulo: "Contraste",
      card: item && estadoDoContrasteSalvo(db, item.contraste)?.card,
    };
  }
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

function referencia({ d, caso, contraste }) {
  if (caso)
    return `<span class="diploma diploma-cc">CC</span><span class="diploma diploma-cpc">CPC</span> Caso integrado`;
  if (contraste) return `Contraste · ${html(contraste.titulo)}`;
  return d
    ? `<span class="diploma diploma-${classeDaSigla(d.sigla)}">${html(d.sigla)}</span> Art. ${html(d.artigo)}`
    : "Item indisponível";
}

// Pergunta nova do capítulo lido (R04): está na fila sem cartão; a primeira
// nota, aqui, cria o cartão.
const novaDoCapitulo = (item) =>
  !item.card && !ehCaso(item.id) && !ehContraste(item.id) && !ehArtigo(item.id);

// O tipo de cada item na fila, como no protótipo: o artigo é a prioridade; a
// pergunta mantém o seu formato (pergunta, lacuna, certo ou errado).
function tipoNaFila(item) {
  if (ehArtigo(item.id)) return "Prioridade";
  if (ehCaso(item.id)) return "Caso";
  if (ehContraste(item.id)) return "Contraste";
  return html(item.rotulo);
}

function linhaDaFila(item, i, atual, atualId) {
  const estado =
    atual < 0 || i > atual ? "Na fila" : i < atual ? "Feito" : "Agora";
  const miolo = `<span class="fila-ref"><small class="fila-tipo">${tipoNaFila(item)}</small>${referencia(item)}</span>
        <span class="fila-estado">${estado}</span>`;
  const clicavel =
    atual < 0
      ? `<button type="button" class="fila-botao" data-a="iniciar-revisao/${html(item.id)}">${miolo}</button>`
      : i > atual
        ? `<button type="button" class="fila-botao" data-a="ir-revisao/${html(item.id)}" data-item="${html(atualId)}">${miolo}</button>`
        : miolo;
  return `<li data-fila-item="${html(item.id)}"${i === atual ? ' aria-current="step"' : ""} class="fila-${estado === "Feito" ? "feito" : estado === "Agora" ? "agora" : "espera"}">${clicavel}</li>`;
}

// A fila em duas partes (R08): "Artigos para reler" primeiro e, depois, "o que
// testa a leitura" (perguntas, contrastes e casos). Sem abas: a ordem já separa.
function fila(itens, atual, congelada) {
  const atualId = atual >= 0 ? itens[atual]?.id : undefined;
  const numerados = itens.map((item, i) => [item, i]);
  const parte = (id, titulo, lista) =>
    lista.length
      ? `<section class="revisar-parte" aria-labelledby="${id}"><h3 id="${id}">${titulo}</h3><ol>${lista
          .map(([item, i]) => linhaDaFila(item, i, atual, atualId))
          .join("")}</ol></section>`
      : "";
  return `<aside class="revisar-fila" data-regiao="contexto" aria-labelledby="titulo-fila"><h2 id="titulo-fila">Fila de hoje</h2>
    ${parte(
      "fila-artigos",
      "Artigos para reler",
      numerados.filter(([item]) => ehArtigo(item.id)),
    )}${parte(
      "fila-itens",
      "Depois, o que testa a leitura",
      numerados.filter(([item]) => !ehArtigo(item.id)),
    )}
    <p class="revisar-nota">${congelada ? "A fila foi fixada no início da rodada. Clique em qualquer item pendente para puxá-lo ao centro." : "A lei vem primeiro na fila."}</p></aside>`;
}

// Eventos do cartão, do mais antigo ao mais recente, e a situação de hoje.
function motivos(db, item, now) {
  const eventos = [];
  if (ehCaso(item.id)) {
    const registro = item.caso && estadoDoCaso(db, item.caso);
    for (const { registro: r } of registro?.historico ?? [])
      eventos.push([
        r.reviewTime,
        r.rating === Rating.Good ? "Acertei tudo" : "Errei algum",
        "Caso integrado",
      ]);
  } else if (ehContraste(item.id)) {
    const registro =
      item.contraste && estadoDoContrasteSalvo(db, item.contraste);
    for (const { registro: r } of registro?.historico ?? [])
      eventos.push([
        r.reviewTime,
        r.rating === Rating.Good ? "Acertei a distinção" : "Preciso revisar",
        "Contraste do mapa",
      ]);
  } else if (ehArtigo(item.id)) {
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
  if (novaDoCapitulo(item) && item.p)
    linhas.push(
      "<li><strong>Primeira vez em Revisar</strong><span>Você leu os artigos que esta pergunta testa.</span></li>",
    );
  if (item.card) {
    const vencimento = item.card.dueAt;
    const futuro = vencimento > now;
    const atrasado = vencimento < inicioDoDia(now);
    const chance = retencao(item.card, now);
    const rotuloVencimento = futuro
      ? "Próxima revisão em " + dia(vencimento)
      : atrasado
        ? "Atrasado desde " + dia(vencimento)
        : "Venceu hoje às " + hora(vencimento);
    linhas.push(
      `<li class="${atrasado ? "motivo-alerta" : ""}"><strong>${rotuloVencimento}</strong><span>${chance === undefined ? "Sem estimativa de memória." : "Chance estimada de lembrar: " + Math.round(chance * 100) + "%"}</span></li>`,
    );
  }
  const erros = eventos.filter(([, nota]) =>
    [notas.get(Rating.Again), "Preciso revisar", "Errei algum"].includes(nota),
  ).length;
  const etapaMapa =
    item.contraste?.etapas?.[0] ?? item.caso?.etapas?.[0] ?? undefined;
  const atalhoCritico = item.d
    ? `<button type="button" data-a="artigo/${html(item.d.id)}" data-lente="texto">Reler ${html(item.d.ref)}</button>`
    : etapaMapa
      ? `<button type="button" data-a="etapa-mapa/${html(etapaMapa)}" data-lente="instituto">Rever no mapa</button>`
      : "";
  const avisoCritico = ehPontoCritico(item.card)
    ? `<div class="motivo-ponto-critico" data-ponto-critico role="note"><strong>Ponto crítico (${item.card.lapses} lapsos).</strong> Releia o artigo ou o contraste correspondente antes de repetir a nota.${atalhoCritico ? `<div>${atalhoCritico}</div>` : ""}</div>`
    : "";
  return `<aside class="revisar-motivo" data-regiao="contexto" aria-labelledby="titulo-motivo"><h2 id="titulo-motivo">Por que voltou hoje</h2>
    ${avisoCritico}${erros ? `<p class="revisar-nota">${erros === 1 ? "Uma falha registrada" : erros + " falhas registradas"} neste item.</p>` : ""}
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

// Caso integrado: tentar resolver os quesitos, revelar a solução com o
// fundamento de cada diploma e escolher entre acerto e erro.
function casoAtual(s, item, catalogo, now) {
  const { caso, card } = item;
  if (!caso || !card || card.dueAt > now)
    return `<p>${caso ? "Este caso já foi avaliado em outra tela." : "O caso salvo está fora do acervo disponível. Seu histórico foi preservado."}</p>
      <div class="revisar-acoes">${btn("pular-indisponivel", "Continuar", true, item.id)}</div>`;
  const enunciado = `<article class="estudo-pergunta"><p class="item-tipo">Caso integrado · CC + CPC</p><p>${html(caso.fatos)}</p>
    <ol>${caso.quesitos.map((q) => `<li>${html(q.texto)}</li>`).join("")}</ol></article>`;
  if (!s.aberta)
    return `${enunciado}<p>Resolva de memória, com os dois diplomas, antes de conferir.</p>
      <div class="revisar-acoes">${btn("abrir", "Revelar solução", true, item.id)}</div>`;
  const solucoes = caso.quesitos
    .map((q, i) => {
      const fontes = q.fontes
        .map((id) => catalogo.dispositivos.get(id))
        .filter(Boolean)
        .map(
          (d) =>
            `<span class="diploma diploma-${classeDaSigla(d.sigla)}">${html(d.sigla)}</span> <button type="button" data-a="artigo/${html((catalogo.artigo(d.sigla, d.artigo) ?? d).id)}">${html(d.ref)}</button>`,
        )
        .join(" · ");
      return `<div class="mapa-resposta"><strong>${i + 1}. ${html(q.resposta)}</strong><div>${fontes}</div></div>`;
    })
    .join("");
  const vencimentos = previsoes(card, now);
  const escolha = (acao, rotulo, nota) =>
    `<div><button data-a="${acao}" data-item="${html(item.id)}" aria-describedby="intervalo-${acao}">${rotulo}</button><small class="intervalo" id="intervalo-${acao}">Volta em ${intervalo(now, vencimentos.get(nota))}.</small></div>`;
  return `${enunciado}<section class="letra-do-item" data-resposta tabindex="-1"><h3>Solução</h3>${solucoes}</section>
    <section class="estudo-avaliacao"><h3>Como foi o caso?</h3><div class="avaliacoes avaliacoes-artigo">${escolha("caso-acerto", "Acertei tudo", Rating.Good)}${escolha("caso-erro", "Errei algum", Rating.Again)}</div></section>`;
}

// Contraste do mapa do instituto: lembrar o efeito jurídico de cada hipótese
// antes de revelar o quadro comparativo com a letra da lei.
function contrasteAtual(s, item, catalogo, now) {
  const { contraste, card } = item;
  if (!contraste || !card || card.dueAt > now)
    return `<p>${contraste ? "Este contraste já foi avaliado em outra tela." : "O contraste salvo está fora do acervo disponível. Seu histórico foi preservado."}</p>
      <div class="revisar-acoes">${btn("pular-indisponivel", "Continuar", true, item.id)}</div>`;
  const enunciado = `<article class="estudo-pergunta"><p class="item-tipo">Contraste · ${html(contraste.titulo)}</p><p>${html(contraste.cenario)}</p>
    <p><strong>${html(contraste.pergunta)}</strong></p>
    <ol>${contraste.hipoteses.map((h) => `<li><strong>${html(h.rotulo)}:</strong> ${html(h.fatoVariavel)}</li>`).join("")}</ol></article>`;
  if (!s.aberta)
    return `${enunciado}<p>Lembre o efeito jurídico em cada hipótese antes de conferir a comparação.</p>
      <div class="revisar-acoes">${btn("abrir", "Revelar comparação", true, item.id)}</div>`;
  const comparacao = contraste.hipoteses
    .map((h) => {
      const fontes = h.fontes
        .map((id) => catalogo.dispositivos.get(id))
        .filter(Boolean)
        .map(
          (d) =>
            `<span class="diploma diploma-${classeDaSigla(d.sigla)}">${html(d.sigla)}</span> <button type="button" data-a="artigo/${html((catalogo.artigo(d.sigla, d.artigo) ?? d).id)}">${html(d.ref)}</button>`,
        )
        .join(" · ");
      return `<div class="mapa-resposta"><strong>${html(h.rotulo)} · ${html(h.resultado)}</strong><p>${html(h.comparacao ?? h.explicacao)}</p>${fontes ? `<div>${fontes}</div>` : ""}</div>`;
    })
    .join("");
  const vencimentos = previsoes(card, now);
  const escolha = (acao, rotulo, nota) =>
    `<div><button data-a="${acao}" data-item="${html(item.id)}" aria-describedby="intervalo-${acao}">${rotulo}</button><small class="intervalo" id="intervalo-${acao}">Volta em ${intervalo(now, vencimentos.get(nota))}.</small></div>`;
  return `${enunciado}<section class="letra-do-item" data-resposta tabindex="-1"><h3>Comparação das hipóteses</h3>${comparacao}</section>
    <section class="estudo-avaliacao"><h3>Como foi a distinção?</h3><div class="avaliacoes avaliacoes-artigo">${escolha("contraste-acerto", "Acertei a distinção", Rating.Good)}${escolha("contraste-erro", "Preciso revisar", Rating.Again)}</div></section>`;
}

function perguntaAtualHtml(s, item, catalogo, now) {
  const { p, id, card } = item;
  if (!p)
    return `<p>O item salvo está fora do acervo disponível. Seu histórico foi preservado.</p>
      <div class="revisar-acoes">${btn("pular-indisponivel", "Continuar com o item disponível", true, id)}</div>`;
  if (card && card.dueAt > now)
    return `<p>Esta pergunta já foi avaliada ou ainda não venceu.</p>
      <div class="revisar-acoes">${btn("pular-indisponivel", "Continuar", true, id)}</div>`;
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

export function cabecalhoRevisar(s, demonstracao, total = 0) {
  const feitos = s ? Math.min(s.i ?? s.ids.length, s.ids.length) : 0;
  const resumo = s
    ? {
        objeto: "Rodada em andamento",
        estado: `${feitos} de ${s.ids.length} feitos`,
      }
    : {
        objeto: "Fila do dia",
        estado: total
          ? total === 1
            ? "1 pendente"
            : total + " pendentes"
          : "Nada pendente agora",
      };
  const progresso = s
    ? `<p class="revisar-progresso"><strong>${feitos} de ${s.ids.length}</strong> feitos<progress max="${s.ids.length}" value="${feitos}" aria-label="Itens feitos nesta rodada"></progress></p>`
    : "";
  return cabecalhoDaPagina("Revisar", {
    ...resumo,
    compacto: true,
    demonstracao,
    extra: progresso,
  });
}

// Faixa temporária "Desfazer" (5s após avaliar em Revisar, E07 / V09).
export function faixaDesfazerHtml(desfazer, sessaoId) {
  if (!desfazer || (sessaoId && desfazer.sessaoId !== sessaoId)) return "";
  return `<div class="revisar-desfazer" data-desfazer-revisao role="status"><span>Avaliação registrada.</span><button type="button" data-a="desfazer-revisao">Desfazer</button></div>`;
}

// Rodada em andamento.
export function revisarSessao(db, s, catalogo, now, desfazer) {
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
  const centro = ehCaso(item.id)
    ? casoAtual(s, item, catalogo, now)
    : ehContraste(item.id)
      ? contrasteAtual(s, item, catalogo, now)
      : ehArtigo(item.id)
        ? artigoAtual(s, item, now)
        : perguntaAtualHtml(s, item, catalogo, now);
  const restantes = s.ids.length - s.i - 1;
  return `<div class="revisar">${fila(itens, s.i, true)}
    <section class="revisar-item" data-regiao="trabalho" aria-labelledby="titulo-item">
      ${faixaDesfazerHtml(desfazer, s.id)}
      <p class="revisar-meta">${meta}</p>
      <h2 id="titulo-item" tabindex="-1" data-foco>Item ${s.i + 1} de ${s.ids.length}</h2>
      ${centro}
      <p class="revisar-nota">${restantes ? (restantes === 1 ? "Mais 1 item" : "Mais " + restantes + " itens") + " nesta rodada." : "Último item da rodada."}</p>
    </section>${motivos(db, item, now)}</div>`;
}

// Fora da rodada: o que está pendente, o próximo vencimento e o início.
export function revisarVisao(db, catalogo, filaDoDia, proximo) {
  if (!filaDoDia.length)
    return `<div class="revisar revisar-vazia"><section class="revisar-item" data-regiao="trabalho" id="agenda-revisar" data-agenda aria-labelledby="titulo-vazio">
      <h2 id="titulo-vazio" tabindex="-1">Nada para revisar agora</h2>
      ${proximo ? `<p>Próxima revisão: <time datetime="${proximo.toISOString()}">${data(proximo)}</time>.</p>` : "<p>Perguntas e artigos entram aqui depois da primeira leitura.</p>"}
      <div class="revisar-acoes">${btn("Lei", "Abrir a Lei")}</div></section>
      <aside class="revisar-fila" data-regiao="contexto" aria-labelledby="titulo-fila"><h2 id="titulo-fila">Fila de hoje</h2>
      <p class="revisar-nota">Nenhum artigo ou pergunta pendente.</p></aside></div>`;
  const itens = filaDoDia.map((id) => descreverItem(id, db, catalogo));
  const artigos = itens.filter((item) => ehArtigo(item.id)).length;
  const casos = itens.filter((item) => ehCaso(item.id)).length;
  const contrastes = itens.filter((item) => ehContraste(item.id)).length;
  const perguntas = itens.length - artigos - casos - contrastes;
  const partes = [
    perguntas && (perguntas === 1 ? "1 pergunta" : perguntas + " perguntas"),
    artigos && (artigos === 1 ? "1 artigo" : artigos + " artigos"),
    casos && (casos === 1 ? "1 caso integrado" : casos + " casos integrados"),
    contrastes &&
      (contrastes === 1 ? "1 contraste" : contrastes + " contrastes"),
  ].filter(Boolean);
  return `<div class="revisar" id="agenda-revisar" data-agenda>${fila(itens, -1, false)}
    <section class="revisar-item" data-regiao="trabalho" aria-labelledby="titulo-inicio">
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

// Contrastes revisados na rodada, para o resumo.
export function contrastesDaRodada(db, s, catalogo) {
  const contagem = { acertei: 0, errei: 0 };
  for (const id of s.ids.filter(ehContraste)) {
    const item = contrasteDaChave(id, catalogo);
    const registro = item && estadoDoContrasteSalvo(db, item.contraste);
    const ultimo = registro?.historico.at(-1)?.registro;
    if (ultimo && s.iniciadaEm && ultimo.reviewTime >= s.iniciadaEm)
      contagem[registro.escolha] += 1;
  }
  const total = contagem.acertei + contagem.errei;
  return total
    ? `<p>Contrastes revisados nesta rodada · ${total} (Acertei ${contagem.acertei}, Preciso revisar ${contagem.errei})</p>`
    : "";
}
