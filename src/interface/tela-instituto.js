import {
  areasDoAcervo,
  capituloDoArtigo,
  estruturaDoInstituto,
  progressoDe,
  vizinhosNoInstituto,
} from "../dominio/instituto.js";
import { nomeDaLei } from "../dados/diplomas.js";
import { casosDoCapitulo } from "../dominio/casos-do-capitulo.js";
import { conexoesDoArtigo, seloDaLigacao } from "../dominio/conexoes.js";
import {
  notasEditoriaisDoArtigo,
  tensoesDoArtigo,
} from "../dominio/mapa-instituto.js";
import { conteudoDoInstituto } from "../dominio/microecossistema.js";
import { estadoDoArtigo } from "../dominio/revisao-artigos.js";
import { avaliacaoArtigo } from "./avaliacao-artigo.js";
import { html, linhaDeAcao } from "./elementos.js";
import { textoDaNorma } from "./lei.js";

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

// Cartão do índice (revisão 3.0): rótulo e intervalo, título, situação e o
// "n de N" com a barra fina. O conteúdo chega já escapado.
function cartaoDoIndice(acao, rotulo, titulo, situacao, db, estrutura, lista) {
  return `<li><button type="button" class="indice-cartao" data-a="${html(acao)}">
    <span class="indice-cartao-rotulo">${rotulo}</span>
    <span class="lei-cap-titulo">${titulo}</span>
    <span class="indice-cartao-fim">${situacao ? `<small>${situacao}</small>` : ""}<span class="indice-contagem">${contagemCurta(db, estrutura, lista)}</span></span>
    ${progresso(db, estrutura, lista)}</button></li>`;
}

const tronco = (i) =>
  `${html(i.tronco.sigla)} · arts. ${html(i.tronco.de)} a ${html(i.tronco.ate)}`;

// Ferramentas complementares (registro de superfícies): ficam no fim do
// índice e nunca no caminho principal.
function ferramentasComplementares(linhas, extra = "") {
  return `<section class="indice-secao" aria-labelledby="titulo-complementares">
    <h3 id="titulo-complementares" class="indice-titulo-secao">Ferramentas complementares</h3>
    <ul class="linhas-acao">${linhas.join("")}</ul>${extra}</section>`;
}

const leiSecaCompleta = linhaDeAcao(
  "lei-modo/diploma",
  "lei",
  "Lei seca completa",
  "O código inteiro, com o painel do artigo",
);
const meusGrifos = linhaDeAcao(
  "lei-grifos",
  "grifo",
  "Meus grifos",
  "Trechos marcados e notas, por função",
);

// Índice da lei seca, sem instituto aberto: as áreas e seus institutos.
export function escolhaDoInstituto(db, catalogo) {
  const areas = areasDoAcervo(catalogo)
    .map(({ ramo, institutos }, n) => {
      const cartoes = institutos
        .map((i) => {
          const estrutura = estruturaDoInstituto(catalogo, i);
          return cartaoDoIndice(
            "instituto/" + i.id,
            tronco(i),
            html(i.titulo),
            "",
            db,
            estrutura,
            estrutura.artigos,
          );
        })
        .join("");
      return `<section class="indice-secao" aria-labelledby="indice-area-${n}">
        <h3 id="indice-area-${n}" class="indice-titulo-secao">${html(ramo)}</h3>
        <ul class="indice-grade">${cartoes}</ul></section>`;
    })
    .join("");
  return `<section class="indice" aria-labelledby="titulo-escolha">
    <header class="indice-topo"><h2 id="titulo-escolha" tabindex="-1">Índice da lei seca</h2>
    <p class="lei-ajuda">Escolha a área e o instituto para ler os artigos com as normas ligadas.</p></header>
    ${areas || "<p>Nenhum instituto cadastrado no acervo.</p>"}
    <p class="lei-ajuda">Outras áreas entram aqui quando tiverem conteúdo conferido.</p>
    ${ferramentasComplementares([leiSecaCompleta, meusGrifos])}</section>`;
}

