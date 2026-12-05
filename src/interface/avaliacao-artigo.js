import { estadoDoArtigo } from "../dominio/revisao-artigos.js";
import { html, data } from "./elementos.js";
import { artigoIntegral } from "./fundamentos.js";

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

export function agendaArtigos(db, dispositivos, now) {
  const itens = [];
  let futuro = "";
  for (const d of dispositivos) {
    const vencimento = estadoDoArtigo(db, d).card.dueAt;
    if (vencimento > now) {
      futuro = `<p class="proximo-artigo">Próximo artigo: <strong>${html(d.ref)}</strong> · ${horario(vencimento)}.</p>`;
      break;
    }
    const tipo =
      d.tipo === "sintese" && !d.contexto
        ? "Síntese editorial"
        : "Texto legal integral";
    itens.push(`<li data-artigo-agendado="${html(d.id)}">
      <h3>${html(d.ref)}</h3>
      <details data-lei-artigo="${html(d.id)}"><summary>Ler artigo</summary><small>${tipo}</small>
      <div class="norma-integral">${artigoIntegral(d.contexto || d.texto)}</div></details>
      ${avaliacaoArtigo(db, d, now)}</li>`);
  }
  return `<section id="agenda-artigos" class="agenda-artigos" data-agenda aria-labelledby="titulo-agenda-artigos">
    <h2 id="titulo-agenda-artigos" tabindex="-1">Artigos para revisar</h2>
    ${itens.length ? "<ul>" + itens.join("") + "</ul>" : ""}
    ${futuro || (!itens.length ? "<p>Nenhum artigo agendado.</p>" : "")}</section>`;
}
