import {
  conceitosDoMapa,
  estadoDoContraste,
  etapasDoMapa,
  etapaSugerida,
  integracao,
  pontesDoArtigo,
  praticasDoMapa,
  rotulosDeFuncao,
  rotulosDeNota,
  rotulosDeRelacao,
  rotulosDeSituacaoDaEtapa,
  tensoesDoArtigo,
  unidadeLigadaDaEtapa,
} from "../dominio/mapa-instituto.js";
import { estadoDoCaso } from "../dominio/revisao-casos.js";
import { estadoDoContrasteSalvo } from "../dominio/revisao-contrastes.js";
import { data, html } from "./elementos.js";
import { artigoIntegral } from "./fundamentos.js";
import { etiquetaDeEstado } from "./mapa.js";

// Mapa do instituto (F15, F17c, E04, E05): Cérebro Conceitual com leitura
// completa dos artigos abaixo, etapas multi-camada em Consulta livre,
// pontes e tensões normativas, vínculo por unidadeLigadaId e Contraste no FSRS.

const porcento = (v) => Math.round(v * 100) + "%";
const nome = (d) => d.sigla + ", art. " + d.artigo;
const chipNome = (d) => d.sigla + " " + d.artigo;

function barra(dominio, rotulo) {
  if (dominio === undefined)
    return `<span class="mapa-barra mapa-barra-vazia" role="img" aria-label="${html(rotulo)}: sem domínio medido"><span></span></span>`;
  const fraco = dominio < 0.4 ? " mapa-barra-fraca" : "";
  return `<span class="mapa-barra${fraco}" role="img" aria-label="${html(rotulo)}: domínio de ${porcento(dominio)}"><span style="width:${Math.round(dominio * 100)}%"></span></span>`;
}

function resumoDoLado(lado, sigla) {
  const refs = lado.itens.map((i) => i.ref.replace(/^[A-Z0-9./-]+, /, ""));
  const texto = refs.length > 3 ? refs.length + " artigos" : refs.join("; ");
  return `<span class="mapa-lado-refs">${html(sigla + ", " + texto)}</span>`;
}

function faixaDaEtapa(e, atual, sugerida) {
  const diverge = e.notas.length
    ? ` <span class="mapa-etiqueta mapa-etiqueta-conflito">Divergência</span>`
    : "";
  const marcaSugerida = sugerida
    ? ` <span class="mapa-etiqueta mapa-etiqueta-sugerida">Sugerida</span>`
    : "";
  const esquerda = e.camadas?.[0] ?? { ...e.cc, sigla: "CC", rotulo: "CC" };
  const direita = e.camadas?.[1] ?? { ...e.cpc, sigla: "CPC", rotulo: "CPC" };
  const extras = e.camadas?.length > 2 ? e.camadas.length - 2 : 0;
  const rotuloEsq = esquerda.sigla ?? esquerda.rotulo;
  const rotuloDir = direita.sigla ?? direita.rotulo;
  return `<li class="mapa-etapa${atual ? " mapa-etapa-atual" : ""}">
    <div class="mapa-lado mapa-lado-${html((esquerda.id ?? "cc").toLowerCase())}">${resumoDoLado(esquerda, rotuloEsq)}${barra(esquerda.dominio, rotuloEsq)}</div>
    <button type="button" class="mapa-meio" data-a="etapa-mapa/${html(e.etapa.id)}" aria-pressed="${atual}" aria-controls="mapa-detalhe"${sugerida ? ' data-sugerida="true"' : ""}>
      <small>Etapa ${e.n}</small><strong>${html(e.etapa.titulo)}</strong>
      <span class="mapa-etiqueta">${html(rotulosDeFuncao.get(e.etapa.funcao))}</span>${marcaSugerida}${diverge}${extras ? ` <span class="mapa-etiqueta">+${extras} ${extras === 1 ? "camada" : "camadas"}</span>` : ""}
      <small class="oculto">${html(rotulosDeSituacaoDaEtapa.get(e.situacao))}</small>
    </button>
    <div class="mapa-lado mapa-lado-${html((direita.id ?? "cpc").toLowerCase())}">${resumoDoLado(direita, rotuloDir)}${barra(direita.dominio, rotuloDir)}</div>
  </li>`;
}

