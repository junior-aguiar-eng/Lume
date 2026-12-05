import { html, btn, data, fonte } from "./elementos.js";
import { perguntaAtual } from "../dominio/sessao.js";
import { artigosAgendados } from "../dominio/revisao-artigos.js";
import { telaLei } from "./tela-lei.js";

function quantidade(total, singular, plural) {
  return total + " " + (total === 1 ? singular : plural);
}

function referencias(unidade, dispositivos) {
  const ids = new Set(
    unidade.secoes.flatMap((s) => s.referencias.map((r) => r.id)),
  );
  return [...ids].map((id) => dispositivos.get(id));
}

function sessoesDeEstudo(db) {
  return [db.sessao, db.pausa, ...(db.sessoesGuardadas ?? [])].filter(
    (s) => s && !s.revisao,
  );
}

function posicao(s, u) {
  if (s.etapa === "conclusão") return "Conclusão da sessão";
  if (s.etapa === "recuperação") {
    const i = s.ids.indexOf(perguntaAtual(s));
    return i < 0
      ? "Pergunta salva indisponível"
      : `${s.revisao ? "Item" : "Pergunta"} ${i + 1} de ${s.ids.length}`;
  }
  if (!u) return "Unidade indisponível";
  const leitura = s.etapa === "leitura";
  const itens = leitura ? u.secoes : u.casos;
  const i = itens.findIndex(
    (item) => item.id === (leitura ? s.secaoId : s.casoId),
  );
  if (i < 0)
    return leitura ? "Seção salva indisponível" : "Caso salvo indisponível";
  return (leitura ? "Seção " : "Caso ") + (i + 1) + " de " + itens.length;
}

function previa(db, u, dispositivos) {
  const sessao = sessoesDeEstudo(db).find((s) => s.unidadeId === u.id);
  const estudada = u.perguntas.every((p) => Object.hasOwn(db.cards, p.id));
  const docs = referencias(u, dispositivos);
  // Um link por documento oficial, com os artigos usados de cada um.
  const fontes = [...Map.groupBy(docs, (d) => d.url.split("#")[0])].map(
    ([url, artigos]) =>
      `<li><a href="${html(url)}" target="_blank" rel="noopener noreferrer">${html(artigos[0].diploma)} (${html(artigos[0].sigla)})</a> · ${artigos.length === 1 ? "art." : "arts."} ${artigos.map((d) => html(d.artigo)).join(", ")}</li>`,
  );
  let acao;
  if (db.sessao?.revisao) {
    acao =
      db.sessao.etapa === "conclusão"
        ? "<p>Encerre a rodada pelo resumo para iniciar ou retomar este tema.</p>" +
          btn("voltar", "Ver resumo da revisão")
        : "<p>Conclua a revisão em andamento para iniciar ou retomar este tema.</p>" +
          btn("voltar", "Retomar revisão");
  } else if (sessao) {
    acao =
      "<p>" + html(posicao(sessao, u)) + "</p>" + btn("ler", "Retomar sessão");
  } else {
    acao =
      (estudada
        ? "<p>A releitura preserva as datas de revisão das perguntas.</p>"
        : "") + btn("ler", estudada ? "Reler unidade" : "Iniciar leitura");
  }
  return `<section class="acervo-previa" data-unidade="${html(u.id)}" aria-labelledby="titulo-unidade">
    <small>${html(u.ramo)} / ${html(u.instituto)}</small><h2 id="titulo-unidade" tabindex="-1">${html(u.titulo)}</h2>
    <p>${html(u.objetivo)}</p>
    <ul class="unidade-meta" aria-label="Extensão da unidade"><li>${quantidade(u.secoes.length, "seção", "seções")}</li><li>${quantidade(u.perguntas.length, "pergunta", "perguntas")}</li><li>${quantidade(u.casos.length, "caso", "casos")}</li></ul>
    <h3>Fontes oficiais</h3><ul class="fontes-unidade">${fontes.join("")}</ul>
    ${u.conferencia ? "<p><small>Unidade conferida em " + html(u.conferencia.data.split("-").reverse().join("/")) + ".</small></p>" : ""}
    <details><summary>Dispositivos e fontes</summary><ul>${docs.map((d) => "<li>" + fonte(d) + "</li>").join("")}</ul></details>
    ${u.situacao === "amostra" ? "<p><small>Unidade demonstrativa com sínteses editoriais.</small></p>" : ""}
    ${acao}</section>`;
}

