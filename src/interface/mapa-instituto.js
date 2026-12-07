import {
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

// Mapa do instituto (F15, F17c, E04): etapas do problema em Consulta livre,
// camadas normativas lado a lado, pontes e tensões normativas, vínculo opcional
// por unidadeLigadaId e Contraste persistido na fila de Revisar.

const porcento = (v) => Math.round(v * 100) + "%";
const nome = (d) => d.sigla + ", art. " + d.artigo;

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

function notasDaEtapa(e) {
  if (!e.notas.length) return "";
  return e.notas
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
    ${notasDaEtapa(e)}</section>`;
}

function casoIntegrado(db, catalogo, mapa, etapa, now) {
  const caso = mapa.casos.find((c) => c.etapas.includes(etapa.etapa.id));
  if (!caso) return "";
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
  return `<aside class="mapa-caso" data-caso-id="${html(caso.id)}" aria-labelledby="titulo-caso">
    <h3 id="titulo-caso">${html(tituloCaso)}</h3>
    <p class="lei-nota">${registro ? "Já está na fila de Revisar." : "Ao avaliar, o caso entra na fila de Revisar."}</p>
    ${fatos}
    <details class="mapa-solucao" data-solucao-caso="${html(caso.id)}"><summary>Ver solução</summary>${solucao}${escolhas}</details></aside>`;
}

function contrastesDaEtapa(db, catalogo, mapa, etapa, contrastesEstado, now) {
  const lista = (mapa.contrastes ?? []).filter((c) =>
    c.etapas.includes(etapa.etapa.id),
  );
  if (!lista.length) return "";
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
) {
  const etapas = etapasDoMapa(db, catalogo, mapa, now);
  const sugerida = etapaSugerida(etapas);
  const atual =
    etapas.find((e) => e.etapa.id === etapaId) ?? sugerida ?? etapas[0];
  const { integradas, total } = integracao(etapas);
  const praticas = praticasDoMapa(db, mapa, contrastesEstado);
  const resumoPraticas = praticas.total
    ? ` · Práticas: ${praticas.concluidas} de ${praticas.total}`
    : "";
  return `<section class="lei-instituto" aria-labelledby="titulo-instituto">
    <header><div class="mapa-cabecalho"><h2 id="titulo-instituto" tabindex="-1">${html(mapa.titulo)}</h2>
    <span class="mapa-etiqueta mapa-etiqueta-modo">Consulta livre</span></div>
    <p class="lei-nota" role="status">${integradas} de ${total} etapas integradas${resumoPraticas} · ${html(mapa.instituto)}</p>${aviso(mapa)}</header>
    ${conclusaoDoMapa(integradas, total, praticas)}
    <ol class="mapa-etapas" aria-label="Etapas do instituto">${etapas.map((e) => faixaDaEtapa(e, e === atual, e === sugerida)).join("")}</ol>
    <p class="lei-nota">A barra fina mostra seu domínio em cada diploma. Em vermelho, abaixo de 40%. Sem barra preenchida, ainda não há medida.</p>
    <div class="mapa-corpo">${etapaAtual(atual, catalogo, db)}${contrastesDaEtapa(db, catalogo, mapa, atual, contrastesEstado, now)}${casoIntegrado(db, catalogo, mapa, atual, now)}</div></section>`;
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
