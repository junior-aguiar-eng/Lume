import { html, btn, data, fonte } from "./elementos.js";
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
  const diplomas = [
    ...new Map(docs.map((d) => [d.sigla, d.diploma])).entries(),
  ];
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
    <h3>Diplomas</h3><p>${diplomas.map(([sigla, nome]) => html(nome) + " (" + html(sigla) + ")").join(" · ")}</p>
    <details><summary>Dispositivos e fontes</summary><ul>${docs.map((d) => "<li>" + fonte(d) + "</li>").join("")}</ul></details>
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

function lateral(unidades) {
  const ramos = [...new Set(unidades.map((u) => u.ramo))];
  return `<aside class="hoje-lateral" aria-label="Explorar a lei"><h2>Explorar a lei</h2>
    <p>Use a busca no alto da página ou escolha uma disciplina.</p>
    <h3>Disciplinas</h3><ul class="lista-disciplinas">${ramos.map((ramo) => "<li>" + filtro("disciplina", ramo, ramo, undefined, false) + "</li>").join("")}</ul></aside>`;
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

function cartaoDeRevisao(db, vencidas, unidades, seguinte) {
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
  if (!vencidas.length) return;
  const ids = new Set(vencidas);
  const totalTemas = unidades.filter((u) =>
    u.perguntas.some((p) => ids.has(p.id)),
  ).length;
  return cartao(
    quantidade(vencidas.length, "pergunta", "perguntas") +
      " para revisar agora",
    "<p>" +
      quantidade(totalTemas, "tema", "temas") +
      " na revisão de hoje.</p>" +
      seguinte,
    btn("revisar", "Iniciar revisões"),
  );
}

function revisar(db, { catalogo, vencidas, proxima, now }) {
  const artigos = artigosAgendados(db, catalogo);
  const seguinte = proximaRevisao(proxima);
  const destaque =
    cartaoDeRevisao(db, vencidas, catalogo.unidades, seguinte) ??
    cartao(
      "Nenhuma pergunta para revisar agora",
      seguinte || "<p>As perguntas entram aqui depois da primeira leitura.</p>",
      btn("Lei", "Abrir a Lei", false),
    );
  return (
    '<div class="revisar-grade"><div id="agenda-revisar" class="hoje-principal" data-agenda>' +
    destaque +
    "</div>" +
    agendaArtigos(db, artigos, now) +
    "</div>"
  );
}

function hoje(db, { catalogo, vencidas, proxima, primeiroAcesso, now }) {
  const artigos = artigosAgendados(db, catalogo);
  const unidades = catalogo.unidades;
  const sessoes = sessoesDeEstudo(db);
  const revisao = db.sessao?.revisao;
  const seguinte = proximaRevisao(proxima);
  const retomando =
    !revisao && !vencidas.length
      ? sessoes.find(
          (s) => s === db.sessao || unidades.some((u) => u.id === s.unidadeId),
        )
      : undefined;
  // A revisão pendente ou em andamento tem prioridade.
  let destaque = cartaoDeRevisao(db, vencidas, unidades, seguinte);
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
    "</div>" +
    agendaArtigos(db, artigos, now) +
    "</div>" +
    lateral(unidades) +
    "</div>"
  );
}

export function entrada(db, view, contexto) {
  if (view === "indisponível")
    return (
      '<section class="estado-vazio"><h1>Página indisponível</h1><p>Escolha um tema na Lei para continuar.</p>' +
      btn("Lei", "Abrir a Lei") +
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
  if (view === "Revisar") return cabecalho + revisar(db, contexto);
  if (view === "Lei")
    return (
      cabecalho +
      '<div id="resultados">' +
      resultadosAcervo(db, catalogo, consulta, selecao, ramo, instituto) +
      "</div>"
    );
  return cabecalho + hoje(db, contexto);
}
