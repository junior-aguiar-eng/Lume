import { conexoesDoArtigo, mapaDaUnidade } from "../dominio/conexoes.js";
import { rotulosDeEstado, situacaoDoArtigo } from "../dominio/lei.js";
import { html } from "./elementos.js";

// Mapas de estudo (F14a): conexões de um artigo e mapa de uma unidade. O
// desenho é um apoio visual para quem enxerga o conjunto; a lista que o
// acompanha traz as mesmas informações em texto e é o que se opera pelo
// teclado e se lê com leitor de tela. Os nós do desenho não entram na
// árvore de acessibilidade nem na ordem de tabulação, para não duplicá-la.

const quantidade = (n, um, varios) => n + " " + (n === 1 ? um : varios);
const nome = (d) => d.sigla + ", art. " + d.artigo;
const classeDoEstado = new Map([
  ["nova", "estado-novo"],
  ["em estudo", "estado-estudado"],
  ["para revisar", "estado-vencido"],
  ["dominada", "estado-dominado"],
]);

export function estadoDoArtigoNaLei(db, catalogo, d, now) {
  return situacaoDoArtigo(db, catalogo.perguntasDoArtigo(d), d, now).estado;
}

export function etiquetaDeEstado(estado) {
  return `<span class="${classeDoEstado.get(estado)}">${rotulosDeEstado.get(estado)}</span>`;
}

function abrir(d) {
  return `<a class="remissao" href="#" data-remissao="${html(d.id)}" aria-haspopup="dialog">${html(nome(d))}</a>`;
}

// Ponto em que a reta de `a` ao centro de `b` cruza a borda do retângulo de b.
function borda(a, b, largura, altura) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const t = Math.min(
    dx ? largura / 2 / Math.abs(dx) : Infinity,
    dy ? altura / 2 / Math.abs(dy) : Infinity,
  );
  return { x: b.x + dx * t, y: b.y + dy * t };
}

function seta(id) {
  return `<marker id="${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L8 4 L0 8 z" class="mapa-seta"/></marker>`;
}

function linha(
  [de, tamanhoDe],
  [para, tamanhoPara],
  { origem, destino, tracejada },
  marcador,
) {
  const a = borda(para, de, tamanhoDe.largura, tamanhoDe.altura);
  const b = borda(de, para, tamanhoPara.largura, tamanhoPara.altura);
  return `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" class="mapa-liga${tracejada ? " mapa-liga-pontilhada" : ""}"${origem ? ` marker-start="url(#${marcador})"` : ""}${destino ? ` marker-end="url(#${marcador})"` : ""}/>`;
}

function no(centro, tamanho, d, estado, { atual = false, rotulo } = {}) {
  const x = centro.x - tamanho.largura / 2;
  const y = centro.y - tamanho.altura / 2;
  const conteudo = `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${tamanho.largura}" height="${tamanho.altura}" rx="10"/>
    <text x="${centro.x.toFixed(1)}" y="${(centro.y - 3).toFixed(1)}" class="mapa-no-nome">${html(rotulo ?? d.sigla + " " + d.artigo)}</text>
    <text x="${centro.x.toFixed(1)}" y="${(centro.y + 12).toFixed(1)}" class="mapa-no-estado">${html(rotulosDeEstado.get(estado))}</text>`;
  return atual
    ? `<g class="mapa-no mapa-no-atual" data-estado="${html(estado)}">${conteudo}</g>`
    : `<a class="mapa-no" href="#" data-remissao="${html(d.id)}" data-estado="${html(estado)}" tabindex="-1">${conteudo}</a>`;
}

const LARGURA = 340;
const MAXIMO_NO_DESENHO = 8;
const CENTRAL = { largura: 112, altura: 44 };

function relacaoCurta(l) {
  if (l.cita && l.citadoPor) return "se citam";
  if (l.cita) return "citado por este artigo";
  if (l.citadoPor) return "cita este artigo";
  if (l.pontes?.length) return "ponte no mapa do instituto";
  return "estudado junto";
}

