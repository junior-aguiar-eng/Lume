import { indicadores } from "../dominio/indicadores.js";
import { casosIntegrados } from "../dominio/revisao-casos.js";
import { contrastesDoAcervo } from "../dominio/revisao-contrastes.js";
import { filaDeRevisao } from "../dominio/sessao.js";
import {
  notas,
  retencaoAlvo,
  retencaoMaxima,
  retencaoMinima,
  retencaoPadrao,
} from "../dominio/revisao.js";
import { html, btn, data } from "./elementos.js";

import { cabecalhoDaPagina } from "./esqueleto.js";
import {
  cargaUnificada,
  desempenhoPorTipo,
  integracaoPorInstituto,
  mapaDoValeMecum,
  pontosCriticos,
  projecaoAteDataAlvo,
  ritmoDeEstudo,
} from "../dominio/painel.js";
import {
  cargaEmBarras,
  desempenhoHtml,
  etapaFracaHtml,
  integracaoHtml,
  seuDiaHtml,
  valeMecumHtml,
} from "./painel.js";
import { fundamentos } from "./fundamentos.js";

const porcentagem = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 0,
});

function secao(id, titulo, conteudo, agenda = false) {
  return `<section id="${id}" class="progresso-bloco" aria-labelledby="${id}-titulo"${agenda ? " data-agenda" : ""}><h2 id="${id}-titulo">${titulo}</h2>${conteudo}</section>`;
}

function medida(acertos, total) {
  return `<p class="medida"><strong>${acertos} de ${total}</strong><span>${porcentagem.format(acertos / total)}</span></p>`;
}

function abrirTema(unidade) {
  return unidade
    ? btn(
        "selecionar/" + unidade.id,
        "Consultar unidade · " + unidade.titulo,
        false,
      )
    : "";
}

function dificuldadesRecentes(itens, catalogo) {
  if (!itens.length)
    return "<p>Nenhuma falha registrada nas perguntas disponíveis nos últimos 30 dias.</p>";
  return (
    '<p>Perguntas com falhas registradas nos últimos 30 dias.</p><ul class="lista-dificuldades">' +
    itens
      .map((item) => {
        const unidade = catalogo.unidades.find((u) => u.id === item.unidadeId);
        return `<li><h3>${html(item.texto)}</h3><p>${item.falhas} ${item.falhas === 1 ? "falha" : "falhas"}</p>
        ${fundamentos(item.fontes, catalogo.dispositivos)}${abrirTema(unidade)}</li>`;
      })
      .join("") +
    "</ul>"
  );
}

function descricaoFila(filaDoDia) {
  if (!filaDoDia?.length) return "";
  const artigos = filaDoDia.filter((id) => id.includes("@")).length;
  const casos = filaDoDia.filter((id) => id.startsWith("caso:")).length;
  const contrastes = filaDoDia.filter((id) =>
    id.startsWith("contraste:"),
  ).length;
  const perguntas = filaDoDia.length - artigos - casos - contrastes;
  const q = (n, um, varios) => n + " " + (n === 1 ? um : varios);
  return [
    perguntas && q(perguntas, "pergunta", "perguntas"),
    artigos && q(artigos, "artigo", "artigos"),
    casos && q(casos, "caso integrado", "casos integrados"),
    contrastes && q(contrastes, "contraste", "contrastes"),
  ]
    .filter(Boolean)
    .join(" e ");
}

export function agendaDeRevisoes(quantidade, proxima, descricao) {
  if (!quantidade && !proxima) return "<p>Ainda não há revisões agendadas.</p>";
  const disponiveis = descricao
    ? descricao + " para revisar agora."
    : quantidade === 1
      ? "1 pergunta para revisar agora."
      : quantidade + " perguntas para revisar agora.";
  return (
    (quantidade ? "<p>" + disponiveis + "</p>" : "<p>Revisões em dia.</p>") +
    (proxima
      ? `<p>Próxima revisão: <time datetime="${proxima.toISOString()}">${data(proxima)}</time>.</p>`
      : "")
  );
}

function cargaDeRevisoes(carga, unificada, descricao) {
  const agenda = agendaDeRevisoes(carga.agora, carga.proximo, descricao);
  return agenda + "<h3>Próximos 14 dias</h3>" + cargaEmBarras(unificada, true);
}

