import {
  funcaoDoGrifo,
  meusGrifos,
  organizarGrifos,
  quadroDeMarcacoes,
} from "../dominio/grifos.js";
import { html } from "./elementos.js";
import { rotulosDeGrifo } from "./grifos.js";

// Meus grifos e Quadro de Prazos, Exceções e Legitimados (F14a, E08):
// lista filtrável dos trechos marcados e visão tabular automática agrupada
// por diploma ou unidade, com link direto ao artigo e exportação para impressão.

export const filtrosIniciaisDeGrifos = {
  visao: "lista",
  agrupar: "funcao",
  funcao: "todas",
  sigla: "todos",
  quadroAgrupar: "diploma",
  quadroCategoria: "todas",
};

const quantidade = (n, um, varios) => n + " " + (n === 1 ? um : varios);

export const rotulosQuadro = new Map([
  ["prazo", "Prazo"],
  ["excecao", "Exceção"],
  ["quem", "Legitimado / Quem age"],
]);

const rotulosOrigem = new Map([
  ["grifo", "Seu grifo"],
  ["conferido", "Acervo conferido"],
  ["amostra", "Acervo (amostra)"],
]);

function grupoDeBotoes(rotulo, acao, atual, opcoes) {
  const botoes = opcoes
    .map(
      ([valor, texto]) =>
        `<button type="button" data-a="${acao}/${html(valor)}" aria-pressed="${valor === atual}">${html(texto)}</button>`,
    )
    .join("");
  return `<div class="lei-diplomas lei-filtros" role="group" aria-label="${html(rotulo)}">${botoes}</div>`;
}

function quadroHtml(db, catalogo, filtros) {
  const siglaAtual = filtros.sigla ?? "todos";
  const categoriaAtual = filtros.quadroCategoria ?? "todas";
  const agruparAtual = filtros.quadroAgrupar ?? "diploma";
  const quadro = quadroDeMarcacoes(db, catalogo, {
    agrupar: agruparAtual,
    categoria: categoriaAtual,
    sigla: siglaAtual,
  });
  const categorias = [
    ["todas", `Todas (${quadro.totalDoDiploma})`],
    ...[...rotulosQuadro].map(([id, rotulo]) => [
      id,
      `${rotulo} (${quadro.porCategoria.get(id)})`,
    ]),
  ];
  const diplomas =
    quadro.siglas.length > 1
      ? grupoDeBotoes("Diploma", "grifos-diploma", siglaAtual, [
          ["todos", "Todos"],
          ...quadro.siglas.map((s) => [s, s]),
        ])
      : "";
  const controles = `${grupoDeBotoes("Categoria do quadro", "grifos-quadro-categoria", categoriaAtual, categorias)}
    ${diplomas}
    ${grupoDeBotoes("Agrupar quadro", "grifos-quadro-agrupar", agruparAtual, [
      ["diploma", "Por diploma"],
      ["unidade", "Por unidade"],
    ])}
    <div class="acoes-unidade" role="group" aria-label="Exportar quadro">
      <button type="button" data-a="caderno-quadro/imprimir">Imprimir quadro</button>
      <button type="button" data-a="caderno-quadro/baixar">Baixar quadro</button>
    </div>`;

  if (!quadro.totalGeral)
    return `<p>Nenhum prazo, exceção ou legitimado disponível ainda. Grife trechos na leitura ou na Lei usando Prazo, Exceção ou Quem age.</p>`;

  const tabelas = quadro.grupos
    .map(
      (g) => `<section class="lei-grifos-grupo">
        <h3>${html(g.rotulo)} <span class="lei-contador">${g.itens.length}</span></h3>
        <div class="quadro-rolagem">
          <table class="quadro-tabela">
            <thead><tr><th>Categoria</th><th>Trecho / regra</th><th>Dispositivo</th><th>Origem</th><th>Ação</th></tr></thead>
            <tbody>${g.itens
              .map(
                (item) => `<tr>
                  <td><span class="quadro-badge grifo-${html(item.categoria)}">${html(rotulosQuadro.get(item.categoria))}</span></td>
                  <td>${html(item.trecho)}</td>
                  <td><strong>${html(item.dispositivo.ref)}</strong></td>
                  <td><small>${html(rotulosOrigem.get(item.origem))}</small></td>
                  <td><button type="button" data-a="artigo/${html(item.dispositivo.id)}" data-lente="texto"${item.ponto ? ` data-grifo="${html(item.ponto)}"` : ""}>Abrir na Lei</button></td>
                </tr>`,
              )
              .join("")}</tbody>
          </table>
        </div>
      </section>`,
    )
    .join("");

  return `<p class="lei-nota" role="status">${quantidade(quadro.total, "item", "itens")}${quadro.total === quadro.totalGeral ? "" : " de " + quadro.totalGeral} no quadro automático.</p>
    ${controles}
    ${tabelas || "<p>Nenhum item com esses filtros.</p>"}`;
}

