import {
  funcaoDoGrifo,
  meusGrifos,
  organizarGrifos,
} from "../dominio/grifos.js";
import { html } from "./elementos.js";
import { rotulosDeGrifo } from "./grifos.js";

// Meus grifos (F14a): todos os trechos marcados pelo estudante, agrupados
// por função ou por artigo, com filtros e o retorno ao ponto do texto.

export const filtrosIniciaisDeGrifos = {
  agrupar: "funcao",
  funcao: "todas",
  sigla: "todos",
};

const quantidade = (n, um, varios) => n + " " + (n === 1 ? um : varios);

function grupoDeBotoes(rotulo, acao, atual, opcoes) {
  const botoes = opcoes
    .map(
      ([valor, texto]) =>
        `<button type="button" data-a="${acao}/${html(valor)}" aria-pressed="${valor === atual}">${html(texto)}</button>`,
    )
    .join("");
  return `<div class="lei-diplomas lei-filtros" role="group" aria-label="${html(rotulo)}">${botoes}</div>`;
}

export function meusGrifosHtml(
  db,
  catalogo,
  filtros = filtrosIniciaisDeGrifos,
) {
  const itens = meusGrifos(db.grifos, catalogo.dispositivos.values());
  const ordem = new Map(
    catalogo.artigos.map((d, i) => [d.sigla + "|" + d.artigo, i]),
  );
  // Um diploma que deixou de ter grifos não pode prender o filtro.
  const sigla = itens.some((item) => item.d.sigla === filtros.sigla)
    ? filtros.sigla
    : "todos";
  const resultado = organizarGrifos(itens, { ...filtros, sigla }, ordem);
  const titulo = `<h2 id="titulo-meus-grifos" tabindex="-1">Meus grifos</h2>`;
  if (!itens.length)
    return `<section class="lei-meus-grifos" aria-labelledby="titulo-meus-grifos">${titulo}
      <p>Você ainda não grifou nenhum trecho. Selecione um trecho na leitura de uma unidade e escolha regra, exceção, prazo ou quem age.</p></section>`;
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
  return `<section class="lei-meus-grifos" aria-labelledby="titulo-meus-grifos">${titulo}
    <p class="lei-nota" role="status">${quantidade(resultado.total, "grifo", "grifos")}${resultado.total === itens.length ? "" : " de " + itens.length}</p>
    ${controles}
    ${grupos || "<p>Nenhum grifo com esses filtros.</p>"}</section>`;
}