// Os capítulos do instituto agrupados por Título (o cabeçalho de nível 0);
// cabeçalhos de nível 1 abrem um subgrupo com o próprio rótulo.
function gruposDoInstituto(estrutura) {
  const grupos = [];
  for (const c of estrutura.capitulos) {
    const titulo = c.cabecalhos.find((h) => h.nivel === 0);
    if (titulo || !grupos.length)
      grupos.push({ rotulo: titulo?.rotulo ?? "", partes: [] });
    const g = grupos.at(-1);
    for (const h of c.cabecalhos.filter((h) => h.nivel > 0))
      g.partes.push({ subrotulo: h.rotulo, capitulos: [] });
    if (!g.partes.length) g.partes.push({ subrotulo: "", capitulos: [] });
    g.partes.at(-1).capitulos.push(c);
  }
  return grupos;
}

// Os mesmos grupos em fila, para o trilho e a barra do capítulo.
const itensDoGrupo = (g) =>
  g.partes.flatMap((p) => [
    ...(p.subrotulo ? [{ subrotulo: p.subrotulo }] : []),
    ...p.capitulos.map((capitulo) => ({ capitulo })),
  ]);

// "Caso pronto" quando o capítulo já tem caso para fixar (E17); só se mede
// com o código carregado.
function situacaoDoCapitulo(db, catalogo, estrutura, c) {
  if (!estrutura.completa) return "";
  const { proprios, cruzam } = casosDoCapitulo(db, catalogo, c);
  return proprios.length + cruzam.length
    ? '<span class="indice-caso-pronto">Caso pronto</span>'
    : "Caso em breve";
}

const quantos = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// Para fixar o que leu: o laboratório e os casos que cruzam capítulos.
function paraFixar(conteudo) {
  const linhas = [];
  if (conteudo.laboratorios.length)
    linhas.push(
      linhaDeAcao(
        "instituto-laboratorio",
        "ferramenta",
        "Laboratório",
        html(conteudo.laboratorios.map((l) => l.titulo).join(" · ")),
      ),
    );
  const casos = conteudo.mapas.flatMap((m) => m.casos ?? []).length;
  if (casos)
    linhas.push(
      linhaDeAcao(
        "instituto-casos",
        "caso",
        "Casos que cruzam capítulos",
        "Quesitos que juntam várias normas",
        quantos(casos, "caso", "casos"),
      ),
    );
  return linhas.length
    ? `<section class="indice-secao" aria-labelledby="titulo-para-fixar">
    <h3 id="titulo-para-fixar" class="indice-titulo-secao">Para fixar o que leu</h3>
    <ul class="linhas-acao">${linhas.join("")}</ul></section>`
    : "";
}

// As unidades são sessões guiadas do instituto (D39): ficam recolhidas nas
// ferramentas complementares e abrem com a pedida em destaque.
function sessoesDoInstituto(conteudo, cartaoDoTema, destaque) {
  if (!conteudo.unidades.length || !cartaoDoTema) return "";
  const cartoes = (unidades) =>
    unidades
      .map(
        (u) =>
          `<li${u.id === destaque ? ' class="lei-sessao-destaque" data-sessao-destaque' : ""}>${cartaoDoTema(u)}</li>`,
      )
      .join("");
  const pilotos = conteudo.unidades.filter((u) => u.pilotoTematico);
  const demais = conteudo.unidades.filter((u) => !u.pilotoTematico);
  return `<details class="indice-sessoes"${destaque ? " open" : ""}>
    <summary><span class="linha-acao-titulo">Sessões guiadas</span><small>Ler, recordar e aplicar em sequência, seção por seção · ${quantos(conteudo.unidades.length, "sessão", "sessões")}</small></summary>
    ${
      pilotos.length
        ? `<section class="lei-pilotos" aria-labelledby="titulo-pilotos">
    <h4 id="titulo-pilotos" class="lei-rotulo-grupo">Percursos piloto</h4>
    <ul class="lei-sessoes-lista">${cartoes(pilotos)}</ul></section>`
        : ""
    }${
      demais.length
        ? `<section class="lei-sessoes" aria-labelledby="titulo-sessoes">
    <h4 id="titulo-sessoes" class="lei-rotulo-grupo">Temas de estudo</h4>
    <ul class="lei-sessoes-lista">${cartoes(demais)}</ul></section>`
        : ""
    }</details>`;
}

