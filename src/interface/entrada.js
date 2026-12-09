import { html, btn, data } from "./elementos.js";
import { unidadesConcluidas } from "../dominio/conclusao.js";
import { perguntaAtual } from "../dominio/sessao.js";
import { artigosAgendados } from "../dominio/revisao-artigos.js";
import { cabecalhoDaPagina } from "./esqueleto.js";
import { degustacaoHtml } from "./degustacao.js";
import { telaLei } from "./tela-lei.js";
import {
  cargaUnificada,
  integracaoPorInstituto,
  passoAtivo,
  ritmoDeEstudo,
  trilhaDoMetodo,
  unidadesDoAcervo,
} from "../dominio/painel.js";
import {
  cargaEmBarras,
  etapaFracaHtml,
  seuDiaHtml,
  unidadesHtml,
} from "./painel.js";
import {
  camadasDoMapa,
  referenciasDaCamada,
} from "../dominio/mapa-instituto.js";

function amostraInterdiploma(catalogo) {
  for (const mapa of catalogo.mapas ?? []) {
    const camadas = camadasDoMapa(mapa);
    let melhor;
    for (const etapa of mapa.etapas ?? []) {
      const porCamada = camadas
        .map((c) => {
          const itens = referenciasDaCamada(etapa, c.id)
            .map((ref) => {
              const d = ref.id && catalogo.dispositivos.get(ref.id);
              return d
                ? { d, papel: ref.papel, tensao: ref.tensao, alvo: ref.alvo }
                : null;
            })
            .filter(Boolean);
          return itens.length ? { camada: c, itens } : null;
        })
        .filter(Boolean);
      if (porCamada.length < 2) continue;
      const comTensao = porCamada
        .flatMap((l) => l.itens.map((item) => ({ camada: l.camada, item })))
        .find((x) => x.item.tensao);
      const artigos = [];
      if (comTensao) {
        artigos.push(comTensao.item);
        const alvoOutro =
          comTensao.item.alvo &&
          porCamada
            .filter((l) => l.camada.id !== comTensao.camada.id)
            .flatMap((l) => l.itens)
            .find((i) => i.d.id === comTensao.item.alvo);
        const outro =
          alvoOutro ??
          porCamada.find((l) => l.camada.id !== comTensao.camada.id).itens[0];
        if (outro) artigos.push(outro);
      } else {
        artigos.push(porCamada[0].itens[0], porCamada[1].itens[0]);
      }
      const candidata = {
        chamada: `${etapa.titulo} — ${etapa.ponte}`,
        orientacao: etapa.orientacao,
        tensao: comTensao?.item.tensao,
        artigos,
        contraste: mapa.contrastes?.[0],
      };
      if (comTensao) return candidata;
      melhor ??= candidata;
    }
    if (melhor) return melhor;
  }
  for (const u of catalogo.unidades ?? []) {
    for (const s of u.secoes ?? []) {
      const porSigla = new Map();
      for (const ref of s.referencias ?? []) {
        const d = catalogo.dispositivos.get(ref.id);
        if (d && !porSigla.has(d.sigla))
          porSigla.set(d.sigla, { d, papel: ref.papel });
      }
      if (porSigla.size >= 2) {
        return {
          chamada: `${s.titulo} — ${s.conexao}`,
          orientacao: s.orientacao,
          artigos: [...porSigla.values()].slice(0, 2),
        };
      }
    }
  }
  return undefined;
}