function listaDoLado(lado, sigla, etapaId) {
  const abertos = lado.cadastrados <= 2;
  const itens = lado.itens
    .map((i, k) => {
      if (i.pendente)
        return `<li class="mapa-ref mapa-ref-pendente"><strong>${html(i.ref)}</strong><span>Cadastro pendente de conferência na fonte oficial. O texto ainda não está no Lume.</span></li>`;
      const texto = i.canonico.contexto || i.canonico.texto;
      const tensao =
        i.tensao || i.relacao === "superado-por"
          ? ` <small class="lei-tensao">${html(i.tensao ?? rotulosDeRelacao.get(i.relacao))}</small>`
          : "";
      return `<li class="mapa-ref"><strong>${html(nome(i.d))}</strong> ${etiquetaDeEstado(i.estado)}${tensao}
        <span>${html(i.papel)}</span>
        <details${abertos ? " open" : ""} data-lei="${html(etapaId + "-" + sigla + "-" + k)}"><summary>Texto da lei</summary>
        <div class="norma-integral">${artigoIntegral(texto)}</div>
        <button type="button" data-a="artigo/${html(i.canonico.id)}" data-lente="texto">Abrir na Lei</button></details></li>`;
    })
    .join("");
  return `<section class="mapa-coluna mapa-coluna-${html(sigla.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))}" aria-label="${html(sigla)} nesta etapa"><h4>${html(sigla)}</h4><ul>${itens}</ul></section>`;
}

function notasLista(notas) {
  if (!notas?.length) return "";
  return notas
    .map(
      (n) =>
        `<p class="mapa-nota"><strong>${html(rotulosDeNota.get(n.natureza))}.</strong> ${html(n.texto)} <small>Fonte: ${html(n.fonte)}</small></p>`,
    )
    .join("");
}

function blocoUnidadeLigada(e, catalogo, db) {
  const unidade = unidadeLigadaDaEtapa(e.etapa, catalogo);
  if (!unidade)
    return `<p class="lei-nota mapa-sem-unidade">Esta etapa não possui unidade temática vinculada; consulte os dispositivos abaixo.</p>`;
  const acao = db.sessao?.revisao
    ? `<button type="button" data-a="selecionar/${html(unidade.id)}">Ver unidade na Lei</button>`
    : `<button type="button" data-a="ler" class="main">Estudar unidade →</button>`;
  return `<div class="mapa-unidade-ligada" data-unidade="${html(unidade.id)}">
    <div><small>Unidade temática vinculada</small><strong>${html(unidade.titulo)}</strong></div>
    ${acao}</div>`;
}

function etapaAtual(e, catalogo, db) {
  const colunas = e.camadas?.length
    ? e.camadas
        .map((c) => listaDoLado(c, c.sigla ?? c.rotulo, e.etapa.id))
        .join("")
    : listaDoLado(e.cc, "CC", e.etapa.id) +
      listaDoLado(e.cpc, "CPC", e.etapa.id);
  return `<section class="mapa-detalhe" id="mapa-detalhe" aria-labelledby="titulo-etapa">
    <header><h3 id="titulo-etapa" tabindex="-1">Etapa ${e.n} · ${html(e.etapa.titulo)}</h3>
    <p>${html(e.etapa.orientacao)} Texto da lei sem alteração, lado a lado.</p></header>
    ${blocoUnidadeLigada(e, catalogo, db)}
    <div class="mapa-pares"><div class="mapa-ponte"><span class="mapa-etiqueta">${html(rotulosDeFuncao.get(e.etapa.funcao))}</span><span>${html(e.etapa.ponte)}</span></div>
    ${colunas}</div>
    ${notasLista(e.notas)}</section>`;
}

function renderizarCaso(db, catalogo, caso, now) {
  const registro = estadoDoCaso(db, caso);
  const vencido = registro && registro.card.dueAt <= now;
  const fatos = `<p class="mapa-caso-fatos">${html(caso.fatos)}</p>
    <ol>${caso.quesitos.map((q) => `<li>${html(q.texto)}</li>`).join("")}</ol>`;
  const solucao = caso.quesitos
    .map((q, i) => {
      const fontes = q.fontes
        .map((id) => catalogo.dispositivos.get(id))
        .filter(Boolean)
        .map(
          (d) =>
            `<span class="diploma diploma-${html(d.sigla.toLowerCase())}">${html(nome(d))}</span>`,
        )
        .join(" · ");
      return `<div class="mapa-resposta"><strong>${i + 1}. ${html(q.resposta)}</strong><div>${fontes}</div></div>`;
    })
    .join("");
  const ultimoResultado = registro
    ? `<p class="mapa-caso-ultimo">Último resultado neste caso: <strong>${registro.escolha === "acertei" ? "Acertei tudo" : "Errei algum"}</strong>.</p>`
    : "";
  const escolhas =
    registro && !vencido
      ? `${ultimoResultado}<p class="mapa-caso-status" role="status">Este caso está na fila de Revisar. Próxima revisão: <time datetime="${registro.card.dueAt.toISOString()}">${data(registro.card.dueAt)}</time>.</p>`
      : `${ultimoResultado}<div class="mapa-caso-notas"><button type="button" data-a="caso-mapa/acertei" data-caso="${html(caso.id)}">Acertei tudo</button>
         <button type="button" data-a="caso-mapa/errei" data-caso="${html(caso.id)}">Errei algum</button></div>`;
  const siglasCaso = [
    ...new Set(
      caso.quesitos
        .flatMap((q) => q.fontes)
        .map((id) => catalogo.dispositivos.get(id)?.sigla)
        .filter(Boolean),
    ),
  ];
  const tituloCaso = siglasCaso.length
    ? "Caso integrado · " + siglasCaso.join(" + ")
    : "Caso integrado · CC + CPC";
  return `<aside class="mapa-caso" data-caso-id="${html(caso.id)}" aria-labelledby="titulo-caso-${html(caso.id)}">
    <h3 id="titulo-caso-${html(caso.id)}">${html(tituloCaso)}</h3>
    <p class="lei-nota">${registro ? "Já está na fila de Revisar." : "Ao avaliar, o caso entra na fila de Revisar."}</p>
    ${fatos}
    <details class="mapa-solucao" data-solucao-caso="${html(caso.id)}"><summary>Ver solução</summary>${solucao}${escolhas}</details></aside>`;
}

