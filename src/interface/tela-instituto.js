import {
  areasDoAcervo,
  capituloDoArtigo,
  estruturaDoInstituto,
  progressoDe,
  retomadaDoAcervo,
  pontoDeRetomada,
  vizinhosNoInstituto,
} from "../dominio/instituto.js";
import { nomeDaLei } from "../dados/diplomas.js";
import { casosDoCapitulo } from "../dominio/casos-do-capitulo.js";
import { conexoesDoArtigo } from "../dominio/conexoes.js";
import {
  conteudoDoInstituto,
  perguntasDoCapitulo,
} from "../dominio/microecossistema.js";
import { estadoDoArtigo } from "../dominio/revisao-artigos.js";
import { notas, previsoes } from "../dominio/revisao.js";
import { avaliacaoArtigo } from "./avaliacao-artigo.js";
import { html, intervalo } from "./elementos.js";
import { enunciadoDoItem, rotuloDoTipo, solucao } from "./itens.js";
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
    <p class="lei-ajuda">Abra um instituto para escolher um tema de estudo ou consultar os capítulos.</p>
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
    <p class="lei-ajuda">Escolha um instituto para ver os temas de estudo e os capítulos da lei.</p>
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

const quantos = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// O microecossistema de uma vez (E20, D39): o mapa, os laboratórios e o que
// há para recordar e aplicar, ao lado dos capítulos.
function portasDoInstituto(catalogo, instituto, conteudo) {
  const portas = [];
  if (conteudo.mapas.length)
    portas.push(`<li><button type="button" class="lei-porta" data-a="instituto-mapa">
      <strong>Mapa do instituto</strong><small>${html(conteudo.mapas[0].titulo)}</small></button></li>`);
  if (conteudo.laboratorios.length)
    portas.push(`<li><button type="button" class="lei-porta" data-a="instituto-laboratorio">
      <strong>Laboratório</strong><small>${html(conteudo.laboratorios.map((l) => l.titulo).join(" · "))}</small></button></li>`);
  if (conteudo.perguntas || conteudo.casos)
    portas.push(
      `<li><p class="lei-porta lei-porta-info"><strong>Recordar e aplicar</strong><small>${quantos(conteudo.perguntas, "pergunta", "perguntas")} e ${quantos(conteudo.casos, "caso", "casos")}, nas abas de cada capítulo</small></p></li>`,
    );
  return portas.length
    ? `<section class="lei-micro" aria-label="Neste instituto"><ul class="lei-portas">${portas.join("")}</ul></section>`
    : "";
}

// As unidades viram sessões guiadas do instituto: o mesmo cartão de iniciar ou
// retomar, com a pedida (por exemplo, "Ver unidade") em destaque.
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
  return `${
    pilotos.length
      ? `<section class="lei-pilotos" aria-labelledby="titulo-pilotos">
    <h3 id="titulo-pilotos" class="lei-rotulo-grupo">Percursos piloto</h3>
    <ul class="lei-sessoes-lista">${cartoes(pilotos)}</ul></section>`
      : ""
  }
    ${
      demais.length
        ? `<section class="lei-sessoes" aria-labelledby="titulo-sessoes">
    <h3 id="titulo-sessoes" class="lei-rotulo-grupo">Temas de estudo</h3>
    <p class="lei-ajuda">Ler, recordar e aplicar em sequência, seção por seção.</p>
    <ul class="lei-sessoes-lista">${cartoes(demais)}</ul></section>`
        : ""
    }`;
}

// Instituto: o código em colunas, um grupo por Título, uma linha por capítulo.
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
  const ponto = estrutura.completa && pontoDeRetomada(db, estrutura);
  const grupos = gruposDoInstituto(estrutura)
    .map((g) => {
      const itens = g.itens
        .map((i) =>
          i.subrotulo
            ? `</ul><h5 class="lei-subrotulo">${html(i.subrotulo)}</h5><ul class="lei-linhas">`
            : linhaDoCapitulo(db, estrutura, i.capitulo),
        )
        .join("");
      return `<section class="lei-grupo">${g.rotulo ? `<h4 class="lei-rotulo-grupo">${html(g.rotulo)}</h4>` : ""}<ul class="lei-linhas">${itens}</ul></section>`;
    })
    .join("");
  return `<section class="lei-instituto" aria-labelledby="titulo-instituto">
    <div class="lei-topo">
      <div>
        <p class="lei-caminho"><button type="button" class="lei-voltar" data-a="instituto-voltar">‹ Áreas e institutos</button></p>
        <h2 id="titulo-instituto" tabindex="-1">${html(instituto.titulo)}</h2>
        <p class="lei-instituto-resumo">${html(instituto.ramo)} · ${html(instituto.tronco.sigla)}, arts. ${html(instituto.tronco.de)} a ${html(instituto.tronco.ate)} · <strong data-instituto-contagem>${html(contagem(db, estrutura, estrutura.artigos))}</strong></p>
      </div>
    </div>
    ${progresso(db, estrutura, estrutura.artigos)}
    ${aviso ? `<p class="lei-nota" role="status" data-aviso-instituto>${html(aviso)}</p>` : ""}
    ${sessoesDoInstituto(conteudo, cartaoDoTema, destaque)}
    ${portasDoInstituto(catalogo, instituto, conteudo)}
    <section class="lei-consulta-capitulos" aria-labelledby="titulo-consulta-capitulos">
      <div class="lei-topo">
        <h3 id="titulo-consulta-capitulos" class="lei-rotulo-grupo">Consultar por capítulo</h3>
        ${ponto ? botaoContinuar(instituto, ponto) : ""}
      </div>
      <div class="lei-grupos">${grupos}</div>
    </section></section>`;
}

