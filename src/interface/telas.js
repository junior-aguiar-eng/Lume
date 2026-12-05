import { notas, proximoVencimento } from "../dominio/revisao.js";
import {
  fila,
  posicaoSalva,
  perguntaAtual,
  progressoLeitura,
  casosPendentes,
  percursoLinearLegado,
} from "../dominio/sessao.js";

import { html, btn, data, fonte } from "./elementos.js";
import { entrada } from "./entrada.js";
import { classeDaLinha, textoGrifavel } from "./grifos.js";
export { resultadosAcervo } from "./entrada.js";

const rotulosEtapas = {
  leitura: "Leitura",
  recuperação: "Recuperação",
  aplicação: "Aplicação",
  conclusão: "Conclusão",
};

function etapas(s) {
  const percurso = s.revisao
    ? [
        ["recuperação", "Revisão"],
        ["conclusão", "Conclusão"],
      ]
    : Object.entries(rotulosEtapas);
  const atual = percurso.findIndex(([etapa]) => etapa === s.etapa);
  return `<ol class="etapas-estudo" aria-label="Etapas da sessão">${percurso
    .map(
      ([, nome], i) =>
        `<li${atual === i ? ' aria-current="step"' : ""} class="${i < atual ? "percorrida" : ""}">
      <span aria-hidden="true">${i < atual ? "✓" : i + 1}</span>${nome}</li>`,
    )
    .join("")}</ol>`;
}

function rodape(comandos, instrucao = "") {
  return `<footer class="estudo-rodape">${instrucao ? "<p>" + html(instrucao) + "</p>" : ""}<div>${comandos}</div></footer>`;
}

function indiceEstudo(nome, itens, progresso) {
  return `<aside class="estudo-indice"><details data-indice><summary>Índice de ${nome}</summary>
    <ol>${itens.join("")}</ol></details>${progresso}</aside>`;
}

function itemIndice(acao, nome, numero, estado, itemAtual, atual) {
  const conteudo = `<span class="indice-numero">${numero}</span><span>${html(nome)}<small>${html(estado)}</small></span>`;
  return `<li${atual ? ' aria-current="step"' : ""}>${
    acao
      ? `<button data-a="${html(acao)}" data-item="${html(itemAtual)}">${conteudo}</button>`
      : `<span>${conteudo}</span>`
  }</li>`;
}

function artigoIntegral(texto) {
  return texto
    .split(/(\r?\n)/)
    .map((linha) =>
      !linha || linha.endsWith("\n")
        ? linha
        : `<span class="${classeDaLinha(linha)}">${html(linha)}</span>`,
    )
    .join("");
}

function dispositivo(d, papel, conferencia, grifos) {
  const tipos = {
    literal: "Texto legal",
    recorte: "Recorte do texto legal",
    sintese: "Síntese editorial",
  };
  const dialogoId = "contexto-" + html(d.id);
  const caput = d.tipo === "recorte" ? d.contexto.trim().split(/\r?\n/)[0] : "";
  const incluirCaput = caput && !d.texto.trimStart().startsWith(caput);
  const contexto = d.contexto
    ? `<button type="button" data-contexto-abrir data-dispositivo="${html(d.id)}" aria-haspopup="dialog" aria-controls="${dialogoId}">Ver artigo completo</button>
    <dialog class="contexto-integral" id="${dialogoId}" data-contexto data-dispositivo="${html(d.id)}" aria-labelledby="${dialogoId}-titulo">
    <div class="contexto-conteudo"><h2 tabindex="-1" id="${dialogoId}-titulo">${html(d.sigla)}, art. ${html(d.artigo)}</h2>
    <p class="meta-estudo">Artigo completo · ${html(d.diploma)}</p>
    <div class="norma-integral">${artigoIntegral(d.contexto)}</div>
    <a href="${html(d.url)}" target="_blank" rel="noopener">Abrir fonte oficial</a></div>
    <footer><button type="button" data-contexto-fechar>Voltar à leitura</button></footer></dialog>`
    : "";
  return `<section class="dispositivo"><header>
    <h2>${fonte(d)}</h2><small>${tipos[d.tipo]}${conferencia ? " · Unidade conferida em " + html(conferencia.data.split("-").reverse().join("/")) : ""}</small></header>
    ${incluirCaput ? '<p class="caput-de-apoio">' + html(caput) + "</p>" : ""}
    ${textoGrifavel(d, grifos)}${contexto}
    <p class="papel-normativo">${html(papel)}</p></section>`;
}

