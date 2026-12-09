import { notas, proximoVencimento } from "../dominio/revisao.js";
import {
  fila,
  filaDeRevisao,
  posicaoSalva,
  perguntaAtual,
  perguntasDaSecao,
  progressoLeitura,
  casosPendentes,
  percursoLinearLegado,
  destinoDaLeitura,
  secaoNaTrilha,
  secaoSeguinte,
} from "../dominio/sessao.js";

import { html, btn, data, fonte } from "./elementos.js";
import { descricaoDaFila, entrada } from "./entrada.js";
import { trilhaDoMetodo } from "../dominio/painel.js";
import {
  painelProgresso,
  resumoDaSessao,
  agendaDeRevisoes,
} from "./progresso.js";
import { grifosDaSecao, textoGrifavel } from "./grifos.js";
import { avaliacaoArtigo } from "./avaliacao-artigo.js";
import { artigoIntegral } from "./fundamentos.js";
import { localizacao, proveniencia, zonasDoTexto } from "./lei.js";
import { textoDoLeitor } from "../dominio/grifos.js";
import { avaliacoes, editor, enunciadoDoItem, solucao } from "./itens.js";
import {
  artigosDaRodada,
  cabecalhoRevisar,
  contrastesDaRodada,
  faixaDesfazerHtml,
  revisarSessao,
  revisarVisao,
} from "./tela-revisar.js";
import {
  artigosAgendados,
  estadoDoArtigo,
} from "../dominio/revisao-artigos.js";
import {
  casosAgendados,
  casosIntegrados,
  estadoDoCaso,
} from "../dominio/revisao-casos.js";
import {
  contrastesAgendados,
  contrastesDoAcervo,
  estadoDoContrasteSalvo,
} from "../dominio/revisao-contrastes.js";
export { lei } from "./entrada.js";

// Próxima revisão de pergunta, artigo, caso ou contraste, a que vier primeiro.
function proximaRevisao(db, catalogo, proxima, now) {
  const artigo = artigosAgendados(db, catalogo)
    .map((d) => estadoDoArtigo(db, d).card.dueAt)
    .find((vencimento) => vencimento > now);
  const caso = casosAgendados(db, catalogo)
    .map(({ caso: c }) => estadoDoCaso(db, c).card.dueAt)
    .find((vencimento) => vencimento > now);
  const contraste = contrastesAgendados(db, catalogo)
    .map(({ contraste: c }) => estadoDoContrasteSalvo(db, c).card.dueAt)
    .find((vencimento) => vencimento > now);
  return [proxima, artigo, caso, contraste]
    .filter(Boolean)
    .sort((a, b) => a - b)[0];
}

// Depois da nota, confirma o cartão salvo e o vencimento calculado. Some se
// uma avaliação posterior, em outra rodada, já tiver mudado o cartão.
function confirmacaoDoCartao(db, s) {
  const id = s.ids?.[s.i - 1];
  const evento =
    id && db.historico.findLast((h) => (h.perguntaId ?? h.id) === id);
  const cartao = db.cards[id];
  if (!evento || evento.sessaoId !== s.id || !cartao?.dueAt) return "";
  const nota = notas.get(evento.registro?.rating);
  return `<p class="meta-estudo" data-cartao-salvo="${html(id)}" role="status"><strong>Cartão salvo para revisão.</strong> ${nota ? "Você marcou “" + html(nota) + "”. " : ""}Volta em <time datetime="${cartao.dueAt.toISOString()}">${html(data(cartao.dueAt))}</time>.</p>`;
}

const rotulosEtapas = {
  leitura: "Leitura",
  recuperação: "Recuperação",
  aplicação: "Aplicação",
  conclusão: "Conclusão",
};

