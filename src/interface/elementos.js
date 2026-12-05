const caracteres = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
export const html = (valor) =>
  String(valor).replace(/[&<>"']/g, (c) => caracteres[c]);
export function btn(acao, rotulo, principal = true, item, descricao) {
  const alvo = item === undefined ? "" : ` data-item="${html(item)}"`;
  const ajuda = descricao ? ` aria-describedby="${html(descricao)}"` : "";
  return `<button data-a="${html(acao)}"${alvo}${ajuda} class="${principal ? "main" : ""}">${html(rotulo)}</button>`;
}
export const data = (d) =>
  d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
export const fonte = (dispositivo) =>
  `<a href="${html(dispositivo.url)}" target="_blank" rel="noopener noreferrer">${html(dispositivo.ref)}</a>`;