function agendamentos(db, perguntas, now) {
  const cartoes = perguntas.filter((p) => Object.hasOwn(db.cards, p.id));
  if (!cartoes.length) return "";
  return (
    '<details class="agenda-perguntas"><summary>Agendamento por pergunta</summary><ul>' +
    cartoes
      .map((p) => {
        const due = db.cards[p.id].dueAt;
        return `<li>${html(p.texto)}<small>${due <= now ? "Disponível agora" : `<time datetime="${due.toISOString()}">${data(due)}</time>`}</small></li>`;
      })
      .join("") +
    "</ul></details>"
  );
}

const seteDias = 7 * 24 * 60 * 60 * 1000;

function contagem(r) {
  const n = (q, um, varios) => q + " " + (q === 1 ? um : varios);
  return [
    n(r.avaliacoes, "avaliação", "avaliações"),
    n(r.cartoes, "cartão", "cartões"),
    n(r.sessoes, "sessão salva", "sessões salvas"),
    n(r.grifos, "grifo", "grifos"),
  ].join(", ");
}

function confirmarImportacao(pendente) {
  return `<div class="copia-confirmacao" role="group" aria-labelledby="copia-confirmar-titulo">
    <h3 id="copia-confirmar-titulo">Substituir o progresso atual?</h3>
    <p>Cópia de <time datetime="${pendente.exportadaEm.toISOString()}">${data(pendente.exportadaEm)}</time>: ${contagem(pendente.resumo)}.</p>
    <p>Progresso atual neste navegador: ${contagem(pendente.atual)}.</p>
    <p>O progresso atual será trocado pelo da cópia. Exporte-o antes se quiser guardá-lo.</p>
    <div class="acoes-copia">${btn("confirmar-importacao", "Substituir pelo da cópia")}${btn("cancelar-importacao", "Cancelar", false)}</div>
  </div>`;
}

function blocoCopia(copia, now, temHistorico) {
  const ultima = copia.ultima
    ? `<p>Última cópia exportada neste navegador: <time datetime="${copia.ultima.toISOString()}">${data(copia.ultima)}</time>.</p>`
    : "<p>Nenhuma cópia exportada neste navegador.</p>";
  const atrasada =
    temHistorico && (!copia.ultima || now - copia.ultima > seteDias);
  const aviso = atrasada
    ? '<p class="copia-alerta">Exporte uma cópia. O histórico existe só neste navegador e pode ser apagado com os dados do site.</p>'
    : "";
  const persistencia =
    copia.persistencia === "concedida"
      ? "<p>O navegador mantém os dados deste site guardados.</p>"
      : copia.persistencia === "pendente"
        ? "<p>O navegador ainda pode apagar os dados deste site se faltar espaço ou após um período sem uso.</p>" +
          btn("pedir-persistencia", "Pedir para manter os dados", false)
        : "<p>Este navegador não informa se mantém os dados deste site.</p>";
  const mensagem = copia.mensagem
    ? `<p class="${copia.mensagem.erro ? "copia-alerta" : "copia-sucesso"}">${html(copia.mensagem.texto)}</p>`
    : "";
  return secao(
    "copia",
    "Cópia de segurança",
    `<p>Guarde o progresso em um arquivo e restaure-o em outro navegador ou aparelho.</p>
    ${ultima}${aviso}
    <div class="acoes-copia">${btn("exportar-copia", "Exportar cópia")}
    <label class="importar-copia">Importar cópia<input type="file" name="importar-copia" accept="application/json,.json"></label></div>
    <div role="status" data-status-copia>${mensagem}</div>
    ${copia.pendente ? confirmarImportacao(copia.pendente) : ""}
    ${persistencia}`,
  );
}