function casoIntegrado(db, catalogo, mapa, etapa, now, todos = false) {
  const lista = todos
    ? mapa.casos
    : mapa.casos.filter((c) => c.etapas.includes(etapa.etapa.id));
  if (!lista.length)
    return todos
      ? '<p class="lei-nota">Este mapa ainda não possui casos integrados cadastrados.</p>'
      : "";
  return lista.map((c) => renderizarCaso(db, catalogo, c, now)).join("");
}

function contrastesDaEtapa(
  db,
  catalogo,
  mapa,
  etapa,
  contrastesEstado,
  now,
  todos = false,
) {
  const lista = todos
    ? (mapa.contrastes ?? [])
    : (mapa.contrastes ?? []).filter((c) => c.etapas.includes(etapa.etapa.id));
  if (!lista.length)
    return todos
      ? '<p class="lei-nota">Este mapa ainda não possui exercícios de Contraste cadastrados.</p>'
      : "";
  return lista
    .map((c) => {
      const registroSalvo = estadoDoContrasteSalvo(db, c);
      const est = estadoDoContraste(contrastesEstado, c, registroSalvo);
      const ativa =
        c.hipoteses.find((h) => h.id === est.ativa) ?? c.hipoteses[0];
      const dados = est.hipoteses[ativa.id];
      const abas = c.hipoteses
        .map((h) => {
          const feita = est.hipoteses[h.id].conferido;
          return `<button type="button" data-a="contraste/hipotese/${html(c.id)}/${html(h.id)}" aria-pressed="${h.id === ativa.id}">${html(h.rotulo)}${feita ? " ✓" : ""}</button>`;
        })
        .join("");
      let corpo;
      if (!dados.conferido) {
        const opcoes = c.opcoes
          .map(
            (op) =>
              `<button type="button" class="contraste-opcao" data-a="contraste/escolher/${html(c.id)}/${html(ativa.id)}/${html(op.id)}" aria-pressed="${dados.escolha === op.id}">${html(op.rotulo)}</button>`,
          )
          .join("");
        const erro = dados.aviso
          ? `<p class="contraste-erro" role="alert">${html(dados.aviso)}</p>`
          : "";
        corpo = `<p class="contraste-pergunta"><strong>${html(c.pergunta)}</strong></p>
          <div class="contraste-opcoes" role="group" aria-label="Previsões possíveis">${opcoes}</div>
          <label class="contraste-frase"><span>Justificativa em uma frase (opcional)</span>
            <input type="text" data-contraste-frase data-contraste-id="${html(c.id)}" data-hipotese-id="${html(ativa.id)}" value="${html(dados.frase)}" placeholder="Por que esse é o efeito jurídico?"></label>
          ${erro}
          <div class="contraste-acoes"><button type="button" class="main" data-a="contraste/conferir/${html(c.id)}/${html(ativa.id)}">Conferir previsão</button></div>`;
      } else {
        const acertou = dados.escolha === ativa.gabarito;
        const fontes = ativa.fontes
          .map((id) => catalogo.dispositivos.get(id))
          .filter(Boolean)
          .map(
            (d) =>
              `<a class="remissao" href="#" data-remissao="${html(d.id)}" aria-haspopup="dialog">Ler ${html(nome(d))}</a>`,
          )
          .join(" ");
        const proxima = c.hipoteses.find((h) => !est.hipoteses[h.id].conferido);
        corpo = `<div class="contraste-veredito ${acertou ? "contraste-acerto" : "contraste-diferente"}" role="status">
            <strong>${acertou ? "Previsão correta" : "Resultado diferente da sua previsão"}</strong>
            <p>${html(ativa.resultado)}</p>
            <p class="contraste-explicacao">${html(ativa.explicacao)}</p>
            ${ativa.ressalva ? `<p class="contraste-ressalva"><strong>Ressalva:</strong> ${html(ativa.ressalva)}</p>` : ""}
          </div>
          ${fontes ? `<div class="contraste-fontes">${fontes}</div>` : ""}
          <div class="contraste-acoes">
            <button type="button" data-a="contraste/refazer/${html(c.id)}/${html(ativa.id)}">Refazer hipótese</button>
            ${proxima ? `<button type="button" class="main" data-a="contraste/hipotese/${html(c.id)}/${html(proxima.id)}">Testar ${html(proxima.rotulo)} →</button>` : ""}
          </div>`;
      }
      const comparacao = est.todasConferidas
        ? `<section class="contraste-comparacao" aria-label="Quadro comparativo das hipóteses">
            <h4>Comparação das hipóteses</h4>
            <ul>${c.hipoteses
              .map((h) => {
                const refs = h.fontes
                  .map((id) => catalogo.dispositivos.get(id))
                  .filter(Boolean)
                  .map((d) => html(nome(d)))
                  .join(" · ");
                return `<li><strong>${html(h.rotulo)}</strong><p>${html(h.fatoVariavel)}</p><p>${html(h.comparacao ?? h.resultado)}</p>${refs ? `<small>${refs}</small>` : ""}</li>`;
              })
              .join("")}</ul></section>`
        : "";
      const situacao = `${est.conferidas} de ${c.hipoteses.length} hipóteses conferidas${est.jaConcluido ? " · Concluído" : ""}`;
      const agendaStatus = registroSalvo
        ? registroSalvo.card.dueAt <= now
          ? `<p class="mapa-contraste-status" role="status">Este contraste está vencido na fila de Revisar.</p>`
          : `<p class="mapa-contraste-status" role="status">Na fila de Revisar · Próxima revisão: <time datetime="${registroSalvo.card.dueAt.toISOString()}">${data(registroSalvo.card.dueAt)}</time>.</p>`
        : "";
      return `<section class="mapa-contraste" data-contraste="${html(c.id)}" aria-labelledby="titulo-contraste-${html(c.id)}">
        <header><h3 id="titulo-contraste-${html(c.id)}">Contraste · ${html(c.titulo)}</h3>
        <p class="lei-nota" role="status">${situacao}</p>${agendaStatus}</header>
        <p class="mapa-contraste-cenario">${html(c.cenario)}</p>
        <div class="contraste-abas" role="group" aria-label="Hipóteses do contraste">${abas}</div>
        <p class="contraste-fato"><strong>Fato variável:</strong> ${html(ativa.fatoVariavel)}</p>
        ${corpo}${comparacao}</section>`;
    })
    .join("");
}