function etapas(s) {
  const porSecao = !s.revisao && s.percurso === "secao";
  const percurso = s.revisao
    ? [
        ["recuperação", "Revisão"],
        ["conclusão", "Conclusão"],
      ]
    : porSecao
      ? [
          ["leitura", "Seções"],
          ["aplicação", "Aplicação"],
          ["conclusão", "Conclusão"],
        ]
      : Object.entries(rotulosEtapas);
  const etapaAtiva =
    porSecao && s.etapa === "recuperação" ? "leitura" : s.etapa;
  const atual = percurso.findIndex(([etapa]) => etapa === etapaAtiva);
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
    <ol>${itens.join("")}</ol>${progresso}</details></aside>`;
}

function itemIndice(
  acao,
  nome,
  numero,
  estado,
  itemAtual,
  atual,
  bloqueada = false,
) {
  const conteudo = `<span class="indice-numero">${numero}</span><span>${html(nome)}<small>${html(estado)}</small></span>`;
  return `<li${atual ? ' aria-current="step"' : ""}>${
    acao
      ? `<button data-a="${html(acao)}" data-item="${html(itemAtual)}"${bloqueada ? ' data-bloqueada="true"' : ""}>${conteudo}</button>`
      : `<span>${conteudo}</span>`
  }</li>`;
}

function dispositivo(d, papel, conferencia, db, now, catalogo) {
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
    <a href="${html(d.url)}" target="_blank" rel="noopener noreferrer">Abrir fonte oficial</a></div>
    <footer><button type="button" data-contexto-fechar>Voltar à leitura</button></footer></dialog>`
    : "";
  const zonas = zonasDoTexto(textoDoLeitor(d.texto), d, catalogo);
  return `<section class="dispositivo"><header>${localizacao(d)}
    <h2>${fonte(d)}</h2><small>${tipos[d.tipo]}${conferencia ? " · Unidade conferida em " + html(conferencia.data.split("-").reverse().join("/")) : ""}</small></header>
    <p class="papel-normativo">${html(papel)}</p>
    ${incluirCaput ? '<p class="caput-de-apoio">' + html(caput) + "</p>" : ""}
    ${textoGrifavel(d, db.grifos, proveniencia(d) + avaliacaoArtigo(db, d, now), zonas)}${contexto}</section>`;
}

