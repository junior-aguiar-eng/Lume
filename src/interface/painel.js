import { html } from "./elementos.js";

// Peças do Progresso (F16, R09): barras de carga e últimos 7 dias. Cada uma
// trata a falta de dado com uma frase, nunca com um número fictício.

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
  const resumo = `<p class="carga-resumo">Total previsto: <strong>${plural(carga.total, "item", "itens")}</strong>${carga.atrasados.total ? ` (${plural(carga.atrasados.total, "pendente", "pendentes")} agora)` : ""}.</p>`;
  const legenda = `<ul class="carga-legenda" aria-hidden="true"><li><i class="legenda-agora"></i>Agora (pendentes em Revisar)</li><li><i class="legenda-futuro"></i>Previstos nos próximos dias (perguntas, artigos, casos e contrastes)</li></ul>`;
  return `${resumo}<ol class="carga-barras" aria-label="Revisões por dia">${colunas.join("")}</ol>${legenda}`;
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