// Cérebro Conceitual (E05): nós liderados pelo conceito didático, conexões em
// curvas Bézier suaves e abertura completa de todos os artigos do conceito
// selecionado logo abaixo do canvas, sem alteração do texto legal (N11).
function cerebroConceitualHtml(db, conceitos, conceitoAtivo, artigoDestaqueId) {
  if (!conceitos.length) return "";
  const porId = new Map(conceitos.map((c) => [c.conceito.id, c]));
  const ativo = conceitoAtivo ?? conceitos[0];
  const ligadosAoAtivo = new Set([ativo.conceito.id]);
  for (const con of ativo.conexoes) ligadosAoAtivo.add(con.para);
  for (const c of conceitos)
    if (c.conexoes.some((con) => con.para === ativo.conceito.id))
      ligadosAoAtivo.add(c.conceito.id);

  const arestas = conceitos.flatMap((c) =>
    c.conexoes
      .filter((con) => porId.has(con.para))
      .map((con) => ({
        de: c.conceito.id,
        para: con.para,
        rotulo: con.rotulo,
        tipo: con.tipo ?? "complementa",
      })),
  );

  const svgArestas = `<svg class="cerebro-arestas" aria-hidden="true" data-cerebro-arestas>
    <defs><marker id="cerebro-seta" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L8 4 L0 8 z" class="cerebro-seta-forma"/></marker></defs>
    ${arestas
      .map((a) => {
        const emFoco =
          a.de === ativo.conceito.id || a.para === ativo.conceito.id;
        return `<g class="cerebro-aresta${emFoco ? " cerebro-aresta-ativa" : ""}" data-de="${html(a.de)}" data-para="${html(a.para)}" data-tipo="${html(a.tipo)}">
          <path class="cerebro-curva" d="" marker-end="url(#cerebro-seta)"/>
          <rect class="cerebro-rotulo-fundo" rx="6" ry="6" width="0" height="0"/>
          <text class="cerebro-rotulo">${html(a.rotulo)}</text></g>`;
      })
      .join("")}</svg>`;

  const nos = conceitos
    .map((c) => {
      const ehAtivo = c.conceito.id === ativo.conceito.id;
      const ehLigado = ligadosAoAtivo.has(c.conceito.id);
      const tensaoNo = c.itens.find(
        (i) => i.tensao || i.relacao === "superado-por",
      );
      const diplomas = c.diplomas
        .map(
          (s) =>
            `<span class="diploma diploma-${html(s.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))}">${html(s)}</span>`,
        )
        .join("");
      const chips = c.itens
        .map((item) => {
          const selecionado = ehAtivo && artigoDestaqueId === item.canonico.id;
          return `<button type="button" class="cerebro-chip diploma-borda-${html(item.d.sigla.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))}${selecionado ? " cerebro-chip-ativo" : ""}" data-a="conceito-artigo/${html(c.conceito.id)}/${html(item.canonico.id)}" aria-pressed="${selecionado}">${html(chipNome(item.d))}</button>`;
        })
        .join("");
      const ligacoesInline = c.conexoes
        .filter((con) => porId.has(con.para))
        .map(
          (con) =>
            `<li><span class="cerebro-verbo">${html(con.rotulo)}</span> ${html(porId.get(con.para).conceito.titulo)}</li>`,
        )
        .join("");
      return `<li class="cerebro-no${ehAtivo ? " cerebro-no-ativo" : ""}${ehLigado ? " cerebro-no-ligado" : ""}" data-conceito-no="${html(c.conceito.id)}">
        <button type="button" class="cerebro-card-btn" data-a="conceito-mapa/${html(c.conceito.id)}" aria-pressed="${ehAtivo}" aria-controls="cerebro-leitura">
          <span class="cerebro-card-topo">${diplomas}${tensaoNo ? `<small class="lei-tensao">${html(tensaoNo.tensao ?? rotulosDeRelacao.get(tensaoNo.relacao))}</small>` : ""}</span>
          <strong class="cerebro-card-titulo">${html(c.conceito.titulo)}</strong>
          <span class="cerebro-card-resumo">${html(c.conceito.resumo)}</span>
          ${barra(c.dominio, c.conceito.titulo)}
        </button>
        <div class="cerebro-chips" role="group" aria-label="Artigos de ${html(c.conceito.titulo)}">${chips}</div>
        ${ligacoesInline ? `<ul class="cerebro-ligacoes-texto" aria-label="Conexões de ${html(c.conceito.titulo)}">${ligacoesInline}</ul>` : ""}
      </li>`;
    })
    .join("");

  const acaoUnidade = ativo.unidade
    ? db.sessao?.revisao
      ? `<div class="cerebro-unidade-acao" data-unidade="${html(ativo.unidade.id)}"><button type="button" data-a="selecionar/${html(ativo.unidade.id)}">Ver unidade na Lei</button></div>`
      : `<div class="cerebro-unidade-acao" data-unidade="${html(ativo.unidade.id)}"><button type="button" data-a="ler" class="main">Estudar unidade · ${html(ativo.unidade.titulo)} →</button></div>`
    : "";

  const artigosCompletos = ativo.itens
    .map((item) => {
      const destaque = artigoDestaqueId === item.canonico.id;
      const texto = item.canonico.contexto || item.canonico.texto;
      const tensao =
        item.tensao || item.relacao === "superado-por"
          ? ` <small class="lei-tensao">${html(item.tensao ?? rotulosDeRelacao.get(item.relacao))}</small>`
          : "";
      return `<article class="cerebro-artigo${destaque ? " cerebro-artigo-destaque" : ""}" data-conceito-artigo-card="${html(item.canonico.id)}"${destaque ? ' data-artigo-destaque="true"' : ""}>
        <header class="cerebro-artigo-topo">
          <div class="cerebro-artigo-id">
            <span class="diploma diploma-${html(item.d.sigla.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))}">${html(item.d.sigla)}</span>
            <h4>${html(nome(item.d))}</h4>
            ${etiquetaDeEstado(item.estado)}${tensao}
          </div>
          ${item.papel ? `<p class="cerebro-artigo-papel">${html(item.papel)}</p>` : ""}
        </header>
        <div class="norma-integral">${artigoIntegral(texto)}</div>
        <footer class="cerebro-artigo-acoes">
          <button type="button" data-a="artigo/${html(item.canonico.id)}" data-lente="texto">Abrir na Lei</button>
          <button type="button" data-a="espelhar/${html(item.canonico.id)}">Comparar lado a lado</button>
        </footer>
      </article>`;
    })
    .join("");

  return `<section class="cerebro" aria-labelledby="titulo-cerebro">
    <div class="cerebro-intro">
      <div><h3 id="titulo-cerebro">Mapa conceitual do instituto</h3>
      <p class="lei-nota">Selecione um conceito ou um chip de artigo para abrir todos os dispositivos completos logo abaixo.</p></div>
    </div>
    <div class="cerebro-canvas" data-cerebro-canvas data-ativo="${html(ativo.conceito.id)}">
      ${svgArestas}
      <ul class="cerebro-grade">${nos}</ul>
    </div>
    <section class="cerebro-leitura" id="cerebro-leitura" data-conceito-atual="${html(ativo.conceito.id)}" aria-labelledby="titulo-cerebro-leitura">
      <header class="cerebro-leitura-topo">
        <div>
          <p class="cerebro-leitura-eyebrow">${ativo.itens.length} ${ativo.itens.length === 1 ? "artigo completo" : "artigos completos"} · ${html(ativo.diplomas.join(" + "))}</p>
          <h3 id="titulo-cerebro-leitura" tabindex="-1">${html(ativo.conceito.titulo)}</h3>
          <p class="lei-nota">${html(ativo.conceito.resumo)}</p>
        </div>
        ${acaoUnidade}
      </header>
      <div class="cerebro-artigos">${artigosCompletos}</div>
      ${notasLista(ativo.notas)}
    </section>
  </section>`;
}

