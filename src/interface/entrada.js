import { html, btn, data } from "./elementos.js";
import { perguntaAtual } from "../dominio/sessao.js";
import { capituloDoArtigo, retomadaDoAcervo } from "../dominio/instituto.js";
import { cabecalhoDaPagina } from "./esqueleto.js";
import { degustacaoHtml } from "./degustacao.js";
import { telaLei } from "./tela-lei.js";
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

const icones = {
  revisar: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4h-4" />',
  lei: '<path d="M5 4.5h9.5L19 9v10.5H5zM14 4.5V9h5M8.5 13h7m-7 3h5" />',
  ferramenta:
    '<path d="M5 5h5v5H5zM14 14h5v5h-5zM7.5 10v6.5H14M16.5 14V7.5H10" />',
};

// Uma linha de Hoje (R02): ícone, título, apoio e, à direita, a medida. O
// apoio chega já escapado (pode trazer <time>).
function linha(acao, icone, titulo, apoio, medida = "") {
  return `<li><button type="button" class="hoje-linha" data-a="${html(acao)}">
    <svg class="hoje-icone" aria-hidden="true" viewBox="0 0 24 24">${icones[icone]}</svg>
    <span class="hoje-linha-texto"><span class="hoje-linha-titulo">${html(titulo)}</span><small>${apoio}</small></span>
    ${medida ? `<span class="hoje-linha-medida">${html(medida)}</span>` : ""}<span class="lei-seta" aria-hidden="true">›</span></button></li>`;
}

// Revisão vencida ou em andamento: sempre leva a Revisar.
function linhaDeRevisao(db, filaDoDia, proxima) {
  const revisao = db.sessao?.revisao ? db.sessao : undefined;
  if (revisao) {
    const concluida = revisao.etapa === "conclusão";
    return linha(
      "voltar",
      "revisar",
      concluida ? "Ver resumo da revisão" : "Retomar revisão",
      html(concluida ? "Rodada concluída" : posicao(revisao)),
    );
  }
  if (filaDoDia.length)
    return linha(
      "revisar",
      "revisar",
      "Para revisar",
      html("Venceram: " + descricaoDaFila(filaDoDia)),
      quantidade(filaDoDia.length, "item", "itens"),
    );
  return linha(
    "Revisar",
    "revisar",
    "Para revisar",
    proxima
      ? `Próxima revisão em <time datetime="${proxima.toISOString()}">${data(proxima)}</time>`
      : "Nenhuma revisão agendada",
    "Em dia",
  );
}

// Trecho do caput para o cartão, sem cortar palavra.
function trecho(texto, limite = 150) {
  const corrido = texto.replace(/\s+/g, " ").trim();
  if (corrido.length <= limite) return corrido;
  return corrido.slice(0, corrido.lastIndexOf(" ", limite)) + "…";
}

// "Continuar lendo": a sessão guiada em curso tem prioridade; depois, o artigo
// em que a leitura por instituto parou. Sem nenhum dos dois, não há cartão.
function continuarLendo(db, catalogo) {
  const sessao =
    db.sessao && !db.sessao.revisao
      ? db.sessao
      : sessoesDeEstudo(db).find((s) =>
          catalogo.unidades.some((u) => u.id === s.unidadeId),
        );
  if (sessao) {
    const u = catalogo.unidades.find((item) => item.id === sessao.unidadeId);
    return `<section class="hoje-continuar" aria-labelledby="titulo-continuar" data-unidade="${html(sessao.unidadeId ?? "")}">
      <p class="hoje-rotulo"><span>Continuar lendo</span><span>${html(posicao(sessao, u))}</span></p>
      <h2 id="titulo-continuar">${html(u?.titulo ?? "Unidade indisponível no acervo atual")}</h2>
      ${u ? `<p class="hoje-citacao">${html(u.instituto)}</p>` : ""}
      ${btn(sessao === db.sessao ? "voltar" : "ler", "Continuar de onde parei")}</section>`;
  }
  const retomada = retomadaDoAcervo(db, catalogo);
  const d = retomada?.ponto?.artigo;
  if (!d) return "";
  const { estrutura } = retomada;
  const capitulo = estrutura.completa && capituloDoArtigo(estrutura, d);
  const posicaoNoCapitulo = capitulo
    ? `${capitulo.artigos.findIndex((a) => a.id === d.id) + 1} de ${capitulo.artigos.length}`
    : "";
  const concluido = retomada.ponto.tipo === "concluido";
  return `<section class="hoje-continuar" aria-labelledby="titulo-continuar">
    <p class="hoje-rotulo"><span>${concluido ? "Instituto lido" : "Continuar lendo"}</span>${posicaoNoCapitulo ? `<span>${posicaoNoCapitulo}</span>` : ""}</p>
    <h2 id="titulo-continuar">${html(retomada.instituto.titulo)}</h2>
    <p class="hoje-citacao">${html(d.diploma)} · art. ${html(d.artigo)}</p>
    <p class="hoje-trecho">${html(trecho(d.texto))}</p>
    <button type="button" class="main" data-a="hoje-artigo/${html(d.id)}">${concluido ? "Reler o artigo" : "Voltar ao artigo"}</button></section>`;
}

// Uma ferramenta complementar em destaque (registro de superfícies): o
// primeiro laboratório do acervo, se houver.
function linhaDeFerramenta(catalogo) {
  const lab = catalogo.laboratorios?.[0];
  const instituto =
    lab && catalogo.institutos?.find((i) => i.id === lab.institutoId);
  if (!instituto) return "";
  return linha(
    "hoje-laboratorio/" + lab.id,
    "ferramenta",
    lab.titulo,
    html("Laboratório · " + instituto.titulo),
  );
}

// Hoje (R02, revisão 3.0): continuar lendo, para revisar, escolher o que
// estudar e uma ferramenta. Ritmo e reforço ficam em Progresso.
function hoje(
  db,
  { catalogo, filaDoDia, proxima, primeiroAcesso, now, degustacao },
) {
  const continuar = continuarLendo(db, catalogo);
  const linhas =
    linhaDeRevisao(db, filaDoDia, proxima) +
    linha(
      "hoje-escolher",
      "lei",
      "Escolher o que estudar",
      "Área do direito, depois instituto",
    ) +
    linhaDeFerramenta(catalogo);
  const inicial =
    primeiroAcesso && !continuar
      ? degustacaoHtml(
          catalogo.perguntas[0],
          catalogo.dispositivos,
          degustacao ?? { etapa: "pergunta" },
          now,
          amostraInterdiploma(catalogo),
        )
      : "";
  return {
    objeto: "Estudo diário",
    corpo: `<div class="hoje" id="agenda-hoje" data-agenda data-regiao="trabalho">${continuar}<ul class="hoje-linhas" aria-label="Para onde ir">${linhas}</ul>${inicial}</div>`,
  };
}

// A seleção da Lei chega em `contexto`: consulta, unidade e artigo.
export function lei(db, contexto) {
  const {
    catalogo,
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
