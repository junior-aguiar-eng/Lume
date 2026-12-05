import { estadoDoArtigo } from "../dominio/revisao-artigos.js";
import { html, data } from "./elementos.js";

function horario(instante) {
  return `<time datetime="${instante.toISOString()}">${data(instante)}</time>`;
}

export function avaliacaoArtigo(db, dispositivo, now = new Date()) {
  const registro = estadoDoArtigo(db, dispositivo);
  const vencimento = registro?.card.dueAt;
  const botoes = [
    ["entendi", "Entendi"],
    ["revisar", "Preciso revisar"],
  ]
    .map(
      ([escolha, rotulo]) =>
        `<button type="button" data-a="artigo-${escolha}" data-item="${html(dispositivo.id)}" data-versao="${html(dispositivo.versaoTexto)}" aria-pressed="${registro?.escolha === escolha}">${rotulo}</button>`,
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