const visoesDoInstituto = [
  ["conceitos", "Mapa conceitual"],
  ["etapas", "Por etapas"],
  ["contraste", "Contraste"],
  ["caso", "Caso integrado"],
];

function seletorDeVisoes(visao) {
  return `<div class="mapa-visoes" role="group" aria-label="Visões do mapa do instituto">${visoesDoInstituto
    .map(
      ([id, rotulo]) =>
        `<button type="button" data-a="mapa-visao/${id}" aria-pressed="${visao === id}">${rotulo}</button>`,
    )
    .join("")}</div>`;
}

function conclusaoDoMapa(integradas, total, praticas) {
  if (!total || integradas < total) return "";
  return `<section class="mapa-conclusao" data-mapa-conclusao role="status">
    <div><strong>Instituto integrado · ${integradas} de ${total} etapas concluídas</strong>
    ${praticas.total ? `<p>Práticas concluídas: ${praticas.concluidas} de ${praticas.total}.</p>` : ""}</div>
    <div class="mapa-conclusao-acoes"><button type="button" data-a="Revisar" class="main">Ir para Revisar</button>
    <button type="button" data-a="Hoje">Voltar para Hoje</button></div></section>`;
}

function aviso(mapa) {
  if (mapa.situacao === "conferido") return "";
  return `<p class="lei-nota mapa-aviso" role="note">Mapa em demonstração: as etapas e as notas aguardam conferência humana, e os dispositivos ainda sem texto estão marcados como pendentes. Não é conteúdo conferido.</p>`;
}