function frase(centro, l) {
  const outro = nome(l.artigo);
  const itens = [];
  if (l.cita && l.citadoPor) itens.push(`Este artigo e o ${outro} se citam.`);
  else if (l.cita) itens.push(`Este artigo cita o ${outro}.`);
  else if (l.citadoPor) itens.push(`O ${outro} cita este artigo.`);
  for (const { unidade, secao, papel } of l.juntos)
    itens.push(
      `Estudado junto na seção “${secao.titulo}” da unidade “${unidade.titulo}”: ${papel}`,
    );
  for (const { etapa, tensao } of l.pontes ?? [])
    itens.push(
      `Ponte no mapa na etapa “${etapa.titulo}”: ${etapa.ponte}${tensao ? " (" + tensao + ")" : ""}.`,
    );
  return itens;
}

function descricaoDoDesenho(centro, ligacoes, estados) {
  const partes = ligacoes.map(
    (l) =>
      `${nome(l.artigo)}, ${rotulosDeEstado.get(estados.get(l.artigo.id)).toLowerCase()}, ${relacaoCurta(l)}`,
  );
  return `Mapa de conexões de ${nome(centro)}. ${quantidade(ligacoes.length, "artigo ligado", "artigos ligados")}: ${partes.join("; ")}. A lista abaixo traz o mesmo conteúdo.`;
}

function desenhoDoArtigo(centro, estadoDoCentro, ligacoes, estados) {
  const mostrados = ligacoes.slice(0, MAXIMO_NO_DESENHO);
  const tamanho = { largura: 96, altura: 38 };
  const n = mostrados.length;
  const rx = 116;
  const ry = Math.min(128, 40 + n * 12);
  const altura = Math.round(2 * (ry + tamanho.altura / 2 + 8));
  const meio = { x: LARGURA / 2, y: altura / 2 };
  const posicoes = mostrados.map((_, i) => {
    const angulo = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return {
      x: meio.x + rx * Math.cos(angulo),
      y: meio.y + ry * Math.sin(angulo),
    };
  });
  const ligas = mostrados
    .map((l, i) =>
      linha(
        [meio, CENTRAL],
        [posicoes[i], tamanho],
        {
          origem: l.citadoPor,
          destino: l.cita,
          tracejada: !l.cita && !l.citadoPor,
        },
        "mapa-seta-artigo",
      ),
    )
    .join("");
  const nos = mostrados
    .map((l, i) => no(posicoes[i], tamanho, l.artigo, estados.get(l.artigo.id)))
    .join("");
  // O artigo central é maior que os demais.
  const central = no(meio, CENTRAL, centro, estadoDoCentro, {
    atual: true,
    rotulo: centro.sigla + " " + centro.artigo,
  });
  return `<svg class="mapa-svg" viewBox="0 0 ${LARGURA} ${altura}" role="img" aria-label="${html(descricaoDoDesenho(centro, ligacoes, estados))}" data-mapa-estado>
    <defs>${seta("mapa-seta-artigo")}</defs>
    <g aria-hidden="true">${ligas}${nos}${central}</g></svg>
    <ul class="mapa-legenda" aria-label="Legenda do desenho">
      <li><span class="mapa-legenda-linha"></span>Remissão no texto, com a seta para o artigo citado</li>
      <li><span class="mapa-legenda-linha mapa-legenda-pontilhada"></span>Estudados juntos na mesma seção</li></ul>`;
}