// Índice do instituto (R03): a grade de capítulos, Para fixar o que leu e as
// ferramentas complementares.
export function visaoDoInstituto(
  db,
  catalogo,
  instituto,
  aviso,
  cartaoDoTema,
  destaque,
) {
  const conteudo = conteudoDoInstituto(catalogo, instituto);
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const grupos = gruposDoInstituto(estrutura)
    .map((g) => {
      const partes = g.partes
        .map(
          (p) =>
            `${p.subrotulo ? `<h5 class="lei-subrotulo">${html(p.subrotulo)}</h5>` : ""}<ul class="indice-grade">${p.capitulos
              .map((c) =>
                cartaoDoIndice(
                  "artigo/" + c.id,
                  `${html(c.rotulo)} · ${html(faixa(c.artigos))}`,
                  html(c.titulo),
                  situacaoDoCapitulo(db, catalogo, estrutura, c),
                  db,
                  estrutura,
                  c.artigos,
                ),
              )
              .join("")}</ul>`,
        )
        .join("");
      return `<section class="indice-grupo">${g.rotulo ? `<h4 class="lei-rotulo-grupo">${html(g.rotulo)}</h4>` : ""}${partes}</section>`;
    })
    .join("");
  const complementares = [
    leiSecaCompleta,
    ...(conteudo.mapas.length
      ? [
          linhaDeAcao(
            "instituto-mapa",
            "mapa",
            "Mapa do instituto",
            html(conteudo.mapas[0].titulo),
          ),
        ]
      : []),
    meusGrifos,
  ];
  return `<section class="indice" aria-labelledby="titulo-instituto">
    <p class="lei-caminho"><button type="button" class="lei-voltar" data-a="instituto-voltar">‹ Índice da lei seca</button></p>
    <header class="indice-topo">
      <h2 id="titulo-instituto" tabindex="-1">${html(instituto.titulo)}</h2>
      <p class="lei-instituto-resumo">${html(instituto.ramo)} · ${tronco(instituto)} · <strong data-instituto-contagem>${html(contagem(db, estrutura, estrutura.artigos))}</strong></p>
      ${progresso(db, estrutura, estrutura.artigos)}
    </header>
    ${aviso ? `<p class="lei-nota" role="status" data-aviso-instituto>${html(aviso)}</p>` : ""}
    <section class="indice-secao" aria-labelledby="titulo-capitulos">
      <h3 id="titulo-capitulos" class="indice-titulo-secao">Capítulos</h3>
      ${grupos}
    </section>
    ${paraFixar(conteudo)}
    ${ferramentasComplementares(complementares, sessoesDoInstituto(conteudo, cartaoDoTema, destaque))}</section>`;
}

// Volta ao instituto a partir do mapa ou do laboratório.
export const voltaAoInstituto = (instituto) =>
  `<p class="lei-caminho lei-volta-instituto"><button type="button" class="lei-voltar" data-a="instituto-voltar-capitulos">← ${html(instituto.titulo)}</button></p>`;

// Cabeçalho do capítulo (protótipo): a volta, a lei e o Título em pequeno, o
// nome do capítulo com "n de N" e uma barra fina.
export function barraDoCapitulo(db, catalogo, instituto, d, aviso) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const capitulo = capituloDoArtigo(estrutura, d);
  if (!capitulo) return "";
  const titulo = gruposDoInstituto(estrutura).find((g) =>
    itensDoGrupo(g).some((i) => i.capitulo === capitulo),
  )?.rotulo;
  return `<header class="lei-capitulo-barra" data-capitulo-barra>
    <p class="lei-caminho"><button type="button" class="lei-voltar" data-a="instituto-voltar-capitulos">← ${html(instituto.titulo)}</button></p>
    <p class="lei-legenda">${html(nomeDaLei(d).nome)}${titulo ? " · " + html(titulo) : ""} · ${html(capitulo.rotulo)} · ${html(faixa(capitulo.artigos))}</p>
    <div class="lei-capitulo-linha">
      <h2 id="titulo-capitulo" tabindex="-1">${html(capitulo.titulo)}</h2>
      <p class="lei-capitulo-contagem" data-capitulo-contagem>${html(contagem(db, estrutura, capitulo.artigos))}</p>
    </div>
    ${progresso(db, estrutura, capitulo.artigos)}
    ${aviso ? `<p class="lei-nota" role="status" data-aviso-instituto>${html(aviso)}</p>` : ""}</header>`;
}