function leitura(db, s, indice, unidade, dispositivos) {
  const secao = unidade.secoes[indice];
  const { concluidas, percentual } = progressoLeitura(s, unidade);
  const total = unidade.secoes.length;
  const itens = unidade.secoes.map((item, i) => {
    const atual = item.id === secao.id;
    const estado = concluidas.has(item.id) ? "Concluída" : "Pendente";
    return itemIndice(
      atual ? null : "ir-secao/" + item.id,
      item.titulo,
      i + 1,
      atual ? "Atual · " + estado : estado,
      secao.id,
      atual,
    );
  });
  const progresso = `<div class="andamento-leitura"><span>Seções concluídas</span><strong>${percentual}%</strong>
    <progress aria-label="Seções concluídas" value="${concluidas.size}" max="${total}">${percentual}%</progress>
    <small>${concluidas.size} de ${total}</small></div>`;
  const ultima = indice + 1 === total;
  const pendentesAnteriores =
    ultima &&
    unidade.secoes.slice(0, indice).some((item) => !concluidas.has(item.id));
  const destino = !ultima
    ? "Próxima seção"
    : pendentesAnteriores
      ? "Ir à seção pendente"
      : "Iniciar recuperação ativa";
  const comandos =
    (indice ? btn("secao-anterior", "Seção anterior", false, secao.id) : "") +
    btn(
      ultima && !pendentesAnteriores ? "perguntas" : "proxima-secao",
      destino,
      true,
      secao.id,
    );
  const referencias = secao.referencias
    .map(({ id, papel }) =>
      dispositivo(dispositivos.get(id), papel, unidade.conferencia, db.grifos),
    )
    .join("");
  return `<div class="estudo-grade">${indiceEstudo("seções", itens, progresso)}<div class="estudo-corpo">
    <header class="estudo-titulo"><p class="meta-estudo">${html(unidade.titulo)} · Seção ${indice + 1} de ${total}</p>
    <h1 tabindex="-1">${html(secao.titulo)}</h1><p>${html(secao.orientacao)}</p></header>
    ${referencias}<section class="correlacao"><h2>Relação entre os dispositivos</h2><p>${html(secao.conexao)}</p></section>
    ${rodape(comandos, pendentesAnteriores ? "Conclua esta seção e retome a leitura que ficou pendente." : "")}</div></div>`;
}

function solucao(item, dispositivos, titulo = "Resposta essencial") {
  return `<section class="solucao"><h2 data-resposta tabindex="-1">${html(titulo)}</h2><p>${html(item.resposta)}</p><h3>Elementos para conferir</h3><ul>${item.essenciais.map((criterio) => "<li>" + html(criterio) + "</li>").join("")}</ul>
    <details><summary>Ver fundamento</summary><ul>${item.fontes.map((id) => "<li>" + fonte(dispositivos.get(id)) + "</li>").join("")}</ul></details></section>`;
}

function editor(s, id) {
  const texto = s.rascunhos?.[id] ?? "";
  return `<details class="estudo-rascunho"${texto ? " open" : ""}><summary>Escrever resposta</summary>
    <label>Seu rascunho<textarea name="rascunho" data-item="${html(id)}" rows="4">
${html(texto)}</textarea></label>
    <small role="status" data-status-rascunho></small></details>`;
}

