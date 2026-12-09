import { conexoesDoArtigo } from "../dominio/conexoes.js";
import { rotulosDeEstado, situacaoDoArtigo } from "../dominio/lei.js";
import { conceitosDoArtigo } from "../dominio/mapa-instituto.js";
import { nomeDaLei } from "../dados/diplomas.js";
import { html } from "./elementos.js";

// O que mexe no artigo, no painel da Lei seca completa (R05): a lista das
// normas ligadas, com o papel de cada ligação. O desenho radial saiu.

const nome = (d) => d.sigla + ", art. " + d.artigo;
const classeDoEstado = new Map([
  ["nova", "estado-novo"],
  ["em estudo", "estado-estudado"],
  ["para revisar", "estado-vencido"],
  ["dominada", "estado-dominado"],
]);

function estadoDoArtigoNaLei(db, catalogo, d, now) {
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

// Conexões do artigo no painel da Lei: conceito do mapa (quando houver) e a
// lista com o papel de cada ligação.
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
  const titulo = `<h3 id="painel-conexoes">O que mexe neste artigo ${total ? `<span class="lei-contador">${total}</span>` : ""}</h3>`;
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
  return `<section class="lei-conexoes-bloco" aria-labelledby="painel-conexoes">${titulo}${conceitoBloco}${pertence}
    <ul class="lei-conexoes mapa-lista">${itens}</ul>${ausentes}</section>`;
}
