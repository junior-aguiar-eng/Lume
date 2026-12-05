import { html, btn, data } from "./elementos.js";
import { perguntaAtual } from "../dominio/sessao.js";
import { artigosAgendados } from "../dominio/revisao-artigos.js";
import { agendaArtigos } from "./avaliacao-artigo.js";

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
      : `Pergunta ${i + 1} de ${s.ids.length}`;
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
  const porDocumento = Map.groupBy(docs, (d) => d.url.split("#")[0]);
  const fontes = [...porDocumento].map(([url, artigos]) => {
    const { diploma, sigla } = artigos[0];
    return `<li><a href="${html(url)}" target="_blank" rel="noopener">${html(diploma)} (${html(sigla)})</a> · arts. ${artigos.map((d) => html(d.artigo)).join(", ")}</li>`;
  });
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
    <h3>Fontes oficiais</h3><ul>${fontes.join("")}</ul>
    ${u.conferencia ? "<small>Unidade conferida em " + html(u.conferencia.data.split("-").reverse().join("/")) + ".</small>" : ""}
    ${u.situacao === "amostra" ? "<p><small>Unidade demonstrativa com sínteses editoriais.</small></p>" : ""}
    ${acao}</section>`;
}

function filtro(acao, rotulo, ramo, instituto, marcado) {
  const nivel =
    instituto === undefined ? "" : ` data-instituto="${html(instituto)}"`;
  return `<button type="button" data-a="${acao}" data-ramo="${html(ramo)}"${nivel} aria-pressed="${marcado}">${html(rotulo)}</button>`;
}

function arvore(resultados, ramo, instituto, selecionada, dispositivos) {
  const disciplinas = Map.groupBy(resultados, (u) => u.ramo);
  const ramos = [];
  for (const [disciplina, temas] of disciplinas) {
    const institutos = [];
    if (!ramo || ramo === disciplina) {
      for (const [nome, unidades] of Map.groupBy(temas, (u) => u.instituto)) {
        const aberto = !instituto || nome === instituto;
        const lista = aberto
          ? '<ul class="arvore-unidades">' +
            unidades
              .map((u) => {
                const siglas = [
                  ...new Set(referencias(u, dispositivos).map((d) => d.sigla)),
                ];
                return `<li><button data-a="selecionar/${html(u.id)}" aria-pressed="${u.id === selecionada?.id}">${html(u.titulo)}</button><small>${html(siglas.join(" · "))}</small></li>`;
              })
              .join("") +
            "</ul>"
          : "";
        institutos.push(
          "<li>" +
            filtro(
              "instituto",
              nome,
              disciplina,
              nome,
              instituto === nome && ramo === disciplina,
            ) +
            lista +
            "</li>",
        );
      }
    }
    ramos.push(
      "<li>" +
        filtro(
          "disciplina",
          disciplina,
          disciplina,
          undefined,
          ramo === disciplina,
        ) +
        (institutos.length
          ? '<ul class="arvore-institutos">' + institutos.join("") + "</ul>"
          : "") +
        "</li>",
    );
  }
  const limpar = ramo
    ? filtro("disciplina", "Mostrar todas as disciplinas", "", undefined, false)
    : "";
  return `<nav class="acervo-arvore" aria-label="Disciplinas e institutos"><h2>Disciplinas e institutos</h2>${limpar}<ul class="arvore-disciplinas">${ramos.join("")}</ul></nav>`;
}

export function resultadosAcervo(
  db,
  catalogo,
  consulta,
  selecao,
  ramo = "",
  instituto = "",
) {
  const resultados = catalogo.buscar(consulta);
  const temas = resultados.filter(
    (u) =>
      (!ramo || u.ramo === ramo) && (!instituto || u.instituto === instituto),
  );
  if (!temas.length) {
    return (
      '<div class="estado-vazio"><h2>Nenhum tema encontrado.</h2>' +
      (consulta ? btn("limpar-busca", "Limpar busca") : "") +
      (ramo
        ? filtro(
            "disciplina",
            "Mostrar todas as disciplinas",
            "",
            undefined,
            false,
          )
        : "") +
      "</div>"
    );
  }
  const selecionada = temas.find((u) => u.id === selecao) ?? temas[0];
  return (
    '<div class="acervo-grade">' +
    arvore(resultados, ramo, instituto, selecionada, catalogo.dispositivos) +
    previa(db, selecionada, catalogo.dispositivos) +
    "</div>"
  );
}

function busca(hoje, consulta = "") {
  const nome = hoje ? "busca-hoje" : "busca";
  const acao = hoje ? " data-busca-hoje" : "";
  return `<form class="busca" role="search"${acao}><label for="${nome}">Buscar por tema ou artigo</label>
    <input type="search" id="${nome}" name="${nome}" placeholder="${hoje ? "Art. 1.813" : "Tema, diploma ou artigo"}" value="${html(consulta)}">${hoje ? '<button type="submit">Buscar no acervo</button>' : ""}</form>`;
}

function lateral(unidades, mostrarMetodo) {
  const ramos = [...new Set(unidades.map((u) => u.ramo))];
  return `<aside class="hoje-lateral" aria-label="Explorar o acervo"><h2>Explorar o acervo</h2>${busca(true)}
    <h3>Disciplinas</h3><ul class="lista-disciplinas">${ramos.map((ramo) => "<li>" + filtro("disciplina", ramo, ramo, undefined, false) + "</li>").join("")}</ul>
    ${mostrarMetodo ? metodo() : ""}</aside>`;
}

function metodo() {
  return `<section class="metodo"><h2>Como estudar</h2><ol>
    <li>Leia a lei e a relação entre os artigos.</li>
    <li>Responda de memória e confira o gabarito.</li>
    <li>Aplique a regra a um caso concreto.</li>
    <li>Volte na data indicada para revisar.</li></ol></section>`;
}

function temasDeHoje(unidades, dispositivos) {
  const temas = unidades.slice(0, 3);
  const itens = temas.map((u) => {
    const siglas = [
      ...new Set(referencias(u, dispositivos).map((d) => d.sigla)),
    ];
    const extensao = [
      quantidade(u.secoes.length, "seção", "seções"),
      quantidade(u.perguntas.length, "pergunta", "perguntas"),
      quantidade(u.casos.length, "caso", "casos"),
    ];
    return `<li><button class="tema-hoje" data-a="selecionar/${html(u.id)}" aria-labelledby="nome-${html(u.id)}" aria-describedby="diplomas-${html(u.id)} dados-${html(u.id)}">
      <span class="diplomas-tema" id="diplomas-${html(u.id)}">${siglas
        .map((sigla) => "<span>" + html(sigla) + "</span>")
        .join("")}</span>
      <span class="dados-tema"><strong id="nome-${html(u.id)}">${html(u.titulo)}</strong>
      <span id="dados-${html(u.id)}">${u.situacao === "amostra" ? "Amostra · " : ""}${html(u.instituto)} · ${extensao.join(" · ")}</span></span>
      <span class="seta-tema" aria-hidden="true">→</span></button></li>`;
  });
  return `<section class="temas-hoje" aria-labelledby="titulo-temas"><h2 id="titulo-temas">Temas para estudar</h2>
    <ul>${itens.join("")}</ul>${unidades.length > temas.length ? btn("Acervo", "Ver todos os temas", false) : ""}</section>`;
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

function hoje(db, { catalogo, vencidas, proxima, primeiroAcesso, now }) {
  const artigos = artigosAgendados(db, catalogo);
  const unidades = catalogo.unidades;
  const sessoes = sessoesDeEstudo(db);
  const revisao = db.sessao?.revisao ? db.sessao : undefined;
  const seguinte = proxima
    ? `<p>Próxima revisão: <time datetime="${proxima.toISOString()}">${data(proxima)}</time>.</p>`
    : "";
  const retomando =
    !revisao && !vencidas.length
      ? sessoes.find(
          (s) => s === db.sessao || unidades.some((u) => u.id === s.unidadeId),
        )
      : undefined;
  let destaque;
  if (revisao) {
    const concluida = revisao.etapa === "conclusão";
    destaque = cartao(
      concluida ? "Revisão concluída" : "Revisão em andamento",
      concluida
        ? "<p>Confira o resultado da rodada e a próxima revisão.</p>"
        : "<p>" + html(posicao(revisao)) + "</p>",
      btn("voltar", concluida ? "Ver resumo da revisão" : "Retomar revisão"),
    );
  } else if (vencidas.length) {
    const ids = new Set(vencidas);
    const totalTemas = unidades.filter((u) =>
      u.perguntas.some((p) => ids.has(p.id)),
    ).length;
    destaque = cartao(
      quantidade(vencidas.length, "pergunta", "perguntas") +
        " para revisar agora",
      "<p>" +
        quantidade(totalTemas, "tema", "temas") +
        " na revisão de hoje.</p>" +
        seguinte,
      btn("revisar", "Iniciar revisões"),
    );
  } else if (retomando) {
    const u = unidades.find((tema) => tema.id === retomando.unidadeId);
    destaque = cartao(
      u?.titulo ?? "Tema indisponível no acervo atual",
      "<p>" + html(posicao(retomando, u)) + "</p>" + seguinte,
      `<div data-unidade="${html(retomando.unidadeId ?? "")}">${btn(retomando === db.sessao ? "voltar" : "ler", "Continuar de onde parei")}</div>`,
    );
  } else if (primeiroAcesso) {
    destaque = cartao(
      "Estude a lei por temas",
      "<p>Leia os artigos em conjunto, responda de memória e aplique a lei a casos concretos.</p>",
      btn("Acervo", "Escolher meu primeiro tema"),
      true,
    );
  } else {
    destaque = cartao(
      artigos.length ? "Perguntas em dia" : "Tudo em dia",
      seguinte ||
        (artigos.length
          ? "<p>Nenhuma revisão de pergunta agendada.</p>"
          : "<p>Nenhuma revisão agendada.</p>"),
      btn("Acervo", "Escolher novo tema"),
    );
  }
  return (
    '<div class="hoje-grade"><div class="hoje-coluna"><div id="agenda-hoje" class="hoje-principal" data-agenda>' +
    destaque +
    retomadas(sessoes, db, unidades, retomando) +
    "</div>" +
    (artigos.length ? agendaArtigos(db, artigos, now) : "") +
    temasDeHoje(unidades, catalogo.dispositivos) +
    (artigos.length ? "" : agendaArtigos(db, artigos, now)) +
    "</div>" +
    lateral(unidades, primeiroAcesso) +
    "</div>"
  );
}

export function entrada(db, view, contexto) {
  if (view === "indisponível")
    return (
      '<section class="estado-vazio"><h1>Página indisponível</h1><p>Escolha um tema no acervo para continuar.</p>' +
      btn("Acervo", "Voltar ao acervo") +
      "</section>"
    );
  const { catalogo, demonstracao, consulta, selecao, ramo, instituto } =
    contexto;
  const cabecalho = `<div class="pagina-cabecalho"><h1>${view}</h1>${demonstracao ? "<small>Demonstração</small>" : ""}</div>`;
  if (!catalogo.unidades.length) {
    return (
      cabecalho +
      '<section class="estado-vazio"><h2>Ainda não há unidades conferidas para estudo.</h2><p>Quando houver uma unidade conferida, você poderá iniciar a leitura por aqui.</p>' +
      btn("Progresso", "Consultar progresso") +
      "</section>" +
      (view === "Hoje" ? agendaArtigos(db, [], contexto.now) : "")
    );
  }
  if (view === "Acervo")
    return (
      cabecalho +
      busca(false, consulta) +
      '<div id="resultados">' +
      resultadosAcervo(db, catalogo, consulta, selecao, ramo, instituto) +
      "</div>"
    );
  return cabecalho + hoje(db, contexto);
}