function pratica(db, s, posicao, unidade, dispositivos, confirmacao) {
  const caso = unidade.casos[posicao];
  const pendentes = casosPendentes(db, s, unidade);
  const respondidos = new Set(
    db.casos
      .filter((item) => item.sessaoId === s.id)
      .map((item) => item.casoId),
  );
  const linear = percursoLinearLegado(s);
  const total = unidade.casos.length;
  const itens = unidade.casos.map((item, i) => {
    const atual = item.id === caso.id;
    const respondido = respondidos.has(item.id);
    const estado = atual
      ? "Atual"
      : respondido
        ? "Respondido"
        : !linear
          ? "Pendente"
          : i < posicao
            ? "Etapa anterior"
            : "Na sequência";
    return itemIndice(
      !linear && !atual && !respondido ? "ir-caso/" + item.id : null,
      "Caso " + (i + 1),
      i + 1,
      estado,
      caso.id,
      atual,
    );
  });
  const indice = indiceEstudo(
    "casos",
    itens,
    `<p class="indice-resolvidos">Casos respondidos · ${unidade.casos.filter((item) => respondidos.has(item.id)).length} de ${total}</p>`,
  );
  const ultimo = pendentes.length === 1;
  const enunciado = `<header class="estudo-titulo"><p class="meta-estudo">Caso ${posicao + 1} de ${total}</p>
    <h1 tabindex="-1">Aplicação prática</h1></header>${confirmacao}
    <article class="estudo-fatos">${html(caso.fatos)}</article><section class="quesitos"><h2>Quesitos</h2><ol>${caso.quesitos.map((item) => "<li>" + html(item.texto) + "</li>").join("")}</ol></section>${editor(s, caso.id)}`;
  const destino = ultimo ? "concluir" : "próximo caso";
  const acoes = s.aberta
    ? caso.quesitos
        .map((item, i) =>
          solucao(item, dispositivos, "Resposta ao quesito " + (i + 1)),
        )
        .join("") +
      rodape(
        btn("acerto", "Acertei · " + destino, true, caso.id) +
          btn("erro", "Preciso rever · " + destino, false, caso.id),
        ultimo
          ? "Registre o resultado do último caso para abrir o resumo."
          : "Registre o resultado para seguir ao próximo caso.",
      )
    : rodape(
        btn("abrir", "Conferir solução", true, caso.id),
        ultimo
          ? "Último caso. Responda aos quesitos antes de conferir."
          : "Responda aos quesitos antes de conferir.",
      );
  return `<div class="estudo-grade">${indice}<div class="estudo-corpo">${enunciado}${acoes}</div></div>`;
}

function agendaDeRevisoes(vencidas, proxima) {
  if (!vencidas.length && !proxima)
    return "<p>Ainda não há revisões agendadas.</p>";
  const agora =
    vencidas.length === 1
      ? "1 pergunta para revisar agora."
      : vencidas.length + " perguntas para revisar agora.";
  const futuras = proxima
    ? `<p>Próxima revisão: <time datetime="${proxima.toISOString()}">${data(proxima)}</time>.</p>`
    : "";
  return (
    (vencidas.length ? "<p>" + agora + "</p>" : "<p>Revisões em dia.</p>") +
    futuras
  );
}

function resumoDaSessao(db, s, perguntas) {
  const tentativas = db.historico.filter((h) => h.sessaoId === s.id);
  const casos = db.casos.filter((c) => c.sessaoId === s.id);
  const resultados = [];
  for (const [nota, rotulo] of notas) {
    const total = tentativas.filter((h) => h.registro.rating === nota).length;
    if (total) resultados.push("<li>" + html(rotulo) + " · " + total + "</li>");
  }
  const questoes = resultados.length
    ? `<p>Perguntas avaliadas nesta sessão · ${tentativas.length}</p><ul>${resultados.join("")}</ul>`
    : "<p>Nenhuma avaliação de pergunta vinculada a esta sessão.</p>";
  const dificeis = tentativas.filter((h) => h.registro.rating <= 2);
  const dificuldades = dificeis.length
    ? "<h2>Perguntas para retomar</h2><ul>" +
      dificeis
        .map(
          (h) =>
            "<li>" +
            html(
              perguntas.find((p) => p.id === h.id)?.texto ??
                "Pergunta indisponível no acervo atual.",
            ) +
            "</li>",
        )
        .join("") +
      "</ul>"
    : "";
  const casosCertos = casos.filter((c) => c.acerto).length;
  const aplicacao = casos.length
    ? `<p>Casos resolvidos corretamente · ${casosCertos} de ${casos.length}</p>`
    : s.resultado
      ? "<p>" + html(s.resultado) + "</p>"
      : "";
  return questoes + aplicacao + dificuldades;
}

