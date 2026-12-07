import { html } from "./elementos.js";
import { rotulosDeEstado } from "../dominio/lei.js";

// Peças de Hoje e Progresso (F16): barras de carga, etapa fraca, unidades,
// mapa do vade-mécum, desempenho e integração. Cada uma trata a falta de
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
const inicialDoDia = new Intl.DateTimeFormat("pt-BR", { weekday: "narrow" });

// "1 nova", "2 novas"; "para revisar" e "em estudo" não variam.
function rotuloContado(estado, n) {
  const base = rotulosDeEstado.get(estado).toLowerCase();
  return n === 1 || !/a$/.test(base) ? base : base + "s";
}

function abrirMapa(item, rotulo = "Abrir o mapa do instituto") {
  if (!item.unidade) return "";
  return `<button type="button" data-a="selecionar/${html(item.unidade.id)}" data-lente="instituto">${html(rotulo)}</button>`;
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

// Etapa do mapa do instituto que mais precisa de reforço.
export function etapaFracaHtml(institutos) {
  const alvo = institutos.find((i) => i.fraca);
  if (!alvo) return "";
  const { etapa, lado, dominio } = alvo.fraca;
  const medida = dominio ? porcento(dominio) : "sem medida";
  return `<section class="hoje-reforco" aria-labelledby="titulo-reforco">
    <h2 id="titulo-reforco">Etapa para reforçar</h2>
    <p><strong>${html(etapa.etapa.titulo)}</strong> · ${html(alvo.mapa.instituto)}</p>
    <p class="lei-nota">O lado ${html(lado)} está com domínio ${html(medida)}. A etapa só conta como integrada com as camadas estudadas.</p>
    ${abrirMapa(alvo)}</section>`;
}

export function unidadesHtml(unidades) {
  if (!unidades.length) return "";
  const itens = unidades
    .map(({ unidade: u, siglas, dominio, concluida }) => {
      const meta = [
        siglas.join(" · "),
        plural(u.perguntas.length, "pergunta", "perguntas"),
        plural(u.casos.length, "caso", "casos"),
      ]
        .filter(Boolean)
        .join(" · ");
      const estado = concluida
        ? "Concluída"
        : dominio === undefined
          ? "Nova"
          : "Domínio " + porcento(dominio);
      return `<li><button type="button" data-a="selecionar/${html(u.id)}"><span class="lei-cap-titulo">${html(u.titulo)}</span><small>${html(meta)} · ${html(estado)}</small></button></li>`;
    })
    .join("");
  return `<h3>Unidades de estudo</h3><ul class="lista-disciplinas">${itens}</ul>`;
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

export function integracaoHtml(institutos) {
  if (!institutos.length)
    return "<p>Nenhum mapa de instituto disponível no acervo atual.</p>";
  return institutos
    .map((i) => {
      const iniciadas = i.etapas.filter((e) => e.situacao !== "nova").length;
      const texto = iniciadas
        ? `${i.integradas} de ${i.total} etapas integradas`
        : "Nenhuma etapa iniciada";
      const camadasLista = (i.camadas ?? [])
        .map((c) => {
          const rotulo =
            c.rotulo === c.sigla ? c.rotulo : `${c.rotulo} (${c.sigla})`;
          if (c.dominio === undefined)
            return `<li><span>${html(rotulo)}</span><span class="medida-vazia">sem medida</span></li>`;
          const fraco = c.dominio < 0.4 ? " medida-barra-fraca" : "";
          return `<li><span>${html(rotulo)}</span><span class="medida-barra${fraco}" role="img" aria-label="${html(rotulo)}: domínio de ${porcento(c.dominio)}"><span style="width:${Math.round(c.dominio * 100)}%"></span></span><strong>${porcento(c.dominio)}</strong></li>`;
        })
        .join("");
      const equilibrio = camadasLista
        ? `<ul class="integracao-camadas" aria-label="Domínio por camada normativa">${camadasLista}</ul>`
        : "";
      const fragil = i.fraca
        ? `<p class="integracao-fragil">Etapa mais frágil: <strong>${html(i.fraca.etapa.etapa.titulo)}</strong> (${html(i.fraca.lado)} · ${i.fraca.dominio ? porcento(i.fraca.dominio) : "sem medida"}). <button type="button" data-a="etapa-mapa/${html(i.fraca.etapa.etapa.id)}" data-lente="instituto" data-mapa="${html(i.mapa.id)}">Reforçar etapa</button></p>`
        : "";
      return `<div class="integracao-item" data-instituto="${html(i.mapa.id)}"><h3>${html(i.mapa.titulo)}</h3>
        <p><strong>${html(texto)}</strong></p>
        <span class="medida-barra" role="img" aria-label="${html(texto)}"><span style="width:${Math.round((i.integradas / i.total) * 100)}%"></span></span>
        ${equilibrio}${fragil}
        ${abrirMapa(i, "Abrir o mapa")}</div>`;
    })
    .join("");
}

// "Seu dia": o que já foi feito hoje frente ao que ainda vence, a sequência
// de dias com estudo e a última semana. Tudo vem do histórico; sem estudo, o
// bloco convida a começar em vez de mostrar zeros.
export function seuDiaHtml(ritmo, faltam) {
  const total = ritmo.hoje + faltam;
  const parte = total ? ritmo.hoje / total : 0;
  const cumprido = ritmo.hoje > 0 && faltam === 0;
  const frase = cumprido
    ? "Fila de hoje concluída. Bom trabalho."
    : faltam
      ? `Faltam ${plural(faltam, "item", "itens")} na fila de hoje.`
      : "Nada vence hoje. Uma leitura nova mantém o ritmo.";
  const sequencia = ritmo.sequencia
    ? `<strong>${ritmo.sequencia}</strong> ${ritmo.sequencia === 1 ? "dia seguido" : "dias seguidos"}`
    : "Sem sequência ainda";
  const dias = ritmo.dias
    .map((d) => {
      const nome = diaCompleto.format(d.data);
      return `<li class="${d.feito ? "semana-feito" : ""}${d.hoje ? " semana-hoje" : ""}"><span aria-hidden="true">${html(inicialDoDia.format(d.data).toUpperCase())}</span><i aria-hidden="true"></i><span class="oculto">${html(nome)}: ${d.feito ? "houve estudo" : "sem estudo"}</span></li>`;
    })
    .join("");
  return `<section class="seu-dia${cumprido ? " seu-dia-cumprido" : ""}" aria-labelledby="titulo-seu-dia" data-agenda>
    <div class="anel" role="img" aria-label="${ritmo.hoje} ${ritmo.hoje === 1 ? "item feito" : "itens feitos"} hoje${total ? ` de ${total}` : ""}">
      <svg viewBox="0 0 36 36" aria-hidden="true"><circle class="anel-fundo" cx="18" cy="18" r="15.9155"/><circle class="anel-valor" cx="18" cy="18" r="15.9155" pathLength="100" style="--parte:${(parte * 100).toFixed(1)}"/></svg>
      <strong>${ritmo.hoje}</strong><span>hoje</span></div>
    <div class="seu-dia-texto"><h2 id="titulo-seu-dia">Seu dia</h2><p>${html(frase)}</p><p class="seu-dia-sequencia">${sequencia}</p></div>
    <ol class="semana" aria-label="Últimos 7 dias">${dias}</ol></section>`;
}
