import { estadoDoArtigo } from "../dominio/revisao-artigos.js";
import { html, data } from "./elementos.js";

function horario(instante) {
  return `<time datetime="${instante.toISOString()}">${data(instante)}</time>`;
}

// Com `avancar`, a avaliação também leva ao artigo seguinte (Lei por instituto).
export function avaliacaoArtigo(
  db,
  dispositivo,
  now = new Date(),
  { avancar = false } = {},
) {
  const registro = estadoDoArtigo(db, dispositivo);
  const vencimento = registro?.card.dueAt;
  const botoes = [
    ["entendi", avancar ? "Entendi, próximo" : "Entendi"],
    ["revisar", avancar ? "Revisar depois" : "Preciso revisar"],
  ]
    .map(
      ([escolha, rotulo]) =>
        `<button type="button" data-a="artigo-${escolha}" data-item="${html(dispositivo.id)}" data-versao="${html(dispositivo.versaoTexto)}"${avancar ? " data-avancar" : ""} aria-pressed="${registro?.escolha === escolha}">${rotulo}</button>`,
    )
    .join("");
  const proxima =
    vencimento &&
    (vencimento <= now
      ? "Disponível para revisar agora."
      : "Próxima revisão deste artigo: " + horario(vencimento) + ".");
  return `<div class="avaliacao-artigo" data-avaliacao-artigo="${html(dispositivo.id)}" role="group" aria-label="Avaliação de ${html(dispositivo.ref)}">
    <div class="escolhas-artigo">${botoes}</div>${proxima ? '<small class="agenda-do-artigo">' + proxima + "</small>" : ""}</div>`;
}
