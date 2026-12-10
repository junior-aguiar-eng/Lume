import { html } from "./elementos.js";
import { rotulosDeEstado } from "../dominio/lei.js";

// Peças do Progresso (F16, R09): barras de carga, últimos 7 dias, mapa do
// vade-mécum e desempenho. Cada uma trata a falta de
// dado com uma frase, nunca com um número fictício.

const porcento = (v) => Math.round(v * 100) + "%";
const semana = new Intl.DateTimeFormat("pt-BR", { weekday: "short" });
const diaCurto = {
  format: (data) => semana.format(data).replace(".", "") + " " + data.getDate(),
};
const diaCompleto = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
const plural = (n, um, varios) => n + " " + (n === 1 ? um : varios);

// "1 nova", "2 novas"; "para revisar" e "em estudo" não variam.
function rotuloContado(estado, n) {
  const base = rotulosDeEstado.get(estado).toLowerCase();
  return n === 1 || !/a$/.test(base) ? base : base + "s";
}

function detalheDoDia(d) {
  return [
    d.perguntas && plural(d.perguntas, "pergunta", "perguntas"),
    d.artigos && plural(d.artigos, "artigo", "artigos"),
    d.casos && plural(d.casos, "caso integrado", "casos integrados"),
    d.contrastes && plural(d.contrastes, "contraste", "contrastes"),
  ]
    .filter(Boolean)
    .join(", ");
}

// Barras dos próximos dias; a coluna "Agora" reúne o que já venceu.
export function cargaEmBarras(carga, compacto = false) {
  if (!carga.total)
    return "<p>Ainda não há revisões agendadas. Elas aparecem depois da primeira leitura com perguntas respondidas.</p>";
  const coluna = (rotulo, nome, dados, atrasado) => {
    const altura = dados.total
      ? Math.max(8, Math.round((dados.total / carga.maximo) * 100))
      : 0;
    const texto = dados.total ? detalheDoDia(dados) : "nada agendado";
    return `<li class="carga-barra${atrasado ? " carga-barra-agora" : ""}"><span class="carga-valor" aria-hidden="true">${dados.total || ""}</span>
      <span class="carga-coluna" aria-hidden="true"><span style="height:${altura}%"></span></span>
      <span class="carga-rotulo" aria-hidden="true">${rotulo}</span><span class="oculto">${html(nome)}: ${html(texto)}</span></li>`;
  };
  const colunas = [
    coluna(compacto ? "Já" : "Agora", "Agora", carga.atrasados, true),
    ...carga.dias.map((d) =>
      coluna(
        compacto
          ? semana.format(d.data)[0].toUpperCase() + "<br>" + d.data.getDate()
          : diaCurto.format(d.data),
        diaCompleto.format(d.data),
        d,
        false,
      ),
    ),
  ];
  const resumo = `<p class="carga-resumo">Total previsto: <strong>${plural(carga.total, "item", "itens")}</strong>${carga.atrasados.total ? ` (${plural(carga.atrasados.total, "já vencido", "já vencidos")} agora)` : ""}.</p>`;
  const legenda = `<ul class="carga-legenda" aria-hidden="true"><li><i class="legenda-agora"></i>Agora (já vencidos)</li><li><i class="legenda-futuro"></i>Previstos nos próximos dias (perguntas, artigos, casos e contrastes)</li></ul>`;
  return `${resumo}<ol class="carga-barras" aria-label="Revisões por dia">${colunas.join("")}</ol>${legenda}`;
}

// Cada artigo é um quadrado; a cor segue o estado de estudo, o mesmo em
// todas as telas. O quadrado abre o artigo na Lei.
export function valeMecumHtml(diplomas) {
  if (!diplomas.length)
    return "<p>Nenhum artigo disponível no acervo atual.</p>";
  return diplomas
    .map((g) => {
      const total = g.artigos.length + (g.importados ?? 0);
      const resumo = [...Object.entries(g.contagem)]
        .filter(([, n]) => n)
        .map(([estado, n]) => `${n} ${rotuloContado(estado, n)}`)
        .join(", ");
      const importados = g.importados
        ? ` ${plural(g.importados, "artigo importado ainda sem estudo, com conferência pendente, está", "artigos importados ainda sem estudo, com conferência pendente, estão")} só na Lei.`
        : "";
      const quadrados = g.artigos
        .map(
          ({ artigo, estado }) =>
            `<li><button type="button" class="vm-no" data-estado="${html(estado)}" data-a="artigo/${html(artigo.id)}" aria-label="${html(artigo.sigla + ", art. " + artigo.artigo + ": " + rotulosDeEstado.get(estado))}" title="${html(artigo.sigla + ", art. " + artigo.artigo + " · " + rotulosDeEstado.get(estado))}"></button></li>`,
        )
        .join("");
      return `<div class="vm-diploma" data-diploma="${html(g.sigla.toLowerCase())}"><h3>${html(g.diploma)} <small>${html(g.sigla)} · ${plural(total, "artigo", "artigos")}</small></h3>
        <ul class="vm-grade">${quadrados}</ul><p class="lei-nota">${html(resumo ? resumo + "." : "")}${html(importados)}</p></div>`;
    })
    .join("");
}

const nomesDosTipos = [
  ["perguntas", "Perguntas em revisão"],
  ["artigos", "Artigos relidos"],
  ["casos", "Casos"],
];

export function desempenhoHtml(desempenho) {
  if (!Object.values(desempenho).some((t) => t.total))
    return "<p>Ainda sem avaliações para comparar os tipos de item.</p>";
  const linhas = nomesDosTipos
    .map(([chave, rotulo]) => {
      const t = desempenho[chave];
      if (!t.total)
        return `<li><span>${rotulo}</span><span class="medida-vazia">sem dados</span></li>`;
      const v = t.acertos / t.total;
      return `<li><span>${rotulo}</span><span class="medida-barra" role="img" aria-label="${rotulo}: ${t.acertos} de ${t.total}, ${porcento(v)}"><span style="width:${Math.round(v * 100)}%"></span></span><strong>${t.acertos} de ${t.total}</strong></li>`;
    })
    .join("");
  return `<ul class="desempenho">${linhas}</ul><p class="lei-nota">Acertos autodeclarados em revisões, artigos relidos e casos avaliados.</p>`;
}

// Últimos 7 dias (R09): um marco por dia, cheio quando houve estudo.
export function semanaHtml(ritmo) {
  const dias = ritmo.dias
    .map((d) => {
      const nome = diaCompleto.format(d.data);
      return `<li class="${d.feito ? "semana-feito" : ""}${d.hoje ? " semana-hoje" : ""}"><i aria-hidden="true"></i><span aria-hidden="true">${html(semana.format(d.data).replace(".", ""))}</span><span class="oculto">${html(nome)}: ${d.feito ? "houve estudo" : "sem estudo"}</span></li>`;
    })
    .join("");
  const sequencia = ritmo.sequencia
    ? `<p class="lei-nota">${plural(ritmo.sequencia, "dia seguido", "dias seguidos")} com estudo.</p>`
    : "";
  return `<ol class="semana" aria-label="Últimos 7 dias">${dias}</ol>${sequencia}`;
}
