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

const icones = {
  revisar: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4h-4" />',
  lei: '<path d="M5 4.5h9.5L19 9v10.5H5zM14 4.5V9h5M8.5 13h7m-7 3h5" />',
  ferramenta:
    '<path d="M5 5h5v5H5zM14 14h5v5h-5zM7.5 10v6.5H14M16.5 14V7.5H10" />',
  caso: '<path d="M4 7.5h16v11H4zM9 7.5V5h6v2.5M4 12h16" />',
  mapa: '<path d="M4 6.5 9 4.5l6 2 5-2v13l-5 2-6-2-5 2zM9 4.5v13m6-11v13" />',
  grifo: '<path d="m14.5 4.5 5 5L9 20H4v-5zM12 7l5 5" />',
  sessao: '<path d="M5 5h14v14H5zM8.5 9h7m-7 3h7m-7 3h4" />',
};

// Linha de ação (Hoje e índice da Lei, revisão 3.0): ícone, título, apoio e,
// à direita, a medida. O apoio chega já escapado (pode trazer <time>).
export function linhaDeAcao(acao, icone, titulo, apoio, medida = "") {
  return `<li><button type="button" class="linha-acao" data-a="${html(acao)}">
    <svg class="linha-acao-icone" aria-hidden="true" viewBox="0 0 24 24">${icones[icone]}</svg>
    <span class="linha-acao-texto"><span class="linha-acao-titulo">${html(titulo)}</span><small>${apoio}</small></span>
    ${medida ? `<span class="linha-acao-medida">${html(medida)}</span>` : ""}<span class="lei-seta" aria-hidden="true">›</span></button></li>`;
}