function quantidade(total, singular, plural) {
  return total + " " + (total === 1 ? singular : plural);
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
    if (i < 0) return "Pergunta salva indisponível";
    const base = `${s.revisao ? "Item" : "Pergunta"} ${i + 1} de ${s.ids.length}`;
    if (!s.revisao && s.percurso === "secao" && u) {
      const si = u.secoes.findIndex((secao) => secao.id === s.secaoId);
      if (si >= 0) return `Seção ${si + 1} de ${u.secoes.length} · ${base}`;
    }
    return base;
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

function previa(db, u) {
  const sessao = sessoesDeEstudo(db).find((s) => s.unidadeId === u.id);
  const estudada = u.perguntas.every((p) => Object.hasOwn(db.cards, p.id));
  let acao;
  if (db.sessao?.revisao) {
    acao =
      db.sessao.etapa === "conclusão"
        ? "<p>Encerre a rodada pelo resumo para iniciar ou retomar esta unidade.</p>" +
          btn("voltar", "Ver resumo da revisão")
        : "<p>Conclua a revisão em andamento para iniciar ou retomar esta unidade.</p>" +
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
  const tituloId = "titulo-unidade-" + html(u.id);
  return `<section class="acervo-previa" data-unidade="${html(u.id)}" aria-labelledby="${tituloId}">
    <small>${html(u.ramo)} / ${html(u.instituto)}</small><h2 id="${tituloId}" tabindex="-1">${html(u.titulo)}</h2>
    <p>${html(u.objetivo)}</p>
    <ul class="unidade-meta" aria-label="Extensão da unidade"><li>${quantidade(u.secoes.length, "seção", "seções")}</li><li>${quantidade(u.perguntas.length, "pergunta", "perguntas")}</li><li>${quantidade(u.casos.length, "caso", "casos")}</li></ul>
    ${u.situacao === "amostra" ? `<p><small>${u.pilotoTematico ? "Percurso em demonstração, pendente de conferência editorial." : "Unidade demonstrativa com sínteses editoriais."}</small></p>` : ""}
    ${acao}
    <div class="acoes-unidade" role="group" aria-label="Caderno da unidade">${btn("caderno/imprimir", "Imprimir caderno", false, u.id)}${btn("caderno/baixar", "Baixar caderno", false, u.id)}</div></section>`;
}

function lateral(artigos, unidades, reforco = "") {
  // Cada diploma abre no seu primeiro artigo disponível.
  const vistos = new Set();
  const diplomas = [];
  for (const d of artigos) {
    if (vistos.has(d.sigla)) continue;
    vistos.add(d.sigla);
    diplomas.push(d);
  }
  return `<aside class="hoje-lateral" data-regiao="contexto" aria-label="Explorar a lei"><h2>Explorar a lei</h2>
    <p>Use a busca no alto da página ou abra um diploma.</p>
    ${reforco}
    ${unidadesHtml(unidades)}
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
    const u = unidades.find((item) => item.id === s.unidadeId);
    const acao =
      s === db.sessao
        ? btn("voltar", "Retomar " + s.etapa, false)
        : u && !db.sessao?.revisao
          ? btn("ler", "Retomar " + s.etapa, false)
          : "";
    return `<li data-unidade="${html(s.unidadeId ?? "")}"><h3>${html(u?.titulo ?? "Unidade indisponível no acervo atual")}</h3><p>${html(posicao(s, u))}</p>${acao}</li>`;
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

export function descricaoDaFila(filaDoDia) {
  const artigos = filaDoDia.filter((id) => id.includes("@")).length;
  const casos = filaDoDia.filter((id) => id.startsWith("caso:")).length;
  const contrastes = filaDoDia.filter((id) =>
    id.startsWith("contraste:"),
  ).length;
  const perguntas = filaDoDia.length - artigos - casos - contrastes;
  return [
    perguntas && quantidade(perguntas, "pergunta", "perguntas"),
    artigos && quantidade(artigos, "artigo", "artigos"),
    casos && quantidade(casos, "caso integrado", "casos integrados"),
    contrastes && quantidade(contrastes, "contraste", "contrastes"),
  ]
    .filter(Boolean)
    .join(" e ");
}

// Fila do dia: perguntas, artigos, casos e contrastes vencidos, revisados em Revisar.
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
  const ids = new Set(filaDoDia);
  const perguntasDoAcervo = new Set(
    unidades
      .filter((u) => !u.pilotoTematico)
      .flatMap((u) => u.perguntas.map((p) => p.id)),
  );
  const quantas = unidades.filter((u) =>
    u.perguntas.some(
      (p) =>
        ids.has(p.id) && (!u.pilotoTematico || !perguntasDoAcervo.has(p.id)),
    ),
  ).length;
  const temArtigos = filaDoDia.some((id) => id.includes("@"));
  const temCasos = filaDoDia.some((id) => id.startsWith("caso:"));
  const temContrastes = filaDoDia.some((id) => id.startsWith("contraste:"));
  const tiposSemPergunta = [
    temArtigos && "artigos",
    temCasos && "casos integrados",
    temContrastes && "contrastes",
  ].filter(Boolean);
  const subtitulo = quantas
    ? "<p>" +
      quantidade(quantas, "unidade", "unidades") +
      " na revisão de hoje.</p>"
    : tiposSemPergunta.length > 1
      ? `<p>${tiposSemPergunta[0][0].toUpperCase() + tiposSemPergunta[0].slice(1)} e ${tiposSemPergunta.slice(1).join(" e ")} que voltaram hoje.</p>`
      : temContrastes
        ? "<p>Contrastes do mapa que voltaram hoje.</p>"
        : temCasos
          ? "<p>Casos integrados do mapa que voltaram hoje.</p>"
          : "<p>Artigos lidos e avaliados que voltaram hoje.</p>";
  return cartao(
    descricaoDaFila(filaDoDia) + " para revisar agora",
    subtitulo + seguinte,
    btn("revisar", "Iniciar revisões"),
  );
}

function hoje(
  db,
  { catalogo, filaDoDia, proxima, primeiroAcesso, now, degustacao },
) {
  const artigos = artigosAgendados(db, catalogo);
  const unidades = catalogo.unidades;
  const sessoes = sessoesDeEstudo(db);
  const revisao = db.sessao?.revisao;
  const seguinte = proximaRevisao(proxima);
  const trilha = trilhaDoMetodo(db, catalogo, now, filaDoDia.length);
  const retomando =
    !revisao && !filaDoDia.length
      ? sessoes.find(
          (s) => s === db.sessao || unidades.some((u) => u.id === s.unidadeId),
        )
      : undefined;
  // O objeto e o estado do cabeçalho seguem a mesma prioridade do destaque.
  const quando = proxima
    ? "Próximo vencimento em " + data(proxima)
    : "Nenhuma revisão agendada";
  let resumo = { objeto: "Plano do dia", estado: html(quando) };
  // A revisão pendente ou em andamento tem prioridade.
  let destaque = cartaoDeRevisao(db, filaDoDia, unidades, seguinte);
  if (destaque && revisao)
    resumo = {
      objeto: "Revisão em andamento",
      estado: html(
        revisao.etapa === "conclusão" ? "Rodada concluída" : posicao(revisao),
      ),
    };
  else if (destaque)
    resumo = {
      objeto: "Revisão do dia",
      estado: html(descricaoDaFila(filaDoDia) + " na fila de hoje"),
    };
  if (!destaque && retomando) {
    const u = unidades.find((item) => item.id === retomando.unidadeId);
    resumo = {
      objeto: html(u?.titulo ?? "Unidade indisponível no acervo atual"),
      estado: html(posicao(retomando, u)),
    };
    destaque = cartao(
      u?.titulo ?? "Unidade indisponível no acervo atual",
      "<p>" + html(posicao(retomando, u)) + "</p>" + seguinte,
      `<div data-unidade="${html(retomando.unidadeId ?? "")}">${btn(retomando === db.sessao ? "voltar" : "ler", "Continuar de onde parei")}</div>`,
    );
  } else if (!destaque && primeiroAcesso) {
    resumo = { objeto: "Primeiro acesso", estado: "Nenhuma unidade iniciada" };
    destaque =
      cartao(
        "Estude a lei por unidades",
        "<p>Escolha uma unidade para ler a legislação, testar o que lembra e aplicar a regra.</p>",
        btn("Lei", "Escolher minha primeira unidade"),
        true,
      ) +
      degustacaoHtml(
        catalogo.perguntas[0],
        catalogo.dispositivos,
        degustacao ?? { etapa: "pergunta" },
        now,
        amostraInterdiploma(catalogo),
      ) +
      metodo();
  } else if (!destaque) {
    const concluidas = [...unidadesConcluidas(db, unidades)];
    const proximaUnidade = unidades.find((u) => !concluidas.includes(u.id));
    if (concluidas.length) {
      const ultima = unidades.find((u) => u.id === concluidas.at(-1));
      const acaoSecundaria = proximaUnidade
        ? `<button type="button" data-a="selecionar/${html(proximaUnidade.id)}">Ver próxima: ${html(proximaUnidade.titulo)}</button>`
        : btn("Progresso", "Ver progresso", false);
      resumo = {
        objeto: html(
          concluidas.length === 1
            ? "1 unidade concluída"
            : `${concluidas.length} unidades concluídas`,
        ),
        estado: html(quando),
      };
      destaque = cartao(
        ultima ? `Unidade concluída · ${ultima.titulo}` : "Unidade concluída",
        `<p>Todas as seções e casos foram encerrados.${proxima ? "" : " Suas revisões aparecem na fila na data prevista."}</p>` +
          seguinte,
        `<div class="hoje-fechamento-acoes">${btn("Lei", "Escolher nova unidade")}${acaoSecundaria}</div>`,
      );
    } else {
      resumo = {
        objeto: artigos.length ? "Perguntas em dia" : "Tudo em dia",
        estado: html(quando),
      };
      destaque = cartao(
        artigos.length ? "Perguntas em dia" : "Tudo em dia",
        seguinte ||
          (artigos.length
            ? "<p>Nenhuma revisão de pergunta agendada.</p>"
            : "<p>Nenhuma revisão agendada.</p>"),
        btn("Lei", "Escolher nova unidade"),
      );
    }
  }
  const carga = cargaUnificada(db, catalogo, now, 7);
  const reforco = etapaFracaHtml(integracaoPorInstituto(db, catalogo, now));
  return {
    ...resumo,
    trilha,
    ativo: passoAtivo(trilha),
    corpo:
      '<div class="hoje-grade"><div class="hoje-principal" data-regiao="trabalho"><div id="agenda-hoje" class="hoje-principal" data-agenda>' +
      (primeiroAcesso
        ? ""
        : seuDiaHtml(ritmoDeEstudo(db, now), filaDoDia.length)) +
      destaque +
      retomadas(sessoes, db, unidades, retomando) +
      `<section class="hoje-carga" aria-labelledby="titulo-carga" data-agenda><h2 id="titulo-carga">Próximos 7 dias</h2>${cargaEmBarras(carga)}</section>` +
      "</div></div>" +
      lateral(catalogo.artigos, unidadesDoAcervo(db, catalogo, now), reforco) +
      "</div>",
  };
}

// A seleção da Lei chega em `contexto`: consulta, unidade e artigo.
export function lei(db, contexto) {
  const {
    catalogo,
    filaDoDia,
    consulta,
    buscaDoInstituto,
    selecao,
    artigo,
    modo,
    instituto,
    laboratorio,
    lente,
    focoLei,
    oclusaoLei,
    notaStatus,
    retornoLei,
    filtrosDeGrifos,
    etapaDoMapa,
    visaoDoMapa,
    conceitoDoMapa,
    artigoDoConceito,
    artigoEspelhado,
    contrastes,
    integral,
    perfil,
    limiteResultados,
    demonstracao,
    now,
  } = contexto;
  return telaLei(
    db,
    catalogo,
    {
      consulta,
      buscaDoInstituto,
      selecao,
      artigo,
      modo,
      instituto,
      laboratorio,
      lente,
      focoLei,
      oclusaoLei,
      notaStatus,
      retornoLei,
      filtrosDeGrifos,
      etapaDoMapa,
      visaoDoMapa,
      conceitoDoMapa,
      artigoDoConceito,
      artigoEspelhado,
      contrastes,
      integral,
      perfil,
      limiteResultados,
      aRevisar: filaDoDia?.length ?? 0,
    },
    (u) => previa(db, u),
    now,
    demonstracao,
  );
}

export function entrada(db, view, contexto) {
  if (view === "indisponível")
    return (
      '<section class="estado-vazio"><h1>Página indisponível</h1><p>Escolha uma unidade na Lei para continuar.</p>' +
      btn("Lei", "Abrir a Lei") +
      "</section>"
    );
  const { catalogo, demonstracao } = contexto;
  if (!catalogo.unidades.length) {
    return (
      cabecalhoDaPagina(view, { demonstracao }) +
      '<section class="estado-vazio"><h2>Ainda não há unidades conferidas para estudo.</h2><p>Quando houver uma unidade conferida, você poderá iniciar a leitura por aqui.</p>' +
      btn("Progresso", "Consultar progresso") +
      "</section>"
    );
  }
  if (view === "Lei")
    return '<div id="resultados">' + lei(db, contexto) + "</div>";
  const { corpo, ...resumo } = hoje(db, contexto);
  return cabecalhoDaPagina(view, { ...resumo, demonstracao }) + corpo;
}