// Conexões do artigo no painel da Lei: desenho, e a lista com o papel de
// cada ligação e a unidade a que cada artigo pertence.
export function conexoesDoPainel(db, catalogo, artigo, now) {
  const {
    artigo: d,
    unidades,
    ligacoes,
    foraDoAcervo,
  } = conexoesDoArtigo(catalogo, artigo);
  const estados = new Map(
    ligacoes.map((l) => [
      l.artigo.id,
      estadoDoArtigoNaLei(db, catalogo, l.artigo, now),
    ]),
  );
  const total = ligacoes.length;
  const titulo = `<h3 id="painel-conexoes">Conexões ${total ? `<span class="lei-contador">${total}</span>` : ""}</h3>`;
  const pertence = unidades.length
    ? `<p class="lei-nota">Unidade${unidades.length === 1 ? "" : "s"}: ${unidades.map((u) => html(u.titulo)).join("; ")}.</p>`
    : "";
  const ausentes = foraDoAcervo.length
    ? `<p class="lei-nota" data-fora-do-acervo>Cita ${foraDoAcervo.map(html).join(", ")}, que ainda não ${foraDoAcervo.length === 1 ? "está" : "estão"} no acervo.</p>`
    : "";
  if (!total)
    return `<section class="lei-conexoes-bloco" aria-labelledby="painel-conexoes">${titulo}${pertence}
      <p>Este artigo não tem conexões no acervo atual.</p>${ausentes}</section>`;
  const itens = ligacoes
    .map((l) => {
      const unidadesDoOutro = l.unidades.length
        ? `<span class="mapa-unidade">Unidade: ${l.unidades.map((u) => html(u.titulo)).join("; ")}</span>`
        : "";
      return `<li>${abrir(l.artigo)} <span class="mapa-estado" data-lei-estado="${html(l.artigo.id)}">${etiquetaDeEstado(estados.get(l.artigo.id))}</span>
        <ul class="mapa-relacoes">${frase(d, l)
          .map((texto) => `<li>${html(texto)}</li>`)
          .join("")}</ul>${unidadesDoOutro}</li>`;
    })
    .join("");
  const resto =
    total > MAXIMO_NO_DESENHO
      ? `<p class="lei-nota">O desenho mostra ${MAXIMO_NO_DESENHO} dos ${total} artigos ligados; a lista traz todos.</p>`
      : "";
  return `<section class="lei-conexoes-bloco" aria-labelledby="painel-conexoes">${titulo}${pertence}
    ${desenhoDoArtigo(d, estadoDoArtigoNaLei(db, catalogo, d, now), ligacoes, estados)}${resto}
    <ul class="lei-conexoes mapa-lista">${itens}</ul>${ausentes}</section>`;
}

const NO_UNIDADE = { largura: 92, altura: 40 };
const POR_LINHA = 4;
const FOLGA = 14;

function desenhoDaUnidade(mapa, estados) {
  const posicoes = new Map();
  const cabecalhos = [];
  let y = 8;
  for (const { secao, indice, nos } of mapa.secoes) {
    if (!nos.length) continue;
    cabecalhos.push(
      `<text x="4" y="${y + 11}" class="mapa-secao-titulo">${html(`${indice + 1}. ${secao.titulo}`.slice(0, 58))}</text>`,
    );
    y += 20;
    nos.forEach((item, i) => {
      const coluna = i % POR_LINHA;
      const linhaAtual = Math.floor(i / POR_LINHA);
      posicoes.set(item.artigo.id, {
        x: 4 + NO_UNIDADE.largura / 2 + coluna * (NO_UNIDADE.largura + FOLGA),
        y: y + NO_UNIDADE.altura / 2 + linhaAtual * (NO_UNIDADE.altura + FOLGA),
      });
    });
    y += Math.ceil(nos.length / POR_LINHA) * (NO_UNIDADE.altura + FOLGA) + 8;
  }
  const largura = 8 + POR_LINHA * NO_UNIDADE.largura + (POR_LINHA - 1) * FOLGA;
  const ligas = mapa.remissoes
    .map(({ de, para }) =>
      linha(
        [posicoes.get(de.id), NO_UNIDADE],
        [posicoes.get(para.id), NO_UNIDADE],
        { destino: true },
        "mapa-seta-unidade",
      ),
    )
    .join("");
  const nos = mapa.nos
    .map((item) =>
      no(
        posicoes.get(item.artigo.id),
        NO_UNIDADE,
        item.artigo,
        estados.get(item.artigo.id),
      ),
    )
    .join("");
  const descricao = `Mapa da unidade ${mapa.unidade.titulo}: ${quantidade(mapa.nos.length, "artigo", "artigos")} em ${quantidade(mapa.secoes.length, "seção", "seções")} e ${quantidade(mapa.remissoes.length, "remissão", "remissões")} entre eles. A lista abaixo traz o mesmo conteúdo.`;
  return `<svg class="mapa-svg mapa-svg-unidade" viewBox="0 0 ${largura} ${y}" role="img" aria-label="${html(descricao)}" data-mapa-estado>
    <defs>${seta("mapa-seta-unidade")}</defs>
    <g aria-hidden="true">${cabecalhos.join("")}${ligas}${nos}</g></svg>`;
}