// Retenção-alvo do FSRS (F16): preferência deste aparelho, fora da cópia.
function blocoRetencao() {
  const alvo = Math.round(retencaoAlvo() * 100);
  const padrao = Math.round(retencaoPadrao * 100);
  return secao(
    "retencao-alvo",
    "Retenção-alvo",
    `<p>Quanto você quer lembrar quando a revisão chegar. Valores maiores trazem as revisões mais cedo e aumentam a carga diária.</p>
    <p class="retencao-controle"><label for="campo-retencao">Retenção-alvo</label>
    <input type="range" id="campo-retencao" name="retencao-alvo" min="${Math.round(retencaoMinima * 100)}" max="${Math.round(retencaoMaxima * 100)}" step="1" value="${alvo}" aria-valuetext="${alvo}%">
    <output for="campo-retencao"><strong>${alvo}%</strong></output></p>
    <p class="lei-nota">Vale para as próximas avaliações. Os cartões já agendados e o histórico não mudam, e cada avaliação guarda os parâmetros com que foi calculada.${alvo === padrao ? " Este é o valor padrão do FSRS." : ""}</p>
    ${alvo === padrao ? "" : btn("retencao-padrao", "Voltar para " + padrao + "%", false)}`,
  );
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// Data-alvo opcional da prova (E07): preferência deste aparelho, fora da cópia.
function blocoDataAlvo(projecao, dataAlvo = "") {
  let corpo =
    '<p class="lei-nota">Informe uma data futura para projetar a carga diária média e listar os cartões cuja retenção cairá abaixo da meta até a prova.</p>';
  if (projecao?.passada) {
    corpo =
      '<p class="copia-alerta">A data informada já passou. Escolha uma data futura para ver a projeção.</p>';
  } else if (projecao) {
    const metaPct = Math.round(projecao.meta * 100) + "%";
    if (!projecao.totalCartoes) {
      corpo = `<p>Faltam <strong>${html(plural(projecao.diasRestantes, "dia", "dias"))}</strong>. Ainda não há cartões agendados para projetar a carga até a prova.</p>`;
    } else {
      const media =
        projecao.cargaDiaria >= 1
          ? projecao.cargaDiaria.toFixed(1).replace(".", ",")
          : projecao.cargaDiaria > 0
            ? "< 1"
            : "0";
      const resumo = `<p>Faltam <strong>${html(plural(projecao.diasRestantes, "dia", "dias"))}</strong> · <strong>${html(plural(projecao.aVencer, "item vence", "itens vencem"))}</strong> até a prova (média de <strong>${media}</strong>/dia).</p>`;
      if (!projecao.emRisco.length) {
        corpo = `${resumo}<p class="lei-nota">Todos os ${projecao.totalCartoes} cartões ativos mantêm retenção estimada igual ou acima de ${metaPct} na data da prova.</p>`;
      } else {
        const visiveis = projecao.emRisco.slice(0, 8);
        const restantes = projecao.emRisco.length - visiveis.length;
        const itens = visiveis
          .map((item) => {
            const ret = Math.round(item.retencaoNaProva * 100) + "%";
            const acao = item.dispositivo
              ? `<button type="button" data-a="artigo/${html(item.dispositivo.id)}" data-lente="texto">Abrir na Lei</button>`
              : "";
            return `<li><span><strong>${html(item.titulo)}</strong><small>Estimativa na prova: ${ret}</small></span>${acao}</li>`;
          })
          .join("");
        corpo = `${resumo}<p class="lei-nota"><strong>${html(plural(projecao.emRisco.length, "cartão", "cartões"))}</strong> cairão abaixo da meta (${metaPct}) até lá:</p>
          <ul class="lista-data-alvo" data-em-risco>${itens}</ul>${restantes ? `<p class="lei-nota">Mais ${html(plural(restantes, "cartão", "cartões"))} abaixo da meta.</p>` : ""}`;
      }
    }
  }
  return secao(
    "data-alvo",
    "Data da prova",
    `<p class="data-alvo-controle"><label for="campo-data-alvo">Data-alvo opcional</label>
    <input type="date" id="campo-data-alvo" name="data-alvo" value="${html(dataAlvo)}"></p>
    ${dataAlvo ? `<div class="acoes-copia">${btn("data-alvo-limpar", "Limpar data", false)}</div>` : ""}
    ${corpo}`,
    true,
  );
}

// Visão e Caderno de Pontos Críticos (E07): perguntas com mais lapsos/falhas,
// artigos de menor estabilidade, casos errados e contrastes errados.
function blocoPontosCriticos(criticos, catalogo) {
  if (!criticos.total) {
    return secao(
      "pontos-criticos",
      "Pontos críticos",
      "<p>Nenhum ponto crítico detectado até agora. Perguntas com lapsos repetidos, artigos de menor estabilidade e casos errados aparecem aqui.</p>",
      true,
    );
  }
  const acoesCaderno = `<div class="acoes-copia" role="group" aria-label="Caderno de pontos críticos">
    ${btn("caderno-criticos/imprimir", "Imprimir caderno de pontos críticos", false)}
    ${btn("caderno-criticos/baixar", "Baixar caderno de pontos críticos", false)}
  </div>`;
  const resumo = `<p><strong>${html(plural(criticos.total, "ponto", "pontos"))}</strong> para reforço dirigido${criticos.totalLeeches ? ` (${html(plural(criticos.totalLeeches, "com lapsos repetidos", "com lapsos repetidos"))})` : ""}.</p>`;
  const blocos = [];
  if (criticos.perguntas.length) {
    const itens = criticos.perguntas
      .slice(0, 6)
      .map((item) => {
        const badge = item.leech
          ? '<span class="etiqueta-critico">Ponto crítico</span> '
          : "";
        const d = catalogo.dispositivos.get(
          item.pergunta.trecho?.fonte ?? item.pergunta.fontes?.[0],
        );
        const acao = d
          ? `<button type="button" data-a="artigo/${html(d.id)}" data-lente="texto">Reler ${html(d.ref)}</button>`
          : abrirTema(item.unidade);
        return `<li><h3>${badge}${html(item.pergunta.texto)}</h3>
          <p class="lei-nota">${html([plural(item.lapses, "lapso", "lapsos"), plural(item.falhas, "falha", "falhas"), item.unidade?.titulo].filter(Boolean).join(" · "))}</p>
          ${acao}</li>`;
      })
      .join("");
    blocos.push(
      `<h3>Perguntas com mais lapsos</h3><ul class="lista-dificuldades">${itens}</ul>`,
    );
  }
  if (criticos.artigos.length) {
    const itens = criticos.artigos
      .slice(0, 6)
      .map((item) => {
        const badge = item.leech
          ? '<span class="etiqueta-critico">Ponto crítico</span> '
          : "";
        return `<li><h3>${badge}${html(item.dispositivo.ref)}</h3>
          <p class="lei-nota">Estabilidade: ${item.estabilidade.toFixed(1).replace(".", ",")} dias${item.lapses ? ` · ${html(plural(item.lapses, "lapso", "lapsos"))}` : ""}</p>
          <button type="button" data-a="artigo/${html(item.dispositivo.id)}" data-lente="texto">Abrir na Lei</button></li>`;
      })
      .join("");
    blocos.push(
      `<h3>Artigos de menor estabilidade</h3><ul class="lista-dificuldades">${itens}</ul>`,
    );
  }
  if (criticos.casos.length) {
    const itens = criticos.casos
      .slice(0, 4)
      .map((item) => {
        const origem = item.unidade?.titulo ?? item.mapa?.titulo ?? "Caso";
        return `<li><h3>${item.leech ? '<span class="etiqueta-critico">Ponto crítico</span> ' : ""}${html(origem)}</h3>
          <p>${html(item.caso.fatos)}</p>
          <p class="lei-nota">${html(plural(item.erros, "erro", "erros"))}${item.lapses ? ` · ${html(plural(item.lapses, "lapso", "lapsos"))}` : ""}</p>
          ${abrirTema(item.unidade)}</li>`;
      })
      .join("");
    blocos.push(
      `<h3>Casos errados</h3><ul class="lista-dificuldades">${itens}</ul>`,
    );
  }
  if (criticos.contrastes.length) {
    const itens = criticos.contrastes
      .slice(0, 4)
      .map((item) => {
        const etapa = item.contraste.etapas?.[0];
        const acao = etapa
          ? `<button type="button" data-a="etapa-mapa/${html(etapa)}" data-lente="instituto">Rever contraste no mapa</button>`
          : "";
        return `<li><h3>${item.leech ? '<span class="etiqueta-critico">Ponto crítico</span> ' : ""}${html(item.contraste.titulo)}</h3>
          <p class="lei-nota">${html([plural(item.lapses, "lapso", "lapsos"), plural(item.falhas, "falha", "falhas")].filter(Boolean).join(" · "))}</p>
          ${acao}</li>`;
      })
      .join("");
    blocos.push(
      `<h3>Contrastes para reforçar</h3><ul class="lista-dificuldades">${itens}</ul>`,
    );
  }
  return secao(
    "pontos-criticos",
    "Pontos críticos",
    resumo + acoesCaderno + blocos.join(""),
    true,
  );
}

// O Progresso termina em ações: o que fazer com o que os números mostram.
function acoes(m) {
  const revisar = m.carga.agora ? btn("revisar", "Iniciar revisões") : "";
  const lei = btn(
    "Lei",
    m.cobertura.total ? "Explorar a Lei" : "Abrir a Lei",
    !revisar,
  );
  return secao(
    "acoes",
    "Próximas ações",
    `<div class="acoes-copia">${revisar}${lei}</div>`,
  );
}

export function painelProgresso(
  db,
  catalogo,
  demonstracao,
  now,
  copia,
  dataAlvo = "",
) {
  const m = indicadores(db, catalogo, now);
  const { perguntas } = catalogo;
  const avaliadas = perguntas.filter((p) =>
    Object.hasOwn(db.cards, p.id),
  ).length;
  const inativas = Object.keys(db.cards).length - avaliadas;
  const cobertura = m.cobertura.total
    ? medida(m.cobertura.concluidas, m.cobertura.total) +
      "<p>Unidades disponíveis concluídas ao menos uma vez em versão compatível.</p>"
    : "<p>Nenhuma unidade disponível para calcular a cobertura.</p>";
  const alcance =
    `<p class="alcance-perguntas">Perguntas já avaliadas no acervo disponível · ${avaliadas} de ${perguntas.length}</p>` +
    (inativas
      ? `<p class="alcance-perguntas">Perguntas com histórico preservado fora do acervo disponível · ${inativas}</p>`
      : "");
  const observar = (p, vazio) =>
    p.total ? medida(p.acertos, p.total) : "<p>" + vazio + "</p>";
  const primeira =
    observar(m.primeira, "Ainda sem primeiras avaliações para calcular.") +
    "<p>Respostas completas entre as primeiras avaliações de cada pergunta.</p>";
  const revisao =
    observar(m.revisao, "Ainda sem revisões suficientes para calcular.") +
    `<p>Acertos autodeclarados na primeira revisão de cada pergunta por dia, nos últimos ${m.revisao.dias} dias. O dia da primeira exposição fica fora do cálculo.</p>`;
  const aplicacao =
    observar(m.aplicacao, "Ainda sem casos avaliados para calcular.") +
    "<p>Casos que você avaliou como corretos entre os casos respondidos.</p>";
  const filaDoDia = filaDeRevisao(
    db,
    perguntas,
    catalogo.dispositivos.values(),
    now,
    casosIntegrados(catalogo),
    contrastesDoAcervo(catalogo),
  );
  const criticos = pontosCriticos(db, catalogo, now);
  const integracao = integracaoPorInstituto(db, catalogo, now);
  const projecao = dataAlvo
    ? projecaoAteDataAlvo(db, catalogo, dataAlvo, now)
    : null;
  const cabecalho = cabecalhoDaPagina("Progresso", {
    objeto: "Seu histórico neste navegador",
    estado: copia?.ultima
      ? `Última cópia de segurança em ${data(copia.ultima)}`
      : "Nenhuma cópia de segurança exportada",
    demonstracao,
  });
  return (
    cabecalho +
    `<div class="progresso-grade"><div class="progresso-principal" data-regiao="trabalho">
    ${seuDiaHtml(ritmoDeEstudo(db, now), filaDoDia.length)}
    ${etapaFracaHtml(integracao)}
    ${secao("cobertura", "Cobertura do acervo", cobertura + alcance)}
    <div class="progresso-memoria">${secao("primeira", "Primeira recordação", primeira)}${secao("revisao", "Recordação em revisão", revisao, true)}</div>
    ${secao("aplicacao", "Aplicação em casos", aplicacao)}
    ${secao("vade-mecum", "Mapa do vade-mécum", valeMecumHtml(mapaDoValeMecum(db, catalogo, now)))}
    ${secao("desempenho", "Desempenho por tipo de item", desempenhoHtml(desempenhoPorTipo(db)))}
    ${secao("integracao", "Integração por instituto", integracaoHtml(integracao))}
    ${blocoPontosCriticos(criticos, catalogo)}
    ${secao("dificuldades", "Dificuldades recentes", dificuldadesRecentes(m.dificuldades, catalogo), true)}
    ${acoes(m)}</div>
    <div class="progresso-lateral" data-regiao="contexto">${copia ? blocoCopia(copia, now, Boolean(db.historico.length || db.casos.length || Object.keys(db.cards).length || Object.keys(db.revisoesArtigos ?? {}).length || (db.grifos?.length ?? 0) || (db.conclusoes?.length ?? 0) || db.sessao || db.pausa || (db.sessoesGuardadas?.length ?? 0))) : ""}${blocoRetencao()}${blocoDataAlvo(projecao, dataAlvo)}${secao("carga", "Carga de revisões", cargaDeRevisoes(m.carga, cargaUnificada(db, catalogo, now, 14), descricaoFila(filaDoDia)) + agendamentos(db, perguntas, now), true)}</div></div>`
  );
}

function unidadeDoEvento(evento, catalogo) {
  return catalogo.unidades.find((u) => u.id === evento.unidadeId);
}

function perguntasParaRetomar(eventos, catalogo) {
  if (!eventos.length) return "";
  const itens = eventos
    .map((evento) => {
      const unidade = unidadeDoEvento(evento, catalogo);
      const pergunta =
        unidade?.revisaoEditorial === evento.revisaoEditorial
          ? unidade?.perguntas.find(
              (p) => p.id === (evento.perguntaId ?? evento.id),
            )
          : undefined;
      const nota = notas.get(evento.registro.rating);
      return `<li><h3>${html(pergunta?.texto ?? "Pergunta indisponível na edição estudada.")}</h3>
      <p>${html(nota)}</p>${fundamentos(pergunta?.fontes, catalogo.dispositivos)}${abrirTema(unidade)}</li>`;
    })
    .join("");
  return secao(
    "perguntas-retomar",
    "Perguntas para retomar",
    '<ul class="lista-dificuldades">' + itens + "</ul>",
  );
}

function casosParaRever(eventos, catalogo) {
  if (!eventos.length) return "";
  const itens = eventos
    .map((evento) => {
      const unidade = unidadeDoEvento(evento, catalogo);
      const mapa =
        !unidade &&
        (catalogo.mapas ?? []).find((m) => m.id === evento.unidadeId);
      const posicao =
        unidade && unidade.revisaoEditorial === evento.revisaoEditorial
          ? unidade.casos.findIndex((c) => c.id === evento.casoId)
          : -1;
      const caso =
        posicao >= 0
          ? unidade.casos[posicao]
          : mapa?.casos.find((c) => c.id === evento.casoId);
      const quesitos = Array.isArray(evento.fundamentacaoEsperada)
        ? evento.fundamentacaoEsperada.filter(
            (q) => typeof q?.texto === "string",
          )
        : (caso?.quesitos ?? []);
      const fundamento = quesitos
        .map(
          (q) =>
            `<li><strong>${html(q.texto)}</strong>${q.resposta ? "<p>" + html(q.resposta) + "</p>" : ""}${fundamentos(q.fontes, catalogo.dispositivos)}</li>`,
        )
        .join("");
      const titulo =
        posicao >= 0
          ? "Caso " + (posicao + 1) + " · " + html(unidade.titulo)
          : mapa
            ? "Caso integrado · " + html(mapa.titulo)
            : "Caso registrado" + (unidade ? " · " + html(unidade.titulo) : "");
      return `<li><h3>${titulo}</h3>
      ${caso ? "<p>" + html(caso.fatos) + "</p>" : ""}
      ${fundamento ? "<details><summary>Conferir fundamentação</summary><ol>" + fundamento + "</ol></details>" : "<p>Sem fundamento identificado no registro.</p>"}
      ${abrirTema(unidade)}</li>`;
    })
    .join("");
  return secao(
    "casos-rever",
    "Casos a rever",
    '<ul class="lista-dificuldades">' + itens + "</ul>",
  );
}

export function resumoDaSessao(db, s, catalogo) {
  const tentativas = db.historico.filter((evento) => evento.sessaoId === s.id);
  const casos = db.casos.filter((evento) => evento.sessaoId === s.id);
  const resultados = [];
  for (const [nota, rotulo] of notas) {
    const total = tentativas.filter(
      (evento) => evento.registro.rating === nota,
    ).length;
    if (total)
      resultados.push(
        `<li><span>${html(rotulo)}</span><strong>${total}</strong></li>`,
      );
  }
  const completos = tentativas.filter((h) => h.registro.rating > 1).length;
  const perguntas = tentativas.length
    ? `<p>Perguntas avaliadas nesta sessão · ${tentativas.length}</p><p>Respostas completas · ${completos} de ${tentativas.length}</p><ul class="notas-sessao">${resultados.join("")}</ul>`
    : casos.length
      ? ""
      : "<p>Nenhuma avaliação de pergunta vinculada a esta sessão.</p>";
  const aplicacao = casos.length
    ? `<p>Casos resolvidos corretamente · ${casos.filter((c) => c.acerto).length} de ${casos.length}</p>`
    : s.resultado
      ? "<p>" + html(s.resultado) + "</p>"
      : "";
  return (
    secao("resultado-sessao", "Resultado desta sessão", perguntas + aplicacao) +
    perguntasParaRetomar(
      tentativas.filter((h) => h.registro.rating <= 2),
      catalogo,
    ) +
    casosParaRever(
      casos.filter((c) => !c.acerto),
      catalogo,
    )
  );
}
