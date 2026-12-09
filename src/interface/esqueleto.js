// Esqueleto comum das quatro áreas (F14a): cabeçalho com o objeto da tela e
// seu estado, uma área de trabalho e uma coluna de contexto. O objeto e o
// estado chegam já escapados; cada tela os monta com dados reais.
// Na Lei e em Revisar, o cabeçalho é compacto (`compacto`, E14): o caminho e o
// estado ficam numa linha, para o texto e o item de estudo aparecerem sem rolar.

export function cabecalhoDaPagina(
  titulo,
  {
    objeto = "",
    estado = "",
    demonstracao = false,
    extra = "",
    compacto = false,
  } = {},
) {
  const texto = `<h1>${titulo}</h1>${demonstracao ? "<small>Demonstração</small>" : ""}${objeto ? `<p class="pagina-objeto">${objeto}</p>` : ""}${estado ? `<p class="pagina-estado">${estado}</p>` : ""}${extra}`;
  return `<header class="pagina-cabecalho${compacto ? " pagina-cabecalho-linha" : ""}">${texto}</header>`;
}
