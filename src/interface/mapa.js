import { conexoesDoArtigo, mapaDaUnidade } from "../dominio/conexoes.js";
import { rotulosDeEstado, situacaoDoArtigo } from "../dominio/lei.js";
import { conceitosDoArtigo } from "../dominio/mapa-instituto.js";
import { nomeDaLei } from "../dados/diplomas.js";
import { html } from "./elementos.js";

// Mapas de estudo (F14a, E05): fluxo vertical tipado de conexões de um artigo
// e mapa em raias de uma unidade, ambos com curvas Bézier suaves sem setas
// atravessando texto. A lista textual que acompanha cada desenho traz as
// mesmas informações para teclado e leitores de tela.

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

// Conexão nomeada (D33): o nome da lei, com o assunto quando o cadastro o
// tem, fica acima do número do artigo.
export function remissaoNomeada(d) {
  const { nome: lei, assunto } = nomeDaLei(d);
  return `<a class="remissao remissao-nomeada" href="#" data-remissao="${html(d.id)}" aria-haspopup="dialog"><span class="remissao-lei">${html(lei)}${assunto ? " · " + html(assunto) : ""}</span><span class="remissao-art">${html(nome(d))}</span></a>`;
}
function abrir(d) {
  return `<a class="remissao" href="#" data-remissao="${html(d.id)}" aria-haspopup="dialog">${html(nome(d))}</a>`;
}

function seta(id) {
  return `<marker id="${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M0 0 L8 4 L0 8 z" class="mapa-seta"/></marker>`;
}

