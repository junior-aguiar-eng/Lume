import { html } from "./elementos.js";
import { classeDaLinha } from "./grifos.js";

export function artigoIntegral(texto) {
  return texto
    .split(/(\r?\n)/)
    .map((linha) =>
      !linha || linha.endsWith("\n")
        ? linha
        : `<span class="${classeDaLinha(linha)}">${html(linha)}</span>`,
    )
    .join("");
}

export function fundamentos(ids, dispositivos) {
  const itens = (Array.isArray(ids) ? ids : [])
    .filter((id) => typeof id === "string")
    .map((id) => {
      const d = dispositivos.get(id);
      if (!d) return `<p>${html(id)} (fonte fora do acervo)</p>`;
      const titulo = `${html(d.sigla)}, art. ${html(d.artigo)}`;
      const rotulo =
        d.tipo === "sintese" && !d.contexto
          ? "Síntese editorial"
          : "Texto legal integral";
      return `<section class="fundamento"><h4>${titulo}</h4><small>${rotulo}</small>
        <div class="norma-integral">${artigoIntegral(d.contexto || d.texto)}</div>
        <a href="${html(d.url)}" target="_blank" rel="noopener">Fonte oficial · ${titulo}</a></section>`;
    });
  return itens.length
    ? `<details class="fundamentos-item"><summary>Ver fundamento</summary>${itens.join("")}</details>`
    : "";
}
