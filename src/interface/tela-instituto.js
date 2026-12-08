import {
  areasDoAcervo,
  capituloDoArtigo,
  estruturaDoInstituto,
  progressoDe,
  retomadaDoAcervo,
  pontoDeRetomada,
  vizinhosNoInstituto,
} from "../dominio/instituto.js";
import { avaliacaoArtigo } from "./avaliacao-artigo.js";
import { html } from "./elementos.js";

// Lei por instituto (E16, D31): área → instituto → capítulo → artigo. Estas
// funções só desenham; o que é estudado e a ordem vêm de dominio/instituto.js.

const artigos = (n, total) =>
  `${n} de ${total} ${total === 1 ? "artigo estudado" : "artigos estudados"}`;
const faixa = (lista) =>
  lista.length === 1
    ? "art. " + lista[0].artigo
    : `arts. ${lista[0].artigo} a ${lista.at(-1).artigo}`;

// "n de N" só aparece com o código carregado: antes disso a contagem sairia
// curta e enganaria o estudante.
function contagem(db, estrutura, lista) {
  if (!estrutura.completa) return "Carregando o texto do código…";
  const { n, total } = progressoDe(db, lista);
  return artigos(n, total);
}

function progresso(db, estrutura, lista) {
  if (!estrutura.completa) return "";
  const { n, total } = progressoDe(db, lista);
  return `<progress class="lei-progresso" max="${total}" value="${n}" aria-hidden="true"></progress>`;
}

export function institutoEscolhido(catalogo, id) {
  return (catalogo.institutos ?? []).find((i) => i.id === id);
}

function rotuloDoPonto(ponto) {
  if (!ponto) return "";
  if (ponto.tipo === "comecar")
    return "Começar pelo art. " + ponto.artigo.artigo;
  if (ponto.tipo === "continuar")
    return "Continuar de onde parei · art. " + ponto.artigo.artigo;
  return "Reler desde o início";
}

function botaoContinuar(instituto, ponto) {
  if (!ponto) return "";
  const alvo = ponto.tipo === "concluido" ? undefined : ponto.artigo;
  return `<button type="button" class="lei-continuar" data-a="instituto-continuar/${html(instituto.id)}"${alvo ? "" : " data-reler"}>${html(rotuloDoPonto(ponto))}</button>`;
}

// Coluna da esquerda: as áreas e seus institutos, sempre à mão.
export function estruturaPorInstituto(catalogo, institutoId) {
  const areas = areasDoAcervo(catalogo)
    .map(({ ramo, institutos }) => {
      const itens = institutos
        .map(
          (i) =>
            `<li><button type="button" data-a="instituto/${html(i.id)}" aria-pressed="${i.id === institutoId}"><span class="lei-cap-titulo">${html(i.titulo)}</span><small>${html(i.tronco.sigla)}, arts. ${html(i.tronco.de)} a ${html(i.tronco.ate)}</small></button></li>`,
        )
        .join("");
      return `<h3>${html(ramo)}</h3><ul class="lei-temas">${itens}</ul>`;
    })
    .join("");
  return `<h2>Áreas e institutos</h2>
    <p class="lei-ajuda">Escolha o instituto e siga pelos capítulos, artigo a artigo.</p>
    ${areas || "<p>Nenhum instituto cadastrado no acervo.</p>"}`;
}

// Escolha: as áreas do acervo, o instituto de cada uma e o ponto de retomada.
export function escolhaDoInstituto(db, catalogo) {
  const retomada = retomadaDoAcervo(db, catalogo);
  const continuar =
    retomada?.ponto && retomada.ponto.tipo !== "concluido"
      ? `<div class="lei-retomada">
          <p><strong>${html(retomada.instituto.titulo)}</strong> · ${html(retomada.instituto.ramo)}</p>
          ${botaoContinuar(retomada.instituto, retomada.ponto)}</div>`
      : "";
  const areas = areasDoAcervo(catalogo)
    .map(({ ramo, institutos }) => {
      const cartoes = institutos
        .map((i) => {
          const estrutura = estruturaDoInstituto(catalogo, i);
          return `<li><button type="button" class="lei-instituto-cartao" data-a="instituto/${html(i.id)}">
            <span class="lei-cap-titulo">${html(i.titulo)}</span>
            <small>${html(i.tronco.sigla)}, arts. ${html(i.tronco.de)} a ${html(i.tronco.ate)}</small>
            <small data-instituto-contagem>${html(contagem(db, estrutura, estrutura.artigos))}</small></button></li>`;
        })
        .join("");
      return `<section aria-label="${html(ramo)}"><h3>${html(ramo)}</h3><ul class="lei-institutos">${cartoes}</ul></section>`;
    })
    .join("");
  return `<section class="lei-escolha" aria-labelledby="titulo-escolha">
    <h2 id="titulo-escolha" tabindex="-1">O que você vai estudar?</h2>
    <p class="lei-caminho">Área › instituto › capítulo › artigo</p>
    ${continuar}${areas || "<p>Nenhum instituto cadastrado no acervo.</p>"}</section>`;
}