function curvaVertical(
  x1,
  y1,
  x2,
  y2,
  { origem, destino, tracejada, destaque },
  marcador,
) {
  const dy = Math.max(18, Math.abs(y2 - y1) * 0.52);
  const c1y = y2 >= y1 ? y1 + dy : y1 - dy;
  const c2y = y2 >= y1 ? y2 - dy : y2 + dy;
  const classes = [
    "mapa-liga",
    tracejada ? "mapa-liga-pontilhada" : "",
    destaque ? "mapa-liga-ponte" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${c1y.toFixed(1)}, ${x2.toFixed(1)} ${c2y.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" class="${classes}"${origem ? ` marker-start="url(#${marcador})"` : ""}${destino ? ` marker-end="url(#${marcador})"` : ""}/>`;
}

function no(centro, tamanho, d, estado, { atual = false, rotulo } = {}) {
  const x = centro.x - tamanho.largura / 2;
  const y = centro.y - tamanho.altura / 2;
  const conteudo = `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${tamanho.largura}" height="${tamanho.altura}" rx="10"/>
    <text x="${centro.x.toFixed(1)}" y="${(centro.y - 3).toFixed(1)}" class="mapa-no-nome">${html(rotulo ?? d.sigla + " " + d.artigo)}</text>
    <text x="${centro.x.toFixed(1)}" y="${(centro.y + 12).toFixed(1)}" class="mapa-no-estado">${html(rotulosDeEstado.get(estado))}</text>`;
  return atual
    ? `<g class="mapa-no mapa-no-atual" data-estado="${html(estado)}">${conteudo}</g>`
    : `<g class="mapa-no" data-remissao="${html(d.id)}" data-estado="${html(estado)}">${conteudo}</g>`;
}

const LARGURA = 360;
const MAXIMO_NO_DESENHO = 8;
const CENTRAL = { largura: 124, altura: 44 };
const NO_LIGADO = { largura: 102, altura: 38 };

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

function distribuirLinha(quantidadeNos, y) {
  const passo = NO_LIGADO.largura + 14;
  const inicio = LARGURA / 2 - ((quantidadeNos - 1) * passo) / 2;
  return Array.from({ length: quantidadeNos }, (_, i) => ({
    x: inicio + i * passo,
    y,
  }));
}

function dividirEmLinhas(lista, porLinha = 3) {
  const linhas = [];
  for (let i = 0; i < lista.length; i += porLinha)
    linhas.push(lista.slice(i, i + porLinha));
  return linhas;
}

// Fluxo vertical tipado (E05): base/citantes acima, artigo atual ao centro e
// desdobramentos/citados/pontes abaixo, com curvas Bézier suaves sem colisões.
function desenhoDoArtigo(centro, estadoDoCentro, ligacoes, estados) {
  const mostrados = ligacoes.slice(0, MAXIMO_NO_DESENHO);
  let superiores = mostrados.filter((l) => l.citadoPor && !l.cita);
  let inferiores = mostrados.filter((l) => !(l.citadoPor && !l.cita));
  // Se só houver um lado populado com 4+ nós, equilibra em duas faixas limpas.
  if (!superiores.length && inferiores.length >= 4) {
    const corte = Math.ceil(inferiores.length / 2);
    superiores = inferiores.slice(0, corte);
    inferiores = inferiores.slice(corte);
  } else if (!inferiores.length && superiores.length >= 4) {
    const corte = Math.ceil(superiores.length / 2);
    inferiores = superiores.slice(corte);
    superiores = superiores.slice(0, corte);
  }

  const linhasTopo = dividirEmLinhas(superiores, 3);
  const linhasBase = dividirEmLinhas(inferiores, 3);
  const elementos = [];
  const rotulosFaixa = [];
  let y = 14;

  if (linhasTopo.length) {
    rotulosFaixa.push(
      `<text x="12" y="${y + 8}" class="mapa-faixa-rotulo">Base e referências anteriores</text>`,
    );
    y += 16;
    for (const grupo of linhasTopo) {
      const cy = y + NO_LIGADO.altura / 2;
      const coords = distribuirLinha(grupo.length, cy);
      grupo.forEach((l, i) =>
        elementos.push({ l, pos: coords[i], lado: "topo" }),
      );
      y += NO_LIGADO.altura + 14;
    }
    y += 22;
  }

  const meio = { x: LARGURA / 2, y: y + CENTRAL.altura / 2 };
  y += CENTRAL.altura;

  if (linhasBase.length) {
    y += 30;
    rotulosFaixa.push(
      `<text x="12" y="${y - 8}" class="mapa-faixa-rotulo">Desdobramentos e pontes</text>`,
    );
    y += 8;
    for (const grupo of linhasBase) {
      const cy = y + NO_LIGADO.altura / 2;
      const coords = distribuirLinha(grupo.length, cy);
      grupo.forEach((l, i) =>
        elementos.push({ l, pos: coords[i], lado: "base" }),
      );
      y += NO_LIGADO.altura + 14;
    }
  }
  const altura = Math.max(120, Math.round(y + 10));

  const ligas = elementos
    .map(({ l, pos, lado }) => {
      const doTopo = lado === "topo";
      const yCentral = doTopo
        ? meio.y - CENTRAL.altura / 2
        : meio.y + CENTRAL.altura / 2;
      const yAlvo = doTopo
        ? pos.y + NO_LIGADO.altura / 2
        : pos.y - NO_LIGADO.altura / 2;
      return curvaVertical(
        meio.x,
        yCentral,
        pos.x,
        yAlvo,
        {
          origem: l.citadoPor,
          destino: l.cita,
          tracejada: !l.cita && !l.citadoPor,
          destaque: Boolean(l.pontes?.length),
        },
        "mapa-seta-artigo",
      );
    })
    .join("");
  const nos = elementos
    .map(({ l, pos }) => no(pos, NO_LIGADO, l.artigo, estados.get(l.artigo.id)))
    .join("");
  const central = no(meio, CENTRAL, centro, estadoDoCentro, {
    atual: true,
    rotulo: centro.sigla + " " + centro.artigo,
  });
  return `<svg class="mapa-svg mapa-svg-fluxo" viewBox="0 0 ${LARGURA} ${altura}" role="img" aria-label="${html(descricaoDoDesenho(centro, ligacoes, estados))}" data-mapa-estado>
    <defs>${seta("mapa-seta-artigo")}</defs>
    <g aria-hidden="true">${rotulosFaixa.join("")}${ligas}${nos}${central}</g></svg>
    <ul class="mapa-legenda" aria-label="Legenda do desenho">
      <li><span class="mapa-legenda-linha"></span>Remissão no texto, com a seta para o artigo citado</li>
      <li><span class="mapa-legenda-linha mapa-legenda-pontilhada"></span>Estudados juntos ou ligados por ponte no mapa</li></ul>`;
}

// Conexões do artigo no painel da Lei: conceito do mapa (quando houver),
// fluxo vertical e a lista com o papel de cada ligação.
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
  const conceitos = conceitosDoArtigo(catalogo, d);
  const conceitoBloco = conceitos.length
    ? `<p class="mapa-conceito-atalho">Conceito no mapa: ${conceitos
        .map(
          ({ mapa, conceito }) =>
            `<button type="button" class="mapa-conceito-btn" data-a="conceito-painel/${html(conceito.id)}" data-mapa="${html(mapa.id)}">${html(conceito.titulo)}</button>`,
        )
        .join(" ")}</p>`
    : "";
  const total = ligacoes.length;
  const titulo = `<h3 id="painel-conexoes">Conexões ${total ? `<span class="lei-contador">${total}</span>` : ""}</h3>`;
  const pertence = unidades.length
    ? `<p class="lei-nota">Unidade${unidades.length === 1 ? "" : "s"}: ${unidades.map((u) => html(u.titulo)).join("; ")}.</p>`
    : "";
  const ausentes = foraDoAcervo.length
    ? `<p class="lei-nota" data-fora-do-acervo>Cita ${foraDoAcervo.map(html).join(", ")}, que ainda não ${foraDoAcervo.length === 1 ? "está" : "estão"} no acervo.</p>`
    : "";
  if (!total)
    return `<section class="lei-conexoes-bloco" aria-labelledby="painel-conexoes">${titulo}${conceitoBloco}${pertence}
      <p>Este artigo não tem conexões no acervo atual.</p>${ausentes}</section>`;
  const itens = ligacoes
    .map((l) => {
      const unidadesDoOutro = l.unidades.length
        ? `<span class="mapa-unidade">Unidade: ${l.unidades.map((u) => html(u.titulo)).join("; ")}</span>`
        : "";
      return `<li>${remissaoNomeada(l.artigo)} <span class="mapa-estado" data-lei-estado="${html(l.artigo.id)}">${etiquetaDeEstado(estados.get(l.artigo.id))}</span>
        <ul class="mapa-relacoes">${frase(d, l)
          .map((texto) => `<li>${html(texto)}</li>`)
          .join("")}</ul>${unidadesDoOutro}</li>`;
    })
    .join("");
  const resto =
    total > MAXIMO_NO_DESENHO
      ? `<p class="lei-nota">O desenho mostra ${MAXIMO_NO_DESENHO} dos ${total} artigos ligados; a lista traz todos.</p>`
      : "";
  return `<section class="lei-conexoes-bloco" aria-labelledby="painel-conexoes">${titulo}${conceitoBloco}${pertence}
    ${desenhoDoArtigo(d, estadoDoArtigoNaLei(db, catalogo, d, now), ligacoes, estados)}${resto}
    <ul class="lei-conexoes mapa-lista">${itens}</ul>${ausentes}</section>`;
}

const NO_UNIDADE = { largura: 96, altura: 40 };
const POR_LINHA = 4;
const FOLGA_X = 16;
const FOLGA_Y = 24;
const PAD_RAIA = 14;

// Rota cada remissão entre artigos sem atravessar nenhum nó ou texto:
// adjacentes na mesma linha ligam direto; distantes na mesma linha contornam
// pelo corredor inferior; linhas diferentes usam o canal lateral direito.
function curvaDaUnidade(origem, destino, canalX, marcador) {
  const mesmaLinha = Math.abs(origem.y - destino.y) < 1;
  const adjacentes =
    mesmaLinha && Math.abs(origem.coluna - destino.coluna) === 1;
  let caminho;
  if (adjacentes) {
    const indoDireita = destino.x > origem.x;
    const x1 = origem.x + (indoDireita ? 1 : -1) * (NO_UNIDADE.largura / 2);
    const x2 = destino.x + (indoDireita ? -1 : 1) * (NO_UNIDADE.largura / 2);
    caminho = `M ${x1.toFixed(1)} ${origem.y.toFixed(1)} L ${x2.toFixed(1)} ${destino.y.toFixed(1)}`;
  } else if (mesmaLinha) {
    const yBase = origem.y + NO_UNIDADE.altura / 2;
    const yCorredor = yBase + 15;
    caminho = `M ${origem.x.toFixed(1)} ${yBase.toFixed(1)} C ${origem.x.toFixed(1)} ${yCorredor.toFixed(1)}, ${destino.x.toFixed(1)} ${yCorredor.toFixed(1)}, ${destino.x.toFixed(1)} ${yBase.toFixed(1)}`;
  } else {
    const x1 = origem.x + NO_UNIDADE.largura / 2;
    const x2 = destino.x + NO_UNIDADE.largura / 2;
    caminho = `M ${x1.toFixed(1)} ${origem.y.toFixed(1)} C ${canalX.toFixed(1)} ${origem.y.toFixed(1)}, ${canalX.toFixed(1)} ${destino.y.toFixed(1)}, ${x2.toFixed(1)} ${destino.y.toFixed(1)}`;
  }
  return `<path d="${caminho}" class="mapa-liga" marker-end="url(#${marcador})"/>`;
}

function desenhoDaUnidade(mapa, estados) {
  const posicoes = new Map();
  const raias = [];
  const cabecalhos = [];
  const larguraConteudo =
    PAD_RAIA * 2 + POR_LINHA * NO_UNIDADE.largura + (POR_LINHA - 1) * FOLGA_X;
  const totalEntreLinhas = mapa.remissoes.length;
  const larguraCanal = Math.min(84, 24 + totalEntreLinhas * 8);
  const largura = larguraConteudo + larguraCanal + 8;
  let y = 10;

  for (const { secao, indice, nos } of mapa.secoes) {
    if (!nos.length) continue;
    const topoRaia = y;
    const linhas = Math.ceil(nos.length / POR_LINHA);
    const alturaRaia =
      26 + linhas * NO_UNIDADE.altura + Math.max(0, linhas - 1) * FOLGA_Y + 18;
    raias.push(
      `<rect x="6" y="${topoRaia}" width="${larguraConteudo}" height="${alturaRaia}" rx="12" class="mapa-raia"/>`,
    );
    cabecalhos.push(
      `<text x="${6 + PAD_RAIA}" y="${topoRaia + 18}" class="mapa-secao-titulo">${html(`${indice + 1}. ${secao.titulo}`.slice(0, 62))}</text>`,
    );
    const yInicioNos = topoRaia + 28;
    nos.forEach((item, i) => {
      const coluna = i % POR_LINHA;
      const linhaAtual = Math.floor(i / POR_LINHA);
      posicoes.set(item.artigo.id, {
        x:
          6 +
          PAD_RAIA +
          NO_UNIDADE.largura / 2 +
          coluna * (NO_UNIDADE.largura + FOLGA_X),
        y:
          yInicioNos +
          NO_UNIDADE.altura / 2 +
          linhaAtual * (NO_UNIDADE.altura + FOLGA_Y),
        coluna,
      });
    });
    y += alturaRaia + 14;
  }

  let faixaCanal = 0;
  const ligas = mapa.remissoes
    .map(({ de, para }) => {
      const pDe = posicoes.get(de.id);
      const pPara = posicoes.get(para.id);
      if (!pDe || !pPara) return "";
      const mesmaLinha = Math.abs(pDe.y - pPara.y) < 1;
      const canalX = larguraConteudo + 20 + (faixaCanal % 7) * 9;
      if (!mesmaLinha) faixaCanal += 1;
      return curvaDaUnidade(pDe, pPara, canalX, "mapa-seta-unidade");
    })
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
    <g aria-hidden="true">${raias.join("")}${cabecalhos.join("")}${ligas}${nos}</g></svg>`;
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