function lateral(artigos) {
  // Cada diploma abre no seu primeiro artigo disponível.
  const diplomas = artigos.filter(
    (d, i) => artigos.findIndex((a) => a.sigla === d.sigla) === i,
  );
  return `<aside class="hoje-lateral" aria-label="Explorar a lei"><h2>Explorar a lei</h2>
    <p>Use a busca no alto da página ou abra um diploma.</p>
    <h3>Diplomas</h3><ul class="lista-disciplinas">${diplomas.map((d) => `<li><button type="button" data-a="artigo/${html(d.id)}">${html(d.diploma)} (${html(d.sigla)})</button></li>`).join("")}</ul></aside>`;
}

function metodo() {
  return `<section class="metodo"><h2>Como estudar</h2><ol>
    <li>Leia os dispositivos e a relação entre eles.</li>
    <li>Responda de memória e confira o que recordou.</li>
    <li>Aplique as regras a um caso concreto.</li>
    <li>Volte na data indicada para revisar.</li></ol></section>`;
}

function cartao(titulo, conteudo, acao, inicial = false) {
  return `<section class="destaque${inicial ? " destaque-inicial" : ""}"><h2>${html(titulo)}</h2>${conteudo}${acao}</section>`;
}

function retomadas(sessoes, db, unidades, destaque) {
  const demais = sessoes.filter((s) => s !== destaque);
  if (!demais.length) return "";
  const itens = demais.map((s) => {
    const u = unidades.find((tema) => tema.id === s.unidadeId);
    const acao =
      s === db.sessao
        ? btn("voltar", "Retomar " + s.etapa, false)
        : u && !db.sessao?.revisao
          ? btn("ler", "Retomar " + s.etapa, false)
          : "";
    return `<li data-unidade="${html(s.unidadeId ?? "")}"><h3>${html(u?.titulo ?? "Tema indisponível no acervo atual")}</h3><p>${html(posicao(s, u))}</p>${acao}</li>`;
  });
  return (
    "<section><h2>Estudos em andamento</h2>" +
    (db.sessao?.revisao
      ? "<p>Você poderá retomar estes estudos ao concluir a revisão.</p>"
      : "") +
    '<ul class="lista-retomadas">' +
    itens.join("") +
    "</ul></section>"
  );
}

function proximaRevisao(proxima) {
  return proxima
    ? `<p>Próxima revisão: <time datetime="${proxima.toISOString()}">${data(proxima)}</time>.</p>`
    : "";
}

// Fila do dia: perguntas e artigos vencidos, revisados em Revisar.
function cartaoDeRevisao(db, filaDoDia, unidades, seguinte) {
  const revisao = db.sessao?.revisao ? db.sessao : undefined;
  if (revisao) {
    const concluida = revisao.etapa === "conclusão";
    return cartao(
      concluida ? "Revisão concluída" : "Revisão em andamento",
      concluida
        ? "<p>Confira o resultado da rodada e a próxima revisão.</p>"
        : "<p>" + html(posicao(revisao)) + "</p>",
      btn("voltar", concluida ? "Ver resumo da revisão" : "Retomar revisão"),
    );
  }
  if (!filaDoDia.length) return;
  const artigos = filaDoDia.filter((id) => id.includes("@")).length;
  const perguntas = filaDoDia.length - artigos;
  const partes = [
    perguntas && quantidade(perguntas, "pergunta", "perguntas"),
    artigos && quantidade(artigos, "artigo", "artigos"),
  ].filter(Boolean);
  const ids = new Set(filaDoDia);
  const temas = unidades.filter((u) =>
    u.perguntas.some((p) => ids.has(p.id)),
  ).length;
  return cartao(
    partes.join(" e ") + " para revisar agora",
    (temas
      ? "<p>" + quantidade(temas, "tema", "temas") + " na revisão de hoje.</p>"
      : "<p>Artigos lidos e avaliados que voltaram hoje.</p>") + seguinte,
    btn("revisar", "Iniciar revisões"),
  );
}