const criterios = {
  1: "Esqueci ou omiti algo que muda a solução.",
  2: "Lembrei todos os elementos essenciais com grande esforço.",
  3: "Lembrei a resposta essencial com esforço normal.",
  4: "Respondi de imediato e com segurança.",
};
function avaliacoes(id) {
  return `<div class="avaliacoes">${[...notas]
    .map(
      ([n, rotulo]) =>
        `<div><button data-a="${n}" data-item="${html(id)}" aria-describedby="criterio-${n}" aria-keyshortcuts="${n}">
      <kbd aria-hidden="true">${n}</kbd>${html(rotulo)}</button><small id="criterio-${n}">${criterios[n]}</small></div>`,
    )
    .join("")}</div>`;
}

export function tela(
  db,
  view,
  {
    catalogo,
    demonstracao,
    selecao,
    consulta,
    unidade,
    perguntas,
    ramo = "",
    instituto = "",
    primeiroAcesso = false,
    now = new Date(),
  },
) {
  const s = db.sessao;
  const aviso = demonstracao ? "<p><small>Demonstração</small></p>" : "";
  const vencidas = fila(db, perguntas, now);
  const proxima = proximoVencimento(db.cards, perguntas, now);
  if (view === "Hoje" || view === "Acervo" || view === "indisponível")
    return entrada(db, view, {
      catalogo,
      demonstracao,
      selecao,
      consulta,
      ramo,
      instituto,
      primeiroAcesso,
      vencidas,
      proxima,
    });
  const agenda = agendaDeRevisoes(vencidas, proxima);
  if (view === "Progresso") {
    const avaliadas = perguntas.filter((p) =>
      Object.hasOwn(db.cards, p.id),
    ).length;
    const inativas = Object.keys(db.cards).length - avaliadas;
    return (
      aviso +
      "<h1>Progresso</h1><p>Perguntas já avaliadas no acervo disponível · " +
      avaliadas +
      " de " +
      perguntas.length +
      "</p>" +
      (inativas
        ? "<p>Perguntas com histórico preservado fora do acervo disponível · " +
          inativas +
          "</p>"
        : "") +
      (perguntas.length ? agenda : "") +
      perguntas
        .map(
          (p) =>
            "<p>" +
            html(p.texto) +
            "<br><small>" +
            (Object.hasOwn(db.cards, p.id)
              ? data(db.cards[p.id].dueAt)
              : "Ainda sem avaliação") +
            "</small></p>",
        )
        .join("")
    );
  }
  const cabecalho =
    etapas(s) +
    (demonstracao
      ? '<p class="aviso-demonstracao"><small>Demonstração</small></p>'
      : "");
  if (s.etapa === "conclusão") {
    return (
      cabecalho +
      `<div class="estudo-central">
      <header class="estudo-titulo"><h1 tabindex="-1">${s.revisao ? "Revisão concluída" : "Rodada concluída"}</h1></header>
      <div class="estudo-resumo">${resumoDaSessao(db, s, perguntas)}</div>
      <section class="estudo-agenda"><h2>Agenda de revisões</h2>${agenda}
      ${vencidas.length ? "<p>Volte para Hoje para iniciar a próxima rodada.</p>" : "<p>Acompanhe suas próximas revisões em Hoje.</p>"}</section>
      ${rodape(btn("fim-acervo", "Escolher outro tema", false) + btn("fim", "Voltar para Hoje"))}</div>`
    );
  }

  const indiceSecao = unidade ? posicaoSalva(unidade.secoes, s.secaoId) : -1;
  const indiceCaso = unidade ? posicaoSalva(unidade.casos, s.casoId) : -1;
  const pergunta = unidade?.perguntas.find((p) => p.id === perguntaAtual(s));
  if (
    !unidade ||
    (s.etapa === "recuperação" && !pergunta) ||
    (s.etapa === "leitura" && indiceSecao < 0) ||
    (s.etapa === "aplicação" &&
      !casosPendentes(db, s, unidade).some((item) => item.id === s.casoId))
  )
    return (
      cabecalho +
      '<div class="estudo-central"><h1 tabindex="-1">Conteúdo indisponível</h1>' +
      "<p>O item salvo está fora do acervo disponível. Seu histórico foi preservado.</p>" +
      (s.revisao || unidade
        ? btn(
            "pular-indisponivel",
            "Continuar com o item disponível",
            true,
            (s.etapa === "leitura"
              ? s.secaoId
              : s.etapa === "aplicação"
                ? s.casoId
                : perguntaAtual(s)) ?? s.id,
          )
        : btn("Acervo", "Voltar ao acervo")) +
      "</div>"
    );
  if (s.etapa === "leitura")
    return (
      cabecalho + leitura(db, s, indiceSecao, unidade, catalogo.dispositivos)
    );
  if (s.etapa === "aplicação") {
    const casoRegistrado = db.casos.some((c) => c.sessaoId === s.id);
    const perguntaRegistrada = db.historico.some(
      (h) => h.sessaoId === s.id && h.id === s.ids?.at(-1),
    );
    const confirmacao = casoRegistrado
      ? "Resultado do caso anterior registrado."
      : perguntaRegistrada
        ? "Avaliação anterior registrada."
        : "";
    return (
      cabecalho +
      pratica(
        db,
        s,
        indiceCaso,
        unidade,
        catalogo.dispositivos,
        confirmacao ? '<p class="meta-estudo">' + confirmacao + "</p>" : "",
      )
    );
  }

  const consultando = !s.revisao && Object.hasOwn(db.cards, pergunta.id);
  const confirmada =
    s.i > 0 &&
    db.historico.some((h) => h.sessaoId === s.id && h.id === s.ids[s.i - 1]);
  const restantes = s.ids.length - s.i - 1;
  const enunciado =
    cabecalho +
    '<div class="estudo-central"><header class="estudo-titulo">' +
    (s.revisao
      ? `<p class="meta-estudo">Revisão · ${restantes ? (restantes === 1 ? "mais 1 pergunta" : "mais " + restantes + " perguntas") + " após esta" : "última pergunta"}</p>`
      : "") +
    `<h1 tabindex="-1">Pergunta ${s.i + 1} de ${s.ids.length}</h1></header>` +
    (confirmada
      ? '<p class="meta-estudo">Avaliação anterior registrada.</p>'
      : "") +
    (consultando
      ? '<p class="meta-estudo">Consulta · a agenda será preservada.</p>'
      : "") +
    '<article class="estudo-pergunta">' +
    html(pergunta.texto) +
    "</article>";
  const escrita = editor(s, pergunta.id);
  if (!s.aberta)
    return (
      enunciado +
      "<p>Responda de memória antes de conferir.</p>" +
      escrita +
      rodape(btn("abrir", "Revelar resposta", true, pergunta.id)) +
      "</div>"
    );
  const destino =
    s.i + 1 < s.ids.length
      ? "a próxima pergunta"
      : s.revisao
        ? "o resumo da revisão"
        : "a aplicação prática";
  const revelada =
    enunciado + escrita + solucao(pergunta, catalogo.dispositivos);
  return (
    revelada +
    (consultando
      ? rodape(
          btn("continuar-consulta", "Continuar consulta", true, pergunta.id),
          "Continue para " + destino + ".",
        )
      : `<section class="estudo-avaliacao"><h2>Como foi sua resposta?</h2><p>Escolha a avaliação para agendar a revisão e seguir para ${destino}.</p>${avaliacoes(pergunta.id)}</section>`) +
    "</div>"
  );
}