export function mapaDoInstitutoHtml(
  db,
  catalogo,
  mapa,
  etapaId,
  now,
  contrastesEstado = {},
  { visao = "conceitos", conceitoId, artigoConceitoId } = {},
) {
  const etapas = etapasDoMapa(db, catalogo, mapa, now);
  const sugerida = etapaSugerida(etapas);
  const atual =
    etapas.find((e) => e.etapa.id === etapaId) ?? sugerida ?? etapas[0];
  const conceitos = conceitosDoMapa(db, catalogo, mapa, now);
  const conceitoAtivo =
    conceitos.find((c) => c.conceito.id === conceitoId) ??
    conceitos.find((c) => c.conceito.etapaId === atual?.etapa.id) ??
    conceitos[0];
  const { integradas, total } = integracao(etapas);
  const praticas = praticasDoMapa(db, mapa, contrastesEstado);
  const resumoPraticas = praticas.total
    ? ` · Práticas: ${praticas.concluidas} de ${praticas.total}`
    : "";
  const visaoEfetiva = visoesDoInstituto.some(([id]) => id === visao)
    ? visao
    : "conceitos";

  const blocoCerebro =
    visaoEfetiva === "conceitos"
      ? cerebroConceitualHtml(db, conceitos, conceitoAtivo, artigoConceitoId)
      : "";
  const blocoEtapas =
    visaoEfetiva === "conceitos" || visaoEfetiva === "etapas"
      ? `<section class="mapa-secao-etapas" aria-labelledby="titulo-etapas-mapa">
          <h3 id="titulo-etapas-mapa" class="mapa-subtitulo">Jornada por etapas</h3>
          <ol class="mapa-etapas" aria-label="Etapas do instituto">${etapas.map((e) => faixaDaEtapa(e, e === atual, e === sugerida)).join("")}</ol>
          <p class="lei-nota">A barra fina mostra seu domínio em cada diploma. Em vermelho, abaixo de 40%. Sem barra preenchida, ainda não há medida.</p>
          <div class="mapa-corpo">${etapaAtual(atual, catalogo, db)}${visaoEfetiva === "conceitos" ? contrastesDaEtapa(db, catalogo, mapa, atual, contrastesEstado, now) + casoIntegrado(db, catalogo, mapa, atual, now) : ""}</div>
        </section>`
      : "";
  const blocoContraste =
    visaoEfetiva === "contraste"
      ? `<div class="mapa-corpo">${contrastesDaEtapa(db, catalogo, mapa, atual, contrastesEstado, now, true)}</div>`
      : "";
  const blocoCaso =
    visaoEfetiva === "caso"
      ? `<div class="mapa-corpo">${casoIntegrado(db, catalogo, mapa, atual, now, true)}</div>`
      : "";

  const acoesCaderno = `<div class="acoes-unidade mapa-caderno-acoes" role="group" aria-label="Caderno do microecossistema"><button type="button" data-a="caderno-mapa/imprimir" data-item="${html(mapa.id)}">Imprimir caderno do mapa</button><button type="button" data-a="caderno-mapa/baixar" data-item="${html(mapa.id)}">Baixar caderno do mapa</button></div>`;

  return `<section class="lei-instituto" aria-labelledby="titulo-instituto">
    <header><div class="mapa-cabecalho"><h2 id="titulo-instituto" tabindex="-1">${html(mapa.titulo)}</h2>
    <span class="mapa-etiqueta mapa-etiqueta-modo">Consulta livre</span></div>
    <p class="lei-nota" role="status">${integradas} de ${total} etapas integradas${resumoPraticas} · ${html(mapa.instituto)}</p>${aviso(mapa)}
    <div class="mapa-controles-topo">${seletorDeVisoes(visaoEfetiva)}${acoesCaderno}</div></header>
    ${conclusaoDoMapa(integradas, total, praticas)}
    ${blocoCerebro}${blocoEtapas}${blocoContraste}${blocoCaso}</section>`;
}