export function meusGrifosHtml(
  db,
  catalogo,
  filtros = filtrosIniciaisDeGrifos,
) {
  const visao = filtros.visao === "quadro" ? "quadro" : "lista";
  const seletorVisao = grupoDeBotoes(
    "Modo de visualização",
    "grifos-visao",
    visao,
    [
      ["lista", "Meus grifos"],
      ["quadro", "Quadro de prazos, exceções e legitimados"],
    ],
  );
  const titulo = `<h2 id="titulo-meus-grifos" tabindex="-1">${visao === "quadro" ? "Quadro de prazos, exceções e legitimados" : "Meus grifos"}</h2>`;

  if (visao === "quadro") {
    return `<section class="lei-meus-grifos" aria-labelledby="titulo-meus-grifos" data-quadro-marcacoes>${titulo}${seletorVisao}${quadroHtml(db, catalogo, filtros)}</section>`;
  }

  const itens = meusGrifos(db.grifos, catalogo.dispositivos.values());
  const ordem = new Map(
    catalogo.artigos.map((d, i) => [d.sigla + "|" + d.artigo, i]),
  );
  // Um diploma que deixou de ter grifos não pode prender o filtro.
  const sigla = itens.some((item) => item.d.sigla === filtros.sigla)
    ? filtros.sigla
    : "todos";
  const resultado = organizarGrifos(itens, { ...filtros, sigla }, ordem);
  if (!itens.length)
    return `<section class="lei-meus-grifos" aria-labelledby="titulo-meus-grifos">${titulo}${seletorVisao}
      <p>Você ainda não grifou nenhum trecho. Selecione um trecho na leitura de uma unidade ou direto na Lei e escolha regra, exceção, prazo ou quem age.</p></section>`;
  const funcoes = [
    ["todas", `Todas (${resultado.totalDoDiploma})`],
    ...[...rotulosDeGrifo].map(([f, rotulo]) => [
      f,
      `${rotulo} (${resultado.porFuncao.get(f)})`,
    ]),
  ];
  const diplomas =
    resultado.siglas.length > 1
      ? grupoDeBotoes("Diploma", "grifos-diploma", sigla, [
          ["todos", "Todos"],
          ...resultado.siglas.map((s) => [s, s]),
        ])
      : "";
  const controles = `${grupoDeBotoes("Função do grifo", "grifos-funcao", filtros.funcao, funcoes)}
    ${diplomas}
    ${grupoDeBotoes("Agrupar", "grifos-agrupar", filtros.agrupar, [
      ["funcao", "Por função"],
      ["artigo", "Por artigo"],
    ])}`;
  const grupos = resultado.grupos
    .map(({ chave, itens: doGrupo }) => {
      const nomeDoGrupo =
        filtros.agrupar === "artigo"
          ? html(doGrupo[0].d.sigla + ", art. " + doGrupo[0].d.artigo)
          : html(rotulosDeGrifo.get(chave));
      const linhas = doGrupo
        .map(({ grifo, d, ponto }) => {
          const canonico = catalogo.artigo(d.sigla, d.artigo) ?? d;
          const funcao = funcaoDoGrifo(grifo);
          const origem =
            filtros.agrupar === "artigo"
              ? rotulosDeGrifo.get(funcao)
              : d.sigla + ", art. " + d.artigo;
          return `<li><mark class="grifo grifo-${funcao}">${html(grifo.trecho)}</mark>
            <small>${html(origem)}</small>
            <button type="button" data-a="artigo/${html(canonico.id)}" data-lente="texto" data-grifo="${html(ponto)}" aria-label="Ver no texto: ${html(grifo.trecho)}">Ver no texto</button></li>`;
        })
        .join("");
      return `<section class="lei-grifos-grupo"><h3>${nomeDoGrupo} <span class="lei-contador">${doGrupo.length}</span></h3><ul class="lei-grifos">${linhas}</ul></section>`;
    })
    .join("");
  return `<section class="lei-meus-grifos" aria-labelledby="titulo-meus-grifos">${titulo}${seletorVisao}
    <p class="lei-nota" role="status">${quantidade(resultado.total, "grifo", "grifos")}${resultado.total === itens.length ? "" : " de " + itens.length}</p>
    ${controles}
    ${grupos || "<p>Nenhum grifo com esses filtros.</p>"}</section>`;
}
