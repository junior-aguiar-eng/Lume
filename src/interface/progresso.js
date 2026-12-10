import { indicadores } from "../dominio/indicadores.js";
import { casosIntegrados } from "../dominio/revisao-casos.js";
import { contrastesDoAcervo } from "../dominio/revisao-contrastes.js";
import { filaDeRevisao } from "../dominio/sessao.js";
import { notas } from "../dominio/revisao.js";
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
  artigosLidos,
  dominioPorArtigo,
  motivosDosCasos,
  relerAgora,
} from "../dominio/progresso.js";
import {
  cargaEmBarras,
  desempenhoHtml,
  semanaHtml,
  valeMecumHtml,
} from "./painel.js";
import { motivos as rotulosDosMotivos } from "./fixar-capitulo.js";
import { fundamentos } from "./fundamentos.js";

const porcentagem = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 0,
});

function secao(id, titulo, conteudo, agenda = false) {
  return `<section id="${id}" class="progresso-bloco" aria-labelledby="${id}-titulo"${agenda ? " data-agenda" : ""}><h2 id="${id}-titulo">${titulo}</h2>${conteudo}</section>`;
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

const porcento = (v) => porcentagem.format(v);

// Os quatro indicadores do protótipo (R09): número grande, "de N" e a origem.
function indicador(rotulo, medida, nota) {
  const valor = medida.total
    ? `<strong>${medida.n}</strong> <span>de ${medida.total}</span>`
    : '<strong class="medida-vazia">—</strong>';
  return `<li><span class="indicador-rotulo">${rotulo}</span><p class="indicador-valor">${valor}</p><small>${html(nota)}</small></li>`;
}

function indicadores4(lidos, m, ritmo) {
  const dias = ritmo.dias.filter((d) => d.feito).length;
  const porDiploma = lidos.porDiploma
    .map((g) => g.sigla + " " + g.lidos)
    .join(" · ");
  return `<section id="indicadores" class="progresso-indicadores" aria-labelledby="indicadores-titulo" data-agenda><h2 id="indicadores-titulo" class="oculto">Indicadores</h2><ul>
    ${indicador("Artigos lidos", lidos, porDiploma || "nenhum ainda")}
    ${indicador("Lembrou na revisão", { n: m.revisao.acertos, total: m.revisao.total }, "últimos " + m.revisao.dias + " dias")}
    ${indicador("Casos certos", { n: m.aplicacao.acertos, total: m.aplicacao.total }, "autoavaliação")}
    ${indicador("Dias estudados", { n: dias, total: ritmo.dias.length }, "última semana")}
  </ul></section>`;
}

// Reler agora: os artigos de menor domínio, que abrem direto na Lei.
function blocoReler(alvos) {
  if (!alvos.length) return "";
  const itens = alvos
    .map((a, i) => {
      const motivo =
        i === 0
          ? "menor domínio"
          : a.lapsos
            ? plural(a.lapsos, "esquecimento", "esquecimentos")
            : "domínio de " + porcento(a.dominio);
      return `<li><button type="button" class="reler-item" data-a="artigo/${html(a.d.id)}"><span>${html(a.diploma)}</span><strong>Art. ${html(a.d.artigo)} · ${html(motivo)}</strong><span aria-hidden="true">›</span></button></li>`;
    })
    .join("");
  return `<section id="reler" class="progresso-bloco progresso-reler" aria-labelledby="reler-titulo" data-agenda><h2 id="reler-titulo">Reler agora <small>Menor domínio</small></h2><ul>${itens}</ul></section>`;
}

// Domínio por artigo, por diploma, e as etapas do mapa com as duas leis
// dominadas, quando o instituto tem mapa.
function blocoDominio(grupos, institutos) {
  const corpo = grupos.length
    ? grupos
        .map(
          (g) =>
            `<h3>${html(g.diploma)}</h3><ul class="dominio-lista">${g.artigos
              .map(({ d, dominio }) =>
                dominio === undefined
                  ? `<li><span>Art. ${html(d.artigo)}</span><span class="medida-vazia">novo</span></li>`
                  : `<li><span>Art. ${html(d.artigo)}</span><span class="medida-barra${dominio < 0.7 ? " medida-barra-fraca" : ""}" role="img" aria-label="Art. ${html(d.artigo)}: ${porcento(dominio)}"><span style="width:${Math.round(dominio * 100)}%"></span></span><strong>${porcento(dominio)}</strong></li>`,
              )
              .join("")}</ul>`,
        )
        .join("")
    : "<p>Os artigos aparecem aqui depois da primeira leitura.</p>";
  const etapas = institutos
    .filter((i) => i.total)
    .map(
      (i) =>
        `<p class="dominio-etapas">Etapas com ${html(i.camadas.map((c) => c.sigla).join(" e "))} dominados: <strong>${i.integradas} de ${i.total}</strong></p>`,
    )
    .join("");
  return secao(
    "dominio",
    "Domínio por artigo",
    `<p class="lei-nota">Quanto o sistema estima que você ainda lembra.</p>${corpo}${etapas}`,
    true,
  );
}

// Por que você erra: os motivos escolhidos depois de Errei nos casos.
function blocoMotivos(contagem) {
  const total = contagem.reduce((s, c) => s + c.vezes, 0);
  const vezes = new Map(contagem.map((c) => [c.motivo, c.vezes]));
  const corpo = total
    ? `<h3>Nos casos</h3><ul class="motivos-lista">${rotulosDosMotivos
        .map(([chave, rotulo]) => [rotulo, vezes.get(chave) ?? 0])
        .sort((a, b) => b[1] - a[1])
        .map(
          ([rotulo, n]) =>
            `<li><span>${rotulo}</span><strong>${n}</strong></li>`,
        )
        .join("")}</ul>`
    : "<p>Quando você errar um quesito de caso, o motivo escolhido aparece aqui.</p>";
  return secao("motivos", "Por que você erra", corpo);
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
  const ritmo = ritmoDeEstudo(db, now);
  const grupos = dominioPorArtigo(db, catalogo, now);
  const filaDoDia = filaDeRevisao(
    db,
    perguntas,
    catalogo.dispositivos.values(),
    now,
    casosIntegrados(catalogo),
    contrastesDoAcervo(catalogo),
  );
  const criticos = pontosCriticos(db, catalogo, now);
  const projecao = dataAlvo
    ? projecaoAteDataAlvo(db, catalogo, dataAlvo, now)
    : null;
  const cabecalho = cabecalhoDaPagina("Progresso", {
    objeto: "Seu histórico neste navegador",
    // A cópia fica em Ajustes (R09); o estado lembra quando foi a última.
    estado: copia?.ultima
      ? `Última cópia de segurança em ${data(copia.ultima)}`
      : "Nenhuma cópia de segurança exportada",
    demonstracao,
  });
  const quatorze = `<p class="carga-hoje">hoje: <strong>${filaDoDia.length}</strong></p>${cargaEmBarras(cargaUnificada(db, catalogo, now, 14), true)}${agendamentos(db, perguntas, now)}`;
  return (
    cabecalho +
    `<div class="progresso-grade"><div class="progresso-principal" data-regiao="trabalho">
    ${indicadores4(artigosLidos(db, catalogo), m, ritmo)}
    ${blocoReler(relerAgora(grupos))}
    ${blocoDominio(grupos, integracaoPorInstituto(db, catalogo, now))}
    ${blocoMotivos(motivosDosCasos(db, now))}
    ${secao("semana", "Últimos 7 dias", semanaHtml(ritmo), true)}
    ${secao("carga", "Revisões dos próximos 14 dias", quatorze, true)}
    ${blocoPontosCriticos(criticos, catalogo)}
    ${secao("vade-mecum", "Mapa do vade-mécum", valeMecumHtml(mapaDoValeMecum(db, catalogo, now)))}
    ${secao("desempenho", "Desempenho por tipo de item", desempenhoHtml(desempenhoPorTipo(db)))}
    ${secao("dificuldades", "Dificuldades recentes", dificuldadesRecentes(m.dificuldades, catalogo), true)}</div>
    <div class="progresso-lateral" data-regiao="contexto">${blocoDataAlvo(projecao, dataAlvo)}</div></div>`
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