// Capítulo (R04, protótipo 3.0): um artigo por vez. Os chips trocam o
// artigo, Anterior e Próximo andam no capítulo e, no último, "Ir para o caso"
// leva a "Fixar este capítulo". O artigo traz o texto, a primeira norma
// ligada, "Estudar com foco" e "Entendi" (ou "Lido").
export function capituloUmPorVez(db, catalogo, instituto, d, textoDe) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const capitulo = capituloDoArtigo(estrutura, d);
  if (!capitulo) return "";
  const lista = capitulo.artigos;
  const i = Math.max(
    0,
    lista.findIndex((a) => a.id === d.id),
  );
  const a = lista[i];
  const chips = lista
    .map((item) => {
      const lido = Boolean(estadoDoArtigo(db, item));
      return `<li><button type="button" class="capitulo-chip${lido ? " capitulo-chip-lido" : ""}" data-a="capitulo-artigo/${html(item.id)}"${item === a ? ' aria-current="true"' : ""}>Art. ${html(item.artigo)}${lido ? '<span class="oculto">, lido</span>' : ""}</button></li>`;
    })
    .join("");
  const { ligacoes } = conexoesDoArtigo(catalogo, a);
  const [primeira] = ligacoes;
  const ligacao = primeira
    ? `<p class="capitulo-liga"><small>${html(nomeDaLei(primeira.artigo).nome)}</small><strong>Art. ${html(primeira.artigo.artigo)} · ${seloDaLigacao(catalogo, primeira)}${ligacoes.length > 1 ? " · mais " + (ligacoes.length - 1) : ""}</strong></p>`
    : "";
  const lido = Boolean(estadoDoArtigo(db, a));
  const ultimo = i === lista.length - 1;
  return `<section class="capitulo" aria-label="Artigos do capítulo">
    <div class="capitulo-escolha">
      <p class="lei-ajuda">Escolha o artigo</p>
      <p class="capitulo-posicao" data-capitulo-posicao>Artigo ${i + 1} de ${lista.length}</p>
    </div>
    <ul class="capitulo-chips" aria-label="Artigos do capítulo">${chips}</ul>
    <article class="capitulo-artigo" data-cartao-artigo="${html(a.id)}" aria-label="${html(a.ref)}">
      <div class="norma-integral">${textoDe(a)}</div>${ligacao}
      <div class="capitulo-artigo-acoes">
        <button type="button" class="lei-foco-link" data-a="instituto-artigo/${html(a.id)}">Estudar com foco ›<span class="oculto"> ${html(a.ref)}</span></button>
        ${
          lido
            ? '<span class="lei-lido">Lido</span>'
            : `<button type="button" data-a="artigo-entendi" data-item="${html(a.id)}" data-versao="${html(a.versaoTexto)}" data-cartao>Entendi<span class="oculto"> ${html(a.ref)}</span></button>`
        }
      </div>
    </article>
    <div class="capitulo-passos" role="group" aria-label="Andar no capítulo">
      <button type="button" data-a="capitulo-anterior"${i ? "" : " disabled"}>‹ Anterior</button>
      ${
        ultimo
          ? '<button type="button" class="main" data-a="capitulo-fixar">Ir para o caso ›</button>'
          : '<button type="button" class="main" data-a="capitulo-proximo">Próximo ›</button>'
      }
    </div></section>`;
}

