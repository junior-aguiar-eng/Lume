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

// "n de N" curto para a linha; o complemento fica só para leitores de tela.
function contagemCurta(db, estrutura, lista) {
  if (!estrutura.completa) return "…";
  const { n, total } = progressoDe(db, lista);
  return `<span data-capitulo-contagem>${n} de ${total}</span><span class="oculto"> ${total === 1 ? "artigo estudado" : "artigos estudados"}</span>`;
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

// Escolha: busca e retomada no alto; os institutos de cada área em linhas.
export function escolhaDoInstituto(db, catalogo) {
  const retomada = retomadaDoAcervo(db, catalogo);
  const continuar =
    retomada?.ponto && retomada.ponto.tipo !== "concluido"
      ? `<div class="lei-retomada">
          <p><strong>${html(retomada.instituto.titulo)}</strong><small>${html(retomada.instituto.ramo)}</small></p>
          ${botaoContinuar(retomada.instituto, retomada.ponto)}</div>`
      : "";
  const areas = areasDoAcervo(catalogo)
    .map(({ ramo, institutos }) => {
      const linhas = institutos
        .map((i) => {
          const estrutura = estruturaDoInstituto(catalogo, i);
          const { n } = estrutura.completa
            ? progressoDe(db, estrutura.artigos)
            : { n: 0 };
          return `<li><button type="button" class="lei-linha" data-a="instituto/${html(i.id)}">
            <span class="lei-linha-texto"><span class="lei-cap-titulo">${html(i.titulo)}</span>
            <small>${html(i.tronco.sigla)}, arts. ${html(i.tronco.de)} a ${html(i.tronco.ate)}</small></span>
            <span class="lei-linha-fim${n ? " lei-linha-iniciado" : ""}" data-instituto-contagem>${estrutura.completa ? contagemCurta(db, estrutura, estrutura.artigos) : "…"}</span><span class="lei-seta" aria-hidden="true">›</span></button></li>`;
        })
        .join("");
      return `<section aria-label="${html(ramo)}"><h3 class="lei-rotulo-grupo">${html(ramo)}</h3><ul class="lei-linhas">${linhas}</ul></section>`;
    })
    .join("");
  return `<section class="lei-escolha" aria-labelledby="titulo-escolha">
    <div class="lei-topo"><h2 id="titulo-escolha" tabindex="-1">O que você vai estudar?</h2>${continuar}</div>
    <p class="lei-ajuda">Área › instituto › capítulo › artigo.</p>
    ${areas || "<p>Nenhum instituto cadastrado no acervo.</p>"}
    <p class="lei-ajuda">Outras áreas aparecem aqui quando tiverem conteúdo conferido.</p></section>`;
}

// Os capítulos do instituto agrupados por Título (o cabeçalho de nível 0);
// cabeçalhos de nível 1 viram subrótulos dentro do grupo.
function gruposDoInstituto(estrutura) {
  const grupos = [];
  for (const c of estrutura.capitulos) {
    const titulo = c.cabecalhos.find((h) => h.nivel === 0);
    if (titulo || !grupos.length)
      grupos.push({ rotulo: titulo?.rotulo ?? "", itens: [] });
    const g = grupos.at(-1);
    for (const h of c.cabecalhos.filter((h) => h.nivel > 0))
      g.itens.push({ subrotulo: h.rotulo });
    g.itens.push({ capitulo: c });
  }
  return grupos;
}

function linhaDoCapitulo(db, estrutura, c) {
  const { n } = estrutura.completa ? progressoDe(db, c.artigos) : { n: 0 };
  return `<li><button type="button" class="lei-linha" data-a="artigo/${html(c.id)}">
    <span class="lei-linha-texto"><span class="lei-cap-titulo">${html(c.titulo)}</span>
    <small>${html(c.rotulo)} · ${html(faixa(c.artigos))}</small></span>
    <span class="lei-linha-fim${n ? " lei-linha-iniciado" : ""}">${contagemCurta(db, estrutura, c.artigos)}</span><span class="lei-seta" aria-hidden="true">›</span></button></li>`;
}

// Instituto: o código em colunas, um grupo por Título, uma linha por capítulo.
export function visaoDoInstituto(db, catalogo, instituto, aviso) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const ponto = estrutura.completa && pontoDeRetomada(db, estrutura);
  const grupos = gruposDoInstituto(estrutura)
    .map((g) => {
      const itens = g.itens
        .map((i) =>
          i.subrotulo
            ? `</ul><h4 class="lei-subrotulo">${html(i.subrotulo)}</h4><ul class="lei-linhas">`
            : linhaDoCapitulo(db, estrutura, i.capitulo),
        )
        .join("");
      return `<section class="lei-grupo">${g.rotulo ? `<h3 class="lei-rotulo-grupo">${html(g.rotulo)}</h3>` : ""}<ul class="lei-linhas">${itens}</ul></section>`;
    })
    .join("");
  return `<section class="lei-instituto" aria-labelledby="titulo-instituto">
    <div class="lei-topo">
      <div>
        <p class="lei-caminho"><button type="button" class="lei-voltar" data-a="instituto-voltar">‹ Áreas e institutos</button></p>
        <h2 id="titulo-instituto" tabindex="-1">${html(instituto.titulo)}</h2>
        <p class="lei-instituto-resumo">${html(instituto.ramo)} · ${html(instituto.tronco.sigla)}, arts. ${html(instituto.tronco.de)} a ${html(instituto.tronco.ate)} · <strong data-instituto-contagem>${html(contagem(db, estrutura, estrutura.artigos))}</strong></p>
      </div>
      ${ponto ? botaoContinuar(instituto, ponto) : ""}
    </div>
    ${progresso(db, estrutura, estrutura.artigos)}
    ${aviso ? `<p class="lei-nota" role="status" data-aviso-instituto>${html(aviso)}</p>` : ""}
    <div class="lei-grupos">${grupos}</div></section>`;
}

