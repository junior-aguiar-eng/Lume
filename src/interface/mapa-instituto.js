import {
  etapasDoMapa,
  integracao,
  pontesDoArtigo,
  rotulosDeFuncao,
  rotulosDeNota,
  rotulosDeSituacaoDaEtapa,
} from "../dominio/mapa-instituto.js";
import { estadoDoCaso } from "../dominio/revisao-casos.js";
import { data, html } from "./elementos.js";
import { artigoIntegral } from "./fundamentos.js";
import { etiquetaDeEstado } from "./mapa.js";

// Mapa do instituto CC × CPC (F15): etapas do problema, o direito material
// de um lado e o processual do outro, a ponte no meio e, abaixo, a lei dos
// dois diplomas sem alteração. O texto legal vem do dispositivo cadastrado;
// o mapa só organiza e nunca o reescreve.

const porcento = (v) => Math.round(v * 100) + "%";
const nome = (d) => d.sigla + ", art. " + d.artigo;

function barra(dominio, rotulo) {
  if (dominio === undefined)
    return `<span class="mapa-barra mapa-barra-vazia" role="img" aria-label="${html(rotulo)}: sem domínio medido"><span></span></span>`;
  const fraco = dominio < 0.4 ? " mapa-barra-fraca" : "";
  return `<span class="mapa-barra${fraco}" role="img" aria-label="${html(rotulo)}: domínio de ${porcento(dominio)}"><span style="width:${Math.round(dominio * 100)}%"></span></span>`;
}

function resumoDoLado(lado, sigla) {
  const refs = lado.itens.map((i) => i.ref.replace(/^[A-Z]+, /, ""));
  const texto = refs.length > 3 ? refs.length + " artigos" : refs.join("; ");
  return `<span class="mapa-lado-refs">${html(sigla + ", " + texto)}</span>`;
}

function faixaDaEtapa(e, atual) {
  const diverge = e.notas.length
    ? ` <span class="mapa-etiqueta mapa-etiqueta-conflito">Divergência</span>`
    : "";
  return `<li class="mapa-etapa${atual ? " mapa-etapa-atual" : ""}">
    <div class="mapa-lado mapa-lado-cc">${resumoDoLado(e.cc, "CC")}${barra(e.cc.dominio, "CC")}</div>
    <button type="button" class="mapa-meio" data-a="etapa-mapa/${html(e.etapa.id)}" aria-pressed="${atual}" aria-controls="mapa-detalhe">
      <small>Etapa ${e.n}</small><strong>${html(e.etapa.titulo)}</strong>
      <span class="mapa-etiqueta">${html(rotulosDeFuncao.get(e.etapa.funcao))}</span>${diverge}
      <small class="oculto">${html(rotulosDeSituacaoDaEtapa.get(e.situacao))}</small>
    </button>
    <div class="mapa-lado mapa-lado-cpc">${resumoDoLado(e.cpc, "CPC")}${barra(e.cpc.dominio, "CPC")}</div>
  </li>`;
}