// Mapa da unidade: os artigos de cada seção com o estado de estudo e as
// remissões entre eles. Cada artigo abre sem mudar a posição da leitura.
export function mapaDaUnidadeHtml(db, catalogo, unidade, now) {
  const mapa = mapaDaUnidade(catalogo, unidade);
  const estados = new Map(
    mapa.nos.map((item) => [
      item.artigo.id,
      estadoDoArtigoNaLei(db, catalogo, item.artigo, now),
    ]),
  );
  const contagem = new Map();
  for (const estado of estados.values())
    contagem.set(estado, (contagem.get(estado) ?? 0) + 1);
  // "Nova" e "dominada" concordam com o número; os demais rótulos não variam.
  const plural = new Map([
    ["nova", "novas"],
    ["dominada", "dominadas"],
  ]);
  const resumo = [...rotulosDeEstado]
    .filter(([estado]) => contagem.has(estado))
    .map(([estado, rotulo]) => {
      const total = contagem.get(estado);
      const texto =
        total > 1 && plural.has(estado)
          ? plural.get(estado)
          : rotulo.toLowerCase();
      return `${total} ${texto}`;
    })
    .join(" · ");
  const secoes = mapa.secoes
    .filter(({ nos }) => nos.length)
    .map(({ secao, indice, nos }) => {
      const itens = nos
        .map((item) => {
          const tambem = item.tambem.length
            ? `<small>Também na ${item.tambem.length === 1 ? "seção" : "seções"} ${item.tambem.map((i) => i + 1).join(", ")}.</small>`
            : "";
          return `<li>${abrir(item.artigo)} <span class="mapa-estado" data-lei-estado="${html(item.artigo.id)}">${etiquetaDeEstado(estados.get(item.artigo.id))}</span>
            <small>${html(item.papel)}</small>${tambem}
            <button type="button" data-a="artigo/${html(item.artigo.id)}" data-lente="texto">Abrir no texto</button></li>`;
        })
        .join("");
      return `<li><h4>Seção ${indice + 1} · ${html(secao.titulo)}</h4><ul class="mapa-lista">${itens}</ul></li>`;
    })
    .join("");
  const remissoes = mapa.remissoes.length
    ? `<ul class="mapa-lista">${mapa.remissoes
        .map(({ de, para }) => `<li>${abrir(de)} cita ${abrir(para)}.</li>`)
        .join("")}</ul>`
    : "<p>Nenhum artigo desta unidade cita outro da mesma unidade.</p>";
  return `<section class="lei-mapa" aria-labelledby="titulo-mapa">
    <p class="lei-caminho">${html(mapa.unidade.ramo)} / ${html(mapa.unidade.instituto)}</p>
    <h2 id="titulo-mapa" tabindex="-1">Mapa da unidade · ${html(mapa.unidade.titulo)}</h2>
    <p class="lei-nota">${quantidade(mapa.nos.length, "artigo", "artigos")} em ${quantidade(mapa.secoes.length, "seção", "seções")}${resumo ? " · " + resumo : ""}</p>
    ${mapa.nos.length ? desenhoDaUnidade(mapa, estados) : ""}
    <h3>Artigos por seção</h3><ol class="mapa-secoes">${secoes}</ol>
    <h3>Remissões entre os artigos</h3>${remissoes}</section>`;
}