// Barra do capítulo aberto: uma linha com a volta, o caminho e "n de N".
export function barraDoCapitulo(db, catalogo, instituto, d, aviso) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const capitulo = capituloDoArtigo(estrutura, d);
  if (!capitulo) return "";
  return `<div class="lei-capitulo-barra" data-capitulo-barra>
    <div class="lei-capitulo-linha">
      <p class="lei-caminho"><button type="button" class="lei-voltar" data-a="instituto-voltar-capitulos">← ${html(instituto.titulo)}</button> <span>${html(capitulo.rotulo)} · ${html(faixa(capitulo.artigos))}</span></p>
      <p class="lei-capitulo-contagem" data-capitulo-contagem>${html(contagem(db, estrutura, capitulo.artigos))}</p>
    </div>
    ${progresso(db, estrutura, capitulo.artigos)}
    ${aviso ? `<p class="lei-nota" role="status" data-aviso-instituto>${html(aviso)}</p>` : ""}</div>`;
}

// Coluna da esquerda no capítulo: o instituto em árvore, com o Título atual
// aberto, para trocar de capítulo sem voltar à lista.
export function trilhoDoInstituto(db, catalogo, instituto, d) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const atual = capituloDoArtigo(estrutura, d);
  const grupos = gruposDoInstituto(estrutura)
    .map((g) => {
      const abre = g.itens.some((i) => i.capitulo === atual);
      const linhas = g.itens
        .map((i) => {
          if (i.subrotulo)
            return `<li class="lei-trilho-sub">${html(i.subrotulo)}</li>`;
          const c = i.capitulo;
          const { n, total } = estrutura.completa
            ? progressoDe(db, c.artigos)
            : { n: 0, total: c.artigos.length };
          return `<li><button type="button" data-a="artigo/${html(c.id)}"${c === atual ? ' aria-current="true"' : ""}><span class="lei-cap-titulo">${html(c.titulo)}</span><small>${estrutura.completa ? n + " de " + total : html(faixa(c.artigos))}</small></button></li>`;
        })
        .join("");
      return `<details class="lei-trilho-grupo"${abre ? " open" : ""}><summary>${html(g.rotulo || instituto.titulo)}</summary><ul class="lei-temas">${linhas}</ul></details>`;
    })
    .join("");
  return `<h2>${html(instituto.titulo)}</h2><p class="lei-ajuda">${html(instituto.tronco.sigla)}, arts. ${html(instituto.tronco.de)} a ${html(instituto.tronco.ate)}</p>${grupos}`;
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