// Instituto: títulos e capítulos do código, cada um com "n de N".
export function visaoDoInstituto(db, catalogo, instituto, aviso) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const ponto = estrutura.completa && pontoDeRetomada(db, estrutura);
  const itens = estrutura.capitulos
    .map((c) => {
      const cabecalhos = c.cabecalhos
        .map(
          (h) =>
            `<li class="lei-livro lei-nivel-${h.nivel}" role="presentation"><h3>${html(h.rotulo)}</h3></li>`,
        )
        .join("");
      return `${cabecalhos}<li><button type="button" data-a="artigo/${html(c.id)}">
        <small>${html(c.rotulo)}</small>
        <span class="lei-cap-titulo">${html(c.titulo)}</span>
        <small>${html(faixa(c.artigos))} · <span data-capitulo-contagem>${html(contagem(db, estrutura, c.artigos))}</span></small>${progresso(db, estrutura, c.artigos)}</button></li>`;
    })
    .join("");
  return `<section class="lei-instituto" aria-labelledby="titulo-instituto">
    <p class="lei-caminho"><button type="button" class="lei-voltar" data-a="instituto-voltar">← Áreas e institutos</button> ${html(instituto.ramo)} › ${html(instituto.titulo)}</p>
    <h2 id="titulo-instituto" tabindex="-1">${html(instituto.titulo)}</h2>
    ${aviso ? `<p class="lei-nota" role="status" data-aviso-instituto>${html(aviso)}</p>` : ""}
    <p class="lei-instituto-resumo">${html(instituto.tronco.sigla)}, arts. ${html(instituto.tronco.de)} a ${html(instituto.tronco.ate)} · <strong data-instituto-contagem>${html(contagem(db, estrutura, estrutura.artigos))}</strong></p>
    ${progresso(db, estrutura, estrutura.artigos)}
    ${ponto ? botaoContinuar(instituto, ponto) : ""}
    <ol class="lei-capitulos lei-instituto-capitulos">${itens}</ol></section>`;
}

// Barra do capítulo aberto: caminho, "n de N" e volta ao instituto.
export function barraDoCapitulo(db, catalogo, instituto, d, aviso) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const capitulo = capituloDoArtigo(estrutura, d);
  if (!capitulo) return "";
  return `<div class="lei-capitulo-barra" data-capitulo-barra>
    <p class="lei-caminho"><button type="button" class="lei-voltar" data-a="instituto-voltar-capitulos">← ${html(instituto.titulo)}</button> ${html(capitulo.rotulo)} · ${html(faixa(capitulo.artigos))}</p>
    ${aviso ? `<p class="lei-nota" role="status" data-aviso-instituto>${html(aviso)}</p>` : ""}
    <p class="lei-capitulo-contagem" data-capitulo-contagem>${html(contagem(db, estrutura, capitulo.artigos))}</p>
    ${progresso(db, estrutura, capitulo.artigos)}</div>`;
}

// Alto do painel: onde o estudante está e como seguir. "Entendi, próximo" e
// "Preciso revisar" gravam a leitura e passam ao artigo seguinte do instituto.
export function passoDoArtigo(db, catalogo, instituto, d, now) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const capitulo = capituloDoArtigo(estrutura, d);
  if (!capitulo) return "";
  const { anterior, seguinte } = vizinhosNoInstituto(estrutura, d);
  const posicao = capitulo.artigos.findIndex((a) => a.id === d.id) + 1;
  const ultimo = !seguinte;
  const destino = ultimo
    ? "Último artigo do instituto."
    : capituloDoArtigo(estrutura, seguinte) === capitulo
      ? ""
      : "Último artigo do capítulo: o próximo abre " +
        capituloDoArtigo(estrutura, seguinte).rotulo +
        ".";
  return `<section class="lei-passo" data-lei-passo aria-labelledby="painel-passo">
    <h3 id="painel-passo">${html(d.ref)} · artigo ${posicao} de ${capitulo.artigos.length} no capítulo</h3>
    ${avaliacaoArtigo(db, d, now, { avancar: true })}
    <div class="lei-passo-nav">
      <button type="button" data-a="instituto-anterior"${anterior ? "" : " disabled"}>← Anterior</button>
      <button type="button" data-a="instituto-proximo"${seguinte ? "" : " disabled"}>Pular →</button>
    </div>
    ${destino ? `<small class="lei-nota">${html(destino)}</small>` : ""}</section>`;
}