function leitura(
  db,
  s,
  indice,
  unidade,
  catalogo,
  now,
  trilha = "guiada",
  avisoTrilha,
) {
  const secao = unidade.secoes[indice];
  const { concluidas, percentual } = progressoLeitura(s, unidade);
  const total = unidade.secoes.length;
  const guiada = trilha !== "livre";
  const itens = unidade.secoes.map((item, i) => {
    const atual = item.id === secao.id;
    const bloqueada = !atual && guiada && !secaoNaTrilha(s, unidade, item.id);
    const estado = bloqueada
      ? "Bloqueada"
      : concluidas.has(item.id)
        ? "Concluída"
        : "Pendente";
    return itemIndice(
      atual ? null : "ir-secao/" + item.id,
      item.titulo,
      i + 1,
      atual ? "Atual · " + estado : estado,
      secao.id,
      atual,
      bloqueada,
    );
  });
  const controleTrilha = `<div class="trilha-controle">
    <div class="trilha-botoes" role="group" aria-label="Progressão das seções">
      <button type="button" data-a="trilha/guiada" aria-pressed="${guiada}">Trilha guiada</button>
      <button type="button" data-a="trilha/livre" aria-pressed="${!guiada}">Modo livre</button>
    </div>
    <p class="trilha-ajuda">${guiada ? "Conclua cada seção na ordem para liberar a próxima." : "Modo livre ativo: abra qualquer seção quando quiser."}</p>
  </div>`;
  const progresso = `<div class="andamento-leitura"><span>Seções concluídas</span><strong>${percentual}%</strong>
    <progress aria-label="Seções concluídas" value="${concluidas.size}" max="${total}">${percentual}%</progress>
    <small>${concluidas.size} de ${total}</small></div>${controleTrilha}`;
  const aviso = avisoTrilha
    ? `<div class="trilha-aviso" data-aviso-trilha role="status" tabindex="-1">
        <p>A seção “${html(avisoTrilha.titulo)}” segue bloqueada na Trilha guiada. Conclua a seção pendente ou alterne para o Modo livre.</p>
        <div class="trilha-aviso-acoes">${btn("trilha/liberar", "Ativar modo livre e abrir", true, avisoTrilha.secaoId)}${btn("trilha/fechar-aviso", "Continuar na trilha", false)}</div>
      </div>`
    : "";
  // Percurso por seção: a leitura leva às perguntas da própria seção.
  const seguinte = s.percurso === "secao" ? destinoDaLeitura(s, unidade) : null;
  const ultima = indice + 1 === total;
  const pendentesAnteriores = seguinte
    ? seguinte === "pendente"
    : ultima &&
      unidade.secoes.slice(0, indice).some((item) => !concluidas.has(item.id));
  const rotulos = {
    perguntas: "Perguntas da seção",
    seção: "Próxima seção",
    pendente: "Ir à seção pendente",
    aplicação: "Iniciar aplicação",
  };
  const destino = seguinte
    ? rotulos[seguinte]
    : !ultima
      ? "Próxima seção"
      : pendentesAnteriores
        ? "Ir à seção pendente"
        : "Iniciar recuperação ativa";
  const podeRever =
    s.percurso === "secao" &&
    s.secoesRespondidas?.includes(secao.id) &&
    perguntasDaSecao(unidade, secao.id).length > 0;
  const comandos =
    (indice ? btn("secao-anterior", "Seção anterior", false, secao.id) : "") +
    (podeRever ? btn("rever-secao", "Rever seção", false, secao.id) : "") +
    btn(
      !seguinte && ultima && !pendentesAnteriores
        ? "perguntas"
        : "proxima-secao",
      destino,
      true,
      secao.id,
    );
  const referencias = secao.referencias
    .map(({ id, papel }) =>
      dispositivo(
        catalogo.dispositivos.get(id),
        papel,
        unidade.conferencia,
        db,
        now,
        catalogo,
      ),
    )
    .join("");
  return `<div class="estudo-grade">${indiceEstudo("seções", itens, progresso)}<div class="estudo-corpo">${aviso}
    <header class="estudo-titulo"><p class="meta-estudo">${html(unidade.titulo)} · Seção ${indice + 1} de ${total}</p>
    <h1 tabindex="-1">${html(secao.titulo)}</h1><p>${html(secao.orientacao)}</p></header>
    <section class="correlacao"><h2>Relação entre os dispositivos</h2><p>${html(secao.conexao)}</p></section>
    ${referencias}${grifosDaSecao(secao.referencias.map(({ id }) => catalogo.dispositivos.get(id)))}
    ${rodape(comandos, pendentesAnteriores ? "Conclua esta seção e retome a leitura que ficou pendente." : "")}</div></div>`;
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
          solucao(
            item,
            dispositivos,
            "Resposta ao quesito " + (i + 1),
            false,
            true,
          ),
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

export function tela(
  db,
  view,
  {
    catalogo,
    demonstracao,
    selecao,
    consulta = "",
    buscaDoInstituto,
    artigo,
    modo,
    instituto,
    laboratorio,
    lente,
    focoLei = false,
    oclusaoLei,
    notaStatus,
    retornoLei,
    limiteResultados,
    abaRevisar = "todos",
    filtrosDeGrifos,
    etapaDoMapa,
    visaoDoMapa,
    conceitoDoMapa,
    artigoDoConceito,
    artigoEspelhado,
    contrastes,
    integral,
    perfil,
    trilha = "guiada",
    avisoTrilha,
    unidade,
    perguntas,
    primeiroAcesso = false,
    degustacao,
    now = new Date(),
    copia,
    dataAlvo = "",
    desfazerRevisao,
  },
) {
  const s = db.sessao;
  if (view === "Progresso")
    return painelProgresso(db, catalogo, demonstracao, now, copia, dataAlvo);
  const vencidas = fila(db, perguntas, now);
  const proxima = proximoVencimento(db.cards, perguntas, now);
  const proximaUnificada = proximaRevisao(db, catalogo, proxima, now);
  const filaDoDia = filaDeRevisao(
    db,
    perguntas,
    catalogo.dispositivos.values(),
    now,
    casosIntegrados(catalogo),
    contrastesDoAcervo(catalogo),
  );
  // A rodada de revisão acontece em Revisar; a conclusão segue abaixo.
  const rodada = view === "Revisar" && s?.revisao ? s : undefined;
  if (view === "Revisar" && catalogo.unidades.length && !rodada)
    return (
      cabecalhoRevisar(
        undefined,
        demonstracao,
        filaDoDia.length,
        trilhaDoMetodo(db, catalogo, now, filaDoDia.length),
      ) +
      revisarVisao(db, catalogo, filaDoDia, proximaUnificada, now, abaRevisar)
    );
  if (rodada?.etapa === "recuperação")
    return (
      cabecalhoRevisar(rodada, demonstracao) +
      revisarSessao(db, rodada, catalogo, now, abaRevisar, desfazerRevisao)
    );
  if (["Hoje", "Lei", "Revisar", "indisponível"].includes(view) && !rodada)
    return entrada(db, view, {
      catalogo,
      demonstracao,
      selecao,
      consulta,
      buscaDoInstituto,
      artigo,
      modo,
      instituto,
      laboratorio,
      lente,
      focoLei,
      oclusaoLei,
      notaStatus,
      retornoLei,
      limiteResultados,
      filtrosDeGrifos,
      etapaDoMapa,
      visaoDoMapa,
      conceitoDoMapa,
      artigoDoConceito,
      artigoEspelhado,
      contrastes,
      integral,
      perfil,
      primeiroAcesso,
      degustacao,
      now,
      vencidas,
      filaDoDia,
      proxima: proximaUnificada,
    });
  const aviso = demonstracao
    ? '<p class="aviso-demonstracao"><small>Demonstração</small></p>'
    : "";
  // O resumo da rodada de revisão abre em Revisar, sem as etapas do estudo.
  const cabecalho = rodada ? aviso : etapas(s) + aviso;
  if (s.etapa === "conclusão") {
    const retomar = s.revisao && db.pausa;
    const proximaRodada = s.revisao && filaDoDia.length;
    const comandos =
      (proximaRodada
        ? btn("fim-revisar", "Ver a fila atualizada", !retomar)
        : "") +
      btn("fim-lei", "Escolher outra unidade", false) +
      btn("fim", "Voltar para Hoje", !retomar && !proximaRodada) +
      (retomar ? btn("fim-retomar", "Retomar estudo") : "");
    return (
      cabecalho +
      `<div class="estudo-central">
      ${s.revisao ? faixaDesfazerHtml(desfazerRevisao, s.id) : ""}
      <header class="estudo-titulo"><h1 tabindex="-1">${s.revisao ? "Revisão concluída" : "Rodada concluída"}</h1></header>
      ${resumoDaSessao(db, s, catalogo)}${s.revisao ? artigosDaRodada(db, s, catalogo) + contrastesDaRodada(db, s, catalogo) : ""}
      <section id="agenda-sessao" class="estudo-agenda" data-agenda><h2>Agenda de revisões</h2>${agendaDeRevisoes(filaDoDia.length, proximaUnificada, descricaoDaFila(filaDoDia))}
      ${proximaRodada ? "<p>Itens que venceram durante a rodada entram na próxima.</p>" : filaDoDia.length ? "<p>Volte para Revisar para iniciar a próxima rodada.</p>" : "<p>Acompanhe suas próximas revisões em Hoje.</p>"}
      ${retomar ? "<p>Seu estudo está salvo no ponto em que você iniciou a revisão.</p>" : ""}</section>
      ${rodape(comandos)}</div>`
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
  ) {
    const idAnterior = s.etapa === "recuperação" && perguntaAtual(s);
    const temaAtual =
      idAnterior &&
      catalogo.unidades.find((u) =>
        u.perguntas.some((p) => p.substituiPerguntaId === idAnterior),
      );
    return (
      cabecalho +
      '<div class="estudo-central"><h1 tabindex="-1">Conteúdo indisponível</h1>' +
      (temaAtual
        ? "<p>Esta pergunta foi substituída. A nova versão está no tema “" +
          html(temaAtual.titulo) +
          "”. Seu histórico anterior foi preservado.</p>"
        : "<p>O item salvo está fora do acervo disponível. Seu histórico foi preservado.</p>") +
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
        : btn("Lei", "Abrir a Lei")) +
      "</div>"
    );
  }
  if (s.etapa === "leitura")
    return (
      cabecalho +
      leitura(db, s, indiceSecao, unidade, catalogo, now, trilha, avisoTrilha)
    );
  if (s.etapa === "aplicação") {
    const casoRegistrado = db.casos.some((c) => c.sessaoId === s.id);
    const perguntaRegistrada = db.historico.some(
      (h) =>
        h.sessaoId === s.id &&
        (!s.ids?.length || (h.perguntaId ?? h.id) === s.ids.at(-1)),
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

  const porSecao = !s.revisao && s.percurso === "secao";
  const posicaoSecao = porSecao ? posicaoSalva(unidade.secoes, s.secaoId) : -1;
  const depois = posicaoSecao < 0 ? undefined : secaoSeguinte(s, unidade);
  const consultando = !s.revisao && Object.hasOwn(db.cards, pergunta.id);
  const confirmada =
    s.i > 0 &&
    db.historico.some(
      (h) => h.sessaoId === s.id && (h.perguntaId ?? h.id) === s.ids[s.i - 1],
    );
  const restantes = s.ids.length - s.i - 1;
  const enunciado =
    cabecalho +
    '<div class="estudo-central"><header class="estudo-titulo">' +
    (s.revisao
      ? `<p class="meta-estudo">Revisão · ${restantes ? (restantes === 1 ? "mais 1 pergunta" : "mais " + restantes + " perguntas") + " após esta" : "última pergunta"}</p>`
      : posicaoSecao >= 0
        ? `<p class="meta-estudo">Perguntas da seção ${posicaoSecao + 1} de ${unidade.secoes.length}</p>`
        : "") +
    `<h1 tabindex="-1">Pergunta ${s.i + 1} de ${s.ids.length}</h1></header>` +
    (confirmada
      ? confirmacaoDoCartao(db, s) ||
        '<p class="meta-estudo">Avaliação anterior registrada.</p>'
      : "") +
    (consultando
      ? '<p class="meta-estudo">Consulta · a agenda será preservada.</p>'
      : "") +
    '<article class="estudo-pergunta">' +
    enunciadoDoItem(pergunta) +
    "</article>";
  const escrita = editor(s, pergunta.id);
  const botaoRever = porSecao
    ? btn("rever-secao", "Rever seção", false, pergunta.id)
    : "";
  if (!s.aberta)
    return (
      enunciado +
      "<p>Responda de memória antes de conferir.</p>" +
      escrita +
      rodape(botaoRever + btn("abrir", "Revelar resposta", true, pergunta.id)) +
      "</div>"
    );
  const destino =
    s.i + 1 < s.ids.length
      ? "a próxima pergunta"
      : s.revisao
        ? "o resumo da revisão"
        : depois
          ? "a próxima seção"
          : "a aplicação prática";
  const revelada =
    enunciado + escrita + solucao(pergunta, catalogo.dispositivos);
  return (
    revelada +
    (consultando
      ? rodape(
          botaoRever +
            btn("continuar-consulta", "Continuar consulta", true, pergunta.id),
          "Continue para " + destino + ".",
        )
      : `<section class="estudo-avaliacao"><h2>Como foi sua resposta?</h2><p>Escolha a avaliação para agendar a revisão e seguir para ${destino}.</p>${avaliacoes(pergunta.id, db.cards[pergunta.id], now)}</section>` +
        (porSecao
          ? rodape(
              botaoRever,
              "Rever seção volta à leitura e reinicia as perguntas desta seção, preservando o histórico.",
            )
          : "")) +
    "</div>"
  );
}