// Calcula curvas Bézier cúbicas entre os cards do Cérebro Conceitual usando
// suas caixas reais na tela, evitando que setas atravessem o texto dos cards.
export function desenharArestasCerebro(raiz) {
  const canvas = raiz?.querySelector?.("[data-cerebro-canvas]");
  const svg = canvas?.querySelector?.("[data-cerebro-arestas]");
  if (!canvas || !svg) return;
  const base = canvas.getBoundingClientRect();
  if (!base.width || !base.height) return;
  svg.setAttribute(
    "viewBox",
    `0 0 ${Math.round(base.width)} ${Math.round(base.height)}`,
  );
  const caixas = new Map();
  for (const no of canvas.querySelectorAll("[data-conceito-no]")) {
    const r = no.getBoundingClientRect();
    caixas.set(no.dataset.conceitoNo, {
      esq: r.left - base.left,
      dir: r.right - base.left,
      topo: r.top - base.top,
      base: r.bottom - base.top,
      cx: r.left - base.left + r.width / 2,
      cy: r.top - base.top + r.height / 2,
    });
  }
  const pares = new Map();
  for (const g of svg.querySelectorAll(".cerebro-aresta")) {
    const a = caixas.get(g.dataset.de);
    const b = caixas.get(g.dataset.para);
    if (!a || !b) continue;
    const chavePar = [g.dataset.de, g.dataset.para].sort().join("|");
    const indicePar = pares.get(chavePar) ?? 0;
    pares.set(chavePar, indicePar + 1);
    const desloca = indicePar === 0 ? 0 : 18;
    const mesmaLinha = Math.abs(a.cy - b.cy) < 60;
    let x1, y1, x2, y2, cx1, cy1, cx2, cy2, mx, my;
    if (mesmaLinha) {
      const indoDireita = b.cx >= a.cx;
      x1 = indoDireita ? a.dir : a.esq;
      x2 = indoDireita ? b.esq : b.dir;
      y1 = a.cy + (desloca ? -desloca : 0);
      y2 = b.cy + (desloca ? -desloca : 0);
      const dx = Math.max(24, Math.abs(x2 - x1) * 0.45);
      cx1 = indoDireita ? x1 + dx : x1 - dx;
      cy1 = y1 + (desloca ? desloca * 1.4 : 0);
      cx2 = indoDireita ? x2 - dx : x2 + dx;
      cy2 = y2 + (desloca ? desloca * 1.4 : 0);
      mx = (x1 + x2) / 2;
      my = (y1 + y2) / 2 + (desloca ? desloca * 0.9 : -8);
    } else {
      const indoBaixo = b.cy >= a.cy;
      x1 = a.cx + (desloca ? desloca : 0);
      x2 = b.cx + (desloca ? desloca : 0);
      y1 = indoBaixo ? a.base : a.topo;
      y2 = indoBaixo ? b.topo : b.base;
      const dy = Math.max(28, Math.abs(y2 - y1) * 0.5);
      cx1 = x1;
      cy1 = indoBaixo ? y1 + dy : y1 - dy;
      cx2 = x2;
      cy2 = indoBaixo ? y2 - dy : y2 + dy;
      mx = (x1 + x2) / 2;
      my = (y1 + y2) / 2;
    }
    const curva = g.querySelector(".cerebro-curva");
    curva?.setAttribute(
      "d",
      `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    );
    const rotulo = g.querySelector(".cerebro-rotulo");
    const fundo = g.querySelector(".cerebro-rotulo-fundo");
    if (rotulo && fundo) {
      rotulo.setAttribute("x", mx.toFixed(1));
      rotulo.setAttribute("y", (my + 3).toFixed(1));
      const caixaTexto = rotulo.getBBox?.();
      if (caixaTexto && caixaTexto.width) {
        fundo.setAttribute("x", (caixaTexto.x - 6).toFixed(1));
        fundo.setAttribute("y", (caixaTexto.y - 2).toFixed(1));
        fundo.setAttribute("width", (caixaTexto.width + 12).toFixed(1));
        fundo.setAttribute("height", (caixaTexto.height + 4).toFixed(1));
      }
    }
  }
}

// Dimming interativo ao passar o mouse ou focar cards no Cérebro Conceitual,
// mais recálculo de curvas Bézier ao redimensionar a janela.
export function instalarCerebroConceitual(main) {
  function aplicarFoco(canvas, id) {
    if (!canvas) return;
    if (!id) {
      delete canvas.dataset.hoverConceito;
      for (const el of canvas.querySelectorAll(".cerebro-em-foco"))
        el.classList.remove("cerebro-em-foco");
      return;
    }
    canvas.dataset.hoverConceito = id;
    const ligados = new Set([id]);
    for (const aresta of canvas.querySelectorAll(".cerebro-aresta")) {
      const ligada = aresta.dataset.de === id || aresta.dataset.para === id;
      aresta.classList.toggle("cerebro-em-foco", ligada);
      if (ligada) {
        ligados.add(aresta.dataset.de);
        ligados.add(aresta.dataset.para);
      }
    }
    for (const no of canvas.querySelectorAll("[data-conceito-no]"))
      no.classList.toggle(
        "cerebro-em-foco",
        ligados.has(no.dataset.conceitoNo),
      );
  }

  main.addEventListener("mouseover", (e) => {
    const no = e.target.closest?.("[data-conceito-no]");
    if (!no) return;
    aplicarFoco(no.closest("[data-cerebro-canvas]"), no.dataset.conceitoNo);
  });
  main.addEventListener("mouseout", (e) => {
    const canvas = e.target.closest?.("[data-cerebro-canvas]");
    if (!canvas) return;
    if (!e.relatedTarget || !canvas.contains(e.relatedTarget))
      aplicarFoco(canvas, undefined);
  });
  main.addEventListener("focusin", (e) => {
    const no = e.target.closest?.("[data-conceito-no]");
    if (no)
      aplicarFoco(no.closest("[data-cerebro-canvas]"), no.dataset.conceitoNo);
  });
  main.addEventListener("focusout", (e) => {
    const canvas = e.target.closest?.("[data-cerebro-canvas]");
    if (!canvas) return;
    if (!e.relatedTarget || !canvas.contains(e.relatedTarget))
      aplicarFoco(canvas, undefined);
  });
  globalThis.addEventListener("resize", () => desenharArestasCerebro(main));
}

// Ponte e eventual tensão normativa de um artigo, para a margem da Lei.
export function marcaDePonte(catalogo, d) {
  const [ponte] = pontesDoArtigo(catalogo, d);
  if (!ponte) return "";
  const alvo = ponte.artigos[0]
    ? nome(ponte.artigos[0])
    : (ponte.pendentes[0] ?? "outro diploma");
  const [tensao] = tensoesDoArtigo(catalogo, d);
  const marcaTensao = tensao
    ? ` <small class="lei-tensao">${html(tensao.rotulo)}</small>`
    : "";
  return `<small class="lei-ponte">Ponte · ${html(alvo)}</small>${marcaTensao}`;
}

// Painel do artigo: a ponte com a etapa, tensão normativa e atalho para o mapa.
export function pontesDoPainel(catalogo, d) {
  const pontes = pontesDoArtigo(catalogo, d);
  if (!pontes.length) return "";
  const multiCamada = pontes.some((p) => p.mapa.camadas?.length > 2);
  const titulo = multiCamada ? "Pontes no mapa" : "Ponte CC × CPC";
  const itens = pontes
    .map(({ mapa, etapa, artigos, pendentes, relacao, tensao }) => {
      const outros = [
        ...artigos.map(
          (a) =>
            `<a class="remissao" href="#" data-remissao="${html(a.id)}" aria-haspopup="dialog">${html(nome(a))}</a>`,
        ),
        ...pendentes.map((ref) => `${html(ref)} (cadastro pendente)`),
      ].join(", ");
      const marcaTensao =
        tensao || relacao === "superado-por"
          ? ` <span class="mapa-etiqueta mapa-etiqueta-conflito">${html(tensao ?? rotulosDeRelacao.get(relacao))}</span>`
          : "";
      return `<li><strong>Etapa · ${html(etapa.titulo)}</strong> <span class="mapa-etiqueta">${html(rotulosDeFuncao.get(etapa.funcao))}</span>${marcaTensao}<br>${outros}
        <button type="button" data-a="etapa-mapa/${html(etapa.id)}" data-lente="instituto" data-mapa="${html(mapa.id)}">Ver no mapa do instituto</button></li>`;
    })
    .join("");
  return `<section aria-labelledby="painel-ponte"><h3 id="painel-ponte">${html(titulo)}</h3><ul class="mapa-pontes">${itens}</ul></section>`;
}