function hoje(db, { catalogo, filaDoDia, proxima, primeiroAcesso }) {
  const artigos = artigosAgendados(db, catalogo);
  const unidades = catalogo.unidades;
  const sessoes = sessoesDeEstudo(db);
  const revisao = db.sessao?.revisao;
  const seguinte = proximaRevisao(proxima);
  const retomando =
    !revisao && !filaDoDia.length
      ? sessoes.find(
          (s) => s === db.sessao || unidades.some((u) => u.id === s.unidadeId),
        )
      : undefined;
  // A revisão pendente ou em andamento tem prioridade.
  let destaque = cartaoDeRevisao(db, filaDoDia, unidades, seguinte);
  if (!destaque && retomando) {
    const u = unidades.find((tema) => tema.id === retomando.unidadeId);
    destaque = cartao(
      u?.titulo ?? "Tema indisponível no acervo atual",
      "<p>" + html(posicao(retomando, u)) + "</p>" + seguinte,
      `<div data-unidade="${html(retomando.unidadeId ?? "")}">${btn(retomando === db.sessao ? "voltar" : "ler", "Continuar de onde parei")}</div>`,
    );
  } else if (!destaque && primeiroAcesso) {
    destaque =
      cartao(
        "Estude a lei por temas",
        "<p>Escolha um instituto para ler a legislação, testar o que lembra e aplicar a regra.</p>",
        btn("Lei", "Escolher meu primeiro tema"),
        true,
      ) + metodo();
  } else if (!destaque) {
    destaque = cartao(
      artigos.length ? "Perguntas em dia" : "Tudo em dia",
      seguinte ||
        (artigos.length
          ? "<p>Nenhuma revisão de pergunta agendada.</p>"
          : "<p>Nenhuma revisão agendada.</p>"),
      btn("Lei", "Escolher novo tema"),
    );
  }
  return (
    '<div class="hoje-grade"><div class="hoje-principal"><div id="agenda-hoje" class="hoje-principal" data-agenda>' +
    destaque +
    retomadas(sessoes, db, unidades, retomando) +
    "</div></div>" +
    lateral(catalogo.artigos) +
    "</div>"
  );
}

// A seleção da Lei chega em `contexto`: consulta, tema e artigo.
export function lei(db, contexto) {
  const { catalogo, consulta, selecao, artigo, modo, now } = contexto;
  return telaLei(
    db,
    catalogo,
    { consulta, selecao, artigo, modo },
    (u) => previa(db, u, catalogo.dispositivos),
    now,
  );
}

export function entrada(db, view, contexto) {
  if (view === "indisponível")
    return (
      '<section class="estado-vazio"><h1>Página indisponível</h1><p>Escolha um tema na Lei para continuar.</p>' +
      btn("Lei", "Abrir a Lei") +
      "</section>"
    );
  const { catalogo, demonstracao } = contexto;
  const cabecalho = `<div class="pagina-cabecalho"><h1>${view}</h1>${demonstracao ? "<small>Demonstração</small>" : ""}</div>`;
  if (!catalogo.unidades.length) {
    return (
      cabecalho +
      '<section class="estado-vazio"><h2>Ainda não há unidades conferidas para estudo.</h2><p>Quando houver uma unidade conferida, você poderá iniciar a leitura por aqui.</p>' +
      btn("Progresso", "Consultar progresso") +
      "</section>"
    );
  }
  if (view === "Lei")
    return cabecalho + '<div id="resultados">' + lei(db, contexto) + "</div>";
  return cabecalho + hoje(db, contexto);
}
