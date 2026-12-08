const caracteres = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
export const html = (valor) =>
  String(valor).replace(/[&<>"']/g, (c) => caracteres[c]);
// Sigla do diploma como sufixo de classe CSS (diploma-cc, diploma-cpc…).
export const classeDaSigla = (sigla) =>
  html(
    String(sigla)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-"),
  );
export function btn(acao, rotulo, principal = true, item, descricao) {
  const alvo = item === undefined ? "" : ` data-item="${html(item)}"`;
  const ajuda = descricao ? ` aria-describedby="${html(descricao)}"` : "";
  return `<button data-a="${html(acao)}"${alvo}${ajuda} class="${principal ? "main" : ""}">${html(rotulo)}</button>`;
}
export const data = (d) =>
  d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
export const fonte = (dispositivo) =>
  `<a href="${html(dispositivo.url)}" target="_blank" rel="noopener noreferrer">${html(dispositivo.ref)}</a>`;

// Intervalo até o próximo vencimento, em linguagem curta.
export function intervalo(de, ate) {
  const minutos = Math.max(1, Math.round((ate - de) / 6e4));
  if (minutos < 60) return minutos + " min";
  const horas = Math.round(minutos / 60);
  if (horas < 24) return horas + " h";
  const dias = Math.round(horas / 24);
  if (dias < 45) return dias === 1 ? "1 dia" : dias + " dias";
  const meses = Math.round(dias / 30);
  if (meses < 12) return meses === 1 ? "1 mês" : meses + " meses";
  const anos = Math.round(dias / 365);
  return anos === 1 ? "1 ano" : anos + " anos";
}

const focaveisSeletor =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

// Contém Tab e Shift+Tab dentro de um diálogo modal aberto (D21, WAI-ARIA APG).
export function conterFocoNoDialogo(dialogo) {
  dialogo.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || !dialogo.open) return;
    const doc = dialogo.ownerDocument;
    const focaveis = [...dialogo.querySelectorAll(focaveisSeletor)].filter(
      (el) => !el.hidden && el.getClientRects().length > 0,
    );
    if (!focaveis.length) {
      e.preventDefault();
      return;
    }
    const primeiro = focaveis[0];
    const ultimo = focaveis.at(-1);
    if (e.shiftKey) {
      if (
        !dialogo.contains(doc.activeElement) ||
        doc.activeElement === primeiro ||
        doc.activeElement === dialogo
      ) {
        e.preventDefault();
        ultimo.focus();
      }
    } else if (
      !dialogo.contains(doc.activeElement) ||
      doc.activeElement === ultimo
    ) {
      e.preventDefault();
      primeiro.focus();
    }
  });
}