// Volta ao instituto a partir do mapa ou do laboratório.
export const voltaAoInstituto = (instituto) =>
  `<p class="lei-caminho lei-volta-instituto"><button type="button" class="lei-voltar" data-a="instituto-voltar-capitulos">← ${html(instituto.titulo)}</button></p>`;

// Abas do capítulo (E20): ler, recordar e aplicar a qualquer momento.
export function abasDoCapitulo(db, catalogo, instituto, d, aba) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const capitulo = capituloDoArtigo(estrutura, d);
  if (!capitulo) return "";
  const perguntas = perguntasDoCapitulo(catalogo, capitulo).length;
  const { proprios, cruzam } = estrutura.completa
    ? casosDoCapitulo(db, catalogo, capitulo)
    : { proprios: [], cruzam: [] };
  const casos = proprios.length + cruzam.length;
  const abas = [
    ["ler", "Ler", ""],
    ["recordar", "Recordar", perguntas],
    ["aplicar", "Aplicar", casos],
  ]
    .map(
      ([id, rotulo, n]) =>
        `<button type="button" data-a="instituto-aba/${id}" aria-pressed="${id === aba}">${rotulo}${n === "" ? "" : ` <span class="lei-aba-n">${n}</span>`}</button>`,
    )
    .join("");
  return `<div class="lei-diplomas lei-abas" role="group" aria-label="Etapas do capítulo">${abas}</div>`;
}

const criteriosDaNota = new Map([
  [1, "Esqueci algo que muda a solução."],
  [2, "Lembrei com grande esforço."],
  [3, "Lembrei com esforço normal."],
  [4, "Respondi de imediato."],
]);

function notasDaPergunta(id, now) {
  const vencimentos = previsoes(null, now);
  const botoes = [...notas]
    .map(
      ([n, rotulo]) =>
        `<button type="button" data-a="instituto-nota/${n}" data-pergunta="${html(id)}" title="${html(criteriosDaNota.get(n))}">${html(rotulo)}<small>volta em ${intervalo(now, vencimentos.get(n))}</small></button>`,
    )
    .join("");
  return `<div class="lei-notas" role="group" aria-label="Como foi">${botoes}</div>`;
}

// Recordar (E20): as perguntas que tocam o capítulo, cada uma com a resposta
// oculta até o estudante pedir. A primeira nota leva a pergunta a Revisar.
export function recordarOCapitulo(db, catalogo, instituto, d, estado, now) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const capitulo = capituloDoArtigo(estrutura, d);
  if (!capitulo) return "";
  const lista = perguntasDoCapitulo(catalogo, capitulo);
  const reveladas = new Set(estado?.reveladas ?? []);
  const itens = lista
    .map(({ unidade, pergunta: p }) => {
      const card = Object.hasOwn(db.cards, p.id) ? db.cards[p.id] : null;
      const aberta = reveladas.has(p.id);
      const depois = !aberta
        ? `<p class="lei-recordar-acoes"><button type="button" data-a="instituto-revelar" data-pergunta="${html(p.id)}">Mostrar resposta</button></p>`
        : solucao(p, catalogo.dispositivos, "Resposta", false, true) +
          (card
            ? `<p class="lei-ajuda" data-pergunta-agendada tabindex="-1">Esta pergunta já está em Revisar${card.dueAt > now ? ` e volta em ${intervalo(now, card.dueAt)}` : " e venceu"}.</p>`
            : notasDaPergunta(p.id, now));
      return `<li><article class="lei-recordar-item" data-pergunta-item="${html(p.id)}">
        <p class="lei-legenda">${html(rotuloDoTipo(p))} · ${html(unidade.titulo)}</p>
        <div class="lei-recordar-enunciado">${enunciadoDoItem(p)}</div>${depois}</article></li>`;
    })
    .join("");
  return `<section class="lei-recordar" aria-labelledby="titulo-recordar">
    <h2 id="titulo-recordar" tabindex="-1">Recordar</h2>
    ${
      lista.length
        ? `<p class="lei-ajuda">Responda de cabeça antes de mostrar a resposta. A primeira nota agenda a pergunta em Revisar.</p><ol class="lei-recordar-lista">${itens}</ol>`
        : "<p>Este capítulo ainda não tem pergunta.</p>"
    }</section>`;
}

