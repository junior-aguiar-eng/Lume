import { html } from "./elementos.js";

// Esqueleto comum das quatro áreas (F14a): cabeçalho com o objeto da tela e
// seu estado, uma área de trabalho e uma coluna de contexto. O objeto e o
// estado chegam já escapados; cada tela os monta com dados reais.
//
// Com `trilha`, o cabeçalho vira o hero (F16): os quatro passos do método
// (ler, recordar, aplicar, revisar), cada um com a medida real do estudante.
// A trilha informa; não repete a navegação. Sem dado, o passo diz isso.
// Na Lei e em Revisar, o hero é compacto (`compacto`, E14): o caminho e o
// estado ficam numa linha, para o texto e o item de estudo aparecerem sem rolar.

function medida(passo) {
  if (passo.id === "revisar")
    return passo.valor
      ? `<strong>${passo.valor}</strong> ${passo.valor === 1 ? "vencido" : "vencidos"}`
      : "<strong>Em dia</strong>";
  if (!passo.total) return "<strong>—</strong> sem acervo";
  return `<strong>${passo.valor}</strong> de ${passo.total} <span>${html(passo.unidade)}</span>`;
}

export function trilhaHtml(trilha, ativo) {
  return `<ol class="hero-trilha" aria-label="Trilha do método">${trilha
    .map((passo, i) => {
      const atual = passo.id === ativo;
      return `<li class="hero-passo${atual ? " hero-passo-ativo" : ""}${passo.alerta ? " hero-passo-alerta" : ""}" data-passo="${html(passo.id)}">
      <div class="hero-no"${atual ? ' aria-current="step"' : ""}>
        <span class="hero-marca" aria-hidden="true">${i + 1}</span>
        <span class="hero-rotulo">${html(passo.rotulo)}</span>
        <span class="hero-valor">${medida(passo)}</span>
      </div></li>`;
    })
    .join("")}</ol>`;
}

export function cabecalhoDaPagina(
  titulo,
  {
    objeto = "",
    estado = "",
    demonstracao = false,
    extra = "",
    trilha,
    ativo,
    compacto = false,
  } = {},
) {
  const texto = `<h1>${titulo}</h1>${demonstracao ? "<small>Demonstração</small>" : ""}${objeto ? `<p class="pagina-objeto">${objeto}</p>` : ""}${estado ? `<p class="pagina-estado">${estado}</p>` : ""}${extra}`;
  if (!trilha)
    return `<header class="pagina-cabecalho${compacto ? " pagina-cabecalho-linha" : ""}">${texto}</header>`;
  return `<header class="pagina-cabecalho pagina-hero${compacto ? " pagina-hero-linha" : ""}"><div class="hero-texto">${texto}</div>${trilhaHtml(trilha, ativo)}</header>`;
}