function listaDoLado(lado, sigla, etapaId) {
  const abertos = lado.cadastrados <= 2;
  const itens = lado.itens
    .map((i, k) => {
      if (i.pendente)
        return `<li class="mapa-ref mapa-ref-pendente"><strong>${html(i.ref)}</strong><span>Cadastro pendente de conferência na fonte oficial. O texto ainda não está no Lume.</span></li>`;
      const texto = i.canonico.contexto || i.canonico.texto;
      return `<li class="mapa-ref"><strong>${html(nome(i.d))}</strong> ${etiquetaDeEstado(i.estado)}
        <span>${html(i.papel)}</span>
        <details${abertos ? " open" : ""} data-lei="${html(etapaId + "-" + sigla + "-" + k)}"><summary>Texto da lei</summary>
        <div class="norma-integral">${artigoIntegral(texto)}</div>
        <button type="button" data-a="artigo/${html(i.canonico.id)}" data-lente="texto">Abrir na Lei</button></details></li>`;
    })
    .join("");
  return `<section class="mapa-coluna mapa-coluna-${sigla.toLowerCase()}" aria-label="${html(sigla)} nesta etapa"><h4>${html(sigla)}</h4><ul>${itens}</ul></section>`;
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

function etapaAtual(e) {
  return `<section class="mapa-detalhe" id="mapa-detalhe" aria-labelledby="titulo-etapa">
    <header><h3 id="titulo-etapa" tabindex="-1">Etapa ${e.n} · ${html(e.etapa.titulo)}</h3>
    <p>${html(e.etapa.orientacao)} Texto da lei sem alteração, lado a lado.</p></header>
    <div class="mapa-pares"><div class="mapa-ponte"><span class="mapa-etiqueta">${html(rotulosDeFuncao.get(e.etapa.funcao))}</span><span>${html(e.etapa.ponte)}</span></div>
    ${listaDoLado(e.cc, "CC", e.etapa.id)}${listaDoLado(e.cpc, "CPC", e.etapa.id)}</div>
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
  const escolhas =
    registro && !vencido
      ? `<p class="mapa-caso-status" role="status">Este caso está na fila de Revisar. Próxima revisão: <time datetime="${registro.card.dueAt.toISOString()}">${data(registro.card.dueAt)}</time>.</p>`
      : `<div class="mapa-caso-notas"><button type="button" data-a="caso-mapa/acertei" data-caso="${html(caso.id)}">Acertei tudo</button>
         <button type="button" data-a="caso-mapa/errei" data-caso="${html(caso.id)}">Errei algum</button></div>`;
  return `<aside class="mapa-caso" aria-labelledby="titulo-caso">
    <h3 id="titulo-caso">Caso integrado · CC + CPC</h3>
    <p class="lei-nota">${registro ? "Já está na fila de Revisar." : "Ao avaliar, o caso entra na fila de Revisar."}</p>
    ${fatos}
    <details class="mapa-solucao"><summary>Ver solução</summary>${solucao}${escolhas}</details></aside>`;
}

function aviso(mapa) {
  if (mapa.situacao === "conferido") return "";
  return `<p class="lei-nota mapa-aviso" role="note">Mapa em demonstração: as etapas e as notas aguardam conferência humana, e os dispositivos ainda sem texto estão marcados como pendentes. Não é conteúdo conferido.</p>`;
}

export function mapaDoInstitutoHtml(db, catalogo, mapa, etapaId, now) {
  const etapas = etapasDoMapa(db, catalogo, mapa, now);
  const atual = etapas.find((e) => e.etapa.id === etapaId) ?? etapas[0];
  const { integradas, total } = integracao(etapas);
  return `<section class="lei-instituto" aria-labelledby="titulo-instituto">
    <header><h2 id="titulo-instituto" tabindex="-1">${html(mapa.titulo)}</h2>
    <p class="lei-nota" role="status">${integradas} de ${total} etapas integradas · ${html(mapa.instituto)}</p>${aviso(mapa)}</header>
    <ol class="mapa-etapas" aria-label="Etapas do instituto">${etapas.map((e) => faixaDaEtapa(e, e === atual)).join("")}</ol>
    <p class="lei-nota">A barra fina mostra seu domínio em cada diploma. Em vermelho, abaixo de 40%. Sem barra preenchida, ainda não há medida.</p>
    <div class="mapa-corpo">${etapaAtual(atual)}${casoIntegrado(db, catalogo, mapa, atual, now)}</div></section>`;
}

// Ponte de um artigo, para a margem da Lei: etapa e artigos do outro diploma.
export function marcaDePonte(catalogo, d) {
  const [ponte] = pontesDoArtigo(catalogo, d);
  if (!ponte) return "";
  const alvo = ponte.artigos[0]
    ? nome(ponte.artigos[0])
    : (ponte.pendentes[0] ?? "outro diploma");
  return `<small class="lei-ponte">Ponte · ${html(alvo)}</small>`;
}

// Painel do artigo: a ponte com a etapa e o atalho para o mapa.
export function pontesDoPainel(catalogo, d) {
  const pontes = pontesDoArtigo(catalogo, d);
  if (!pontes.length) return "";
  const itens = pontes
    .map(({ mapa, etapa, artigos, pendentes }) => {
      const outros = [
        ...artigos.map(
          (a) =>
            `<a class="remissao" href="#" data-remissao="${html(a.id)}" aria-haspopup="dialog">${html(nome(a))}</a>`,
        ),
        ...pendentes.map((ref) => `${html(ref)} (cadastro pendente)`),
      ].join(", ");
      return `<li><strong>Etapa · ${html(etapa.titulo)}</strong> <span class="mapa-etiqueta">${html(rotulosDeFuncao.get(etapa.funcao))}</span><br>${outros}
        <button type="button" data-a="etapa-mapa/${html(etapa.id)}" data-lente="instituto" data-mapa="${html(mapa.id)}">Ver no mapa do instituto</button></li>`;
    })
    .join("");
  return `<section aria-labelledby="painel-ponte"><h3 id="painel-ponte">Ponte CC × CPC</h3><ul class="mapa-pontes">${itens}</ul></section>`;
}