// Cabeçalho do capítulo (protótipo): a volta, a lei e o Título em pequeno, o
// nome do capítulo com "n de N" e uma barra fina.
export function barraDoCapitulo(db, catalogo, instituto, d, aviso) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const capitulo = capituloDoArtigo(estrutura, d);
  if (!capitulo) return "";
  const titulo = gruposDoInstituto(estrutura).find((g) =>
    g.itens.some((i) => i.capitulo === capitulo),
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

const verboDaLigacao = (l) =>
  l.cita && l.citadoPor
    ? "cita e é citado"
    : l.cita
      ? "cita"
      : l.citadoPor
        ? "citado por"
        : "mesma unidade";

// Capítulo: um cartão por artigo, com o texto, a primeira norma ligada e as
// duas ações do protótipo, "Estudar com foco" e "Entendi".
export function capituloEmCartoes(db, catalogo, instituto, d, textoDe) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const capitulo = capituloDoArtigo(estrutura, d);
  if (!capitulo) return "";
  const cartoes = capitulo.artigos
    .map((a) => {
      const { ligacoes } = conexoesDoArtigo(catalogo, a);
      const [primeira] = ligacoes;
      const ligacao = primeira
        ? `<div class="lei-cartao-liga"><small>${html(nomeDaLei(primeira.artigo).nome)}</small><strong>Art. ${html(primeira.artigo.artigo)} · ${verboDaLigacao(primeira)}${ligacoes.length > 1 ? " · mais " + (ligacoes.length - 1) : ""}</strong></div>`
        : "";
      const lido = Boolean(estadoDoArtigo(db, a));
      return `<article class="lei-cartao-artigo" data-cartao-artigo="${html(a.id)}"${a.id === d.id ? ' aria-current="true"' : ""}>
        <div class="norma-integral">${textoDe(a)}</div>${ligacao}
        <div class="lei-cartao-acoes">
          <button type="button" class="lei-foco-link" data-a="instituto-artigo/${html(a.id)}">Estudar com foco ›<span class="oculto"> ${html(a.ref)}</span></button>
          ${
            lido
              ? '<span class="lei-lido">Lido</span>'
              : `<button type="button" data-a="artigo-entendi" data-item="${html(a.id)}" data-versao="${html(a.versaoTexto)}" data-cartao>Entendi<span class="oculto"> ${html(a.ref)}</span></button>`
          }
        </div></article>`;
    })
    .join("");
  return `<div class="lei-cartoes">${cartoes}</div>`;
}

// Artigo em foco (D32, protótipo): o texto, Ocultar, Grifar e Anotar, e o que
// mexe no artigo, com a barra de passo na base da tela.
export function artigoEmFoco(db, catalogo, instituto, d, partes) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const capitulo = capituloDoArtigo(estrutura, d);
  if (!capitulo) return "";
  const posicao = capitulo.artigos.findIndex((a) => a.id === d.id) + 1;
  const { ligacoes } = conexoesDoArtigo(catalogo, d);
  const liga = ligacoes
    .map(
      (l) => `<details class="lei-liga">
        <summary><small>${html(nomeDaLei(l.artigo).nome)}</small><span class="lei-liga-linha"><strong>Art. ${html(l.artigo.artigo)}</strong><span>${verboDaLigacao(l)}</span></span></summary>
        <div class="norma-integral">${textoDaNorma(l.artigo, catalogo)}</div></details>`,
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
    </article>
    <div class="lei-zoom-ferramentas">
      <button type="button" data-a="lei-oclusao" aria-pressed="${partes.oculto}">${partes.oculto ? "Mostrar" : "Ocultar"}</button>
      <details><summary>Grifar</summary>${partes.grifos}</details>
      <details><summary>Anotar</summary>${partes.nota}</details>
    </div>
    ${liga ? `<h3>O que mexe neste artigo</h3><div class="lei-ligas">${liga}</div>` : ""}</section>`;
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