// Artigo em foco (D32, R05, protótipo 3.0): o texto com o aviso de tensão do
// mapa (ex.: prazo superado na prática), Ocultar, Grifar e Anotar, e "O que
// mexe neste artigo", com o selo de cada relação e as notas editoriais. A
// barra de passo fica na base da tela.
export function artigoEmFoco(db, catalogo, instituto, d, partes) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const capitulo = capituloDoArtigo(estrutura, d);
  if (!capitulo) return "";
  const posicao = capitulo.artigos.findIndex((a) => a.id === d.id) + 1;
  const { ligacoes } = conexoesDoArtigo(catalogo, d);
  const selo = (texto) =>
    `<span class="lei-selo lei-selo-${texto === "altera" ? "altera" : texto === "nota" ? "nota" : "liga"}">${html(texto)}</span>`;
  const normas = ligacoes.map(
    (l) => `<details class="lei-liga">
        <summary><small>${html(nomeDaLei(l.artigo).nome)}</small><span class="lei-liga-linha"><strong>Art. ${html(l.artigo.artigo)}</strong>${selo(seloDaLigacao(catalogo, l))}</span></summary>
        <div class="norma-integral">${textoDaNorma(l.artigo, catalogo)}</div></details>`,
  );
  // As notas editoriais do mapa entram como "nota": resumo, não texto de lei.
  const notas = notasEditoriaisDoArtigo(catalogo, d).map(
    (n) => `<details class="lei-liga lei-liga-nota">
        <summary><small>Nota editorial</small><span class="lei-liga-linha"><strong>${html(n.rotulo ?? "Nota")}</strong>${selo("nota")}</span></summary>
        <p>${html(n.texto)}</p><p class="lei-nota">Resumo editorial, não é texto de lei.${n.fonte ? " " + html(n.fonte) : ""}</p></details>`,
  );
  const itens = [...normas, ...notas];
  // Nota editorial não é norma: o cabeçalho conta cada uma pelo nome.
  const contar = (n, um, varios) => (n ? `${n} ${n === 1 ? um : varios}` : "");
  const contagem = [
    contar(normas.length, "norma", "normas"),
    contar(notas.length, "nota", "notas"),
  ]
    .filter(Boolean)
    .join(" · ");
  const tensoes = tensoesDoArtigo(catalogo, d)
    .map(
      (t) =>
        `<p class="lei-aviso-tensao" role="note" data-tensao>${html(t.rotulo)}</p>`,
    )
    .join("");
  return `<section class="lei-zoom" aria-labelledby="titulo-artigo">
    <div class="lei-zoom-topo">
      <button type="button" class="lei-voltar" data-a="instituto-voltar-artigos">‹ ${html(capitulo.titulo)}</button>
      <span data-lei-posicao>${html(d.ref)} · artigo ${posicao} de ${capitulo.artigos.length}</span>
    </div>
    ${partes.aviso ? `<p class="lei-nota" role="status" data-aviso-instituto>${html(partes.aviso)}</p>` : ""}
    <article class="lei-artigo lei-zoom-cartao" data-lei-artigo="${html(d.id)}" data-grifos="${html(d.id)}" data-versao-normativa="${html(d.versaoNormativa)}" data-versao-texto="${html(d.versaoTexto)}" data-faixas="${partes.faixas}" aria-current="true">
      <h2 id="titulo-artigo" tabindex="-1">${html(d.ref)}</h2>
      <div class="norma-integral" data-texto-grifavel tabindex="-1">${partes.texto}</div>
      ${tensoes}
    </article>
    <div class="lei-zoom-ferramentas">
      <button type="button" data-a="lei-oclusao" aria-pressed="${partes.oculto}">${partes.oculto ? "Mostrar" : "Ocultar"}</button>
      <details><summary>Grifar</summary>${partes.grifos}</details>
      <details><summary>Anotar</summary>${partes.nota}</details>
    </div>
    ${itens.length ? `<div class="lei-liga-topo"><h3>O que mexe neste artigo</h3><small>${html(contagem)}</small></div><div class="lei-ligas">${itens.join("")}</div>` : ""}</section>`;
}

// Coluna da esquerda no capítulo: o instituto em árvore, com o Título atual
// aberto, para trocar de capítulo sem voltar à lista.
export function trilhoDoInstituto(db, catalogo, instituto, d) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const atual = capituloDoArtigo(estrutura, d);
  const grupos = gruposDoInstituto(estrutura)
    .map((g) => {
      const itens = itensDoGrupo(g);
      const abre = itens.some((i) => i.capitulo === atual);
      const linhas = itens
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

// Barra de base do artigo: voltar um artigo e as duas avaliações, que gravam
// a leitura e levam ao artigo seguinte do instituto.
export function passoDoArtigo(db, catalogo, instituto, d, now) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  if (!capituloDoArtigo(estrutura, d)) return "";
  const { anterior } = vizinhosNoInstituto(estrutura, d);
  return `<div class="lei-passo" data-lei-passo role="group" aria-label="Estudo de ${html(d.ref)}">
    <button type="button" class="lei-passo-voltar" data-a="instituto-anterior" aria-label="Artigo anterior"${anterior ? "" : " disabled"}>‹</button>
    ${avaliacaoArtigo(db, d, now, { avancar: true })}</div>`;
}
