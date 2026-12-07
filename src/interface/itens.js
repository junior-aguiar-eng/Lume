import { textoDoLeitor } from "../dominio/grifos.js";
import { notas, previsoes } from "../dominio/revisao.js";
import { html, intervalo } from "./elementos.js";
import { fundamentos } from "./fundamentos.js";
import { linhasDaNorma } from "./grifos.js";
import { zonasDoTexto } from "./lei.js";

// Apresentação dos tipos de item (D11): pergunta aberta, lacuna e certo ou
// errado. Os três usam a mesma revelação e as mesmas quatro notas.
const rotulos = new Map([
  ["aberta", "Pergunta"],
  ["lacuna", "Lacuna"],
  ["certo-errado", "Certo ou errado"],
]);

export const tipoDoItem = (p) => p.tipo ?? "aberta";
export const rotuloDoTipo = (p) => rotulos.get(tipoDoItem(p));

export function enunciadoDoItem(p) {
  const pendente =
    p.situacao === "pendente"
      ? '<p class="item-pendente">Item pendente de conferência humana</p>'
      : "";
  if (tipoDoItem(p) === "lacuna") {
    const [antes, depois] = p.texto.split(/_{3,}/);
    return (
      pendente +
      `<p class="item-tipo">Complete a lacuna</p><p>${html(antes)}<span class="lacuna"><span class="oculto">lacuna</span></span>${html(depois)}</p>`
    );
  }
  if (tipoDoItem(p) === "certo-errado")
    return (
      pendente +
      `<p class="item-tipo">Certo ou errado?</p><p>${html(p.texto)}</p>`
    );
  return pendente + html(p.texto);
}

// Texto do dispositivo, com a expressão decisiva destacada quando houver.
function letraDestacada(d, trecho) {
  const integral = textoDoLeitor(d.contexto || d.texto);
  const texto =
    !trecho || integral.includes(trecho) ? integral : textoDoLeitor(d.texto);
  const inicio = trecho ? texto.indexOf(trecho) : -1;
  const marcas =
    inicio < 0
      ? []
      : [{ inicio, fim: inicio + trecho.length, classe: "decisivo" }];
  return linhasDaNorma(texto, marcas, zonasDoTexto(texto, d));
}

// Depois de revelar: a letra da lei aberta, o trecho decisivo, a troca do
// certo ou errado e a pegadinha, quando o item a registra. Na sessão de
// estudo, sem o atalho para a Lei, que interromperia o percurso.
function blocoDaLetra(d, trecho, abrirNaLei) {
  const titulo = `${html(d.sigla)}, art. ${html(d.artigo)}`;
  const abrir = abrirNaLei
    ? `<button type="button" data-a="artigo/${html(d.id)}">Abrir na Lei</button>`
    : "";
  return `<section class="letra-do-item" data-letra="${html(d.id)}"><h3>${titulo}</h3>
    <div class="norma-integral">${letraDestacada(d, trecho)}</div>
    <p class="letra-acoes">${abrir}<a href="${html(d.url)}" target="_blank" rel="noopener noreferrer">Fonte oficial · ${titulo}</a></p></section>`;
}

export function letraDoItem(p, dispositivos, abrirNaLei = true) {
  const principalId = p.trecho?.fonte ?? p.fontes[0];
  const d = dispositivos.get(principalId);
  if (!d) return "";
  const extras = (p.fontes ?? [])
    .filter((id) => id !== principalId)
    .map((id) => dispositivos.get(id))
    .filter(Boolean)
    .map((extra) => blocoDaLetra(extra, undefined, abrirNaLei))
    .join("");
  const troca = p.troca
    ? `<p class="item-troca">A afirmação troca “${html(p.troca.de)}” por “${html(p.troca.para)}”.</p>`
    : "";
  const pegadinha = p.pegadinha
    ? `<p class="item-pegadinha"><strong>Pegadinha comum:</strong> ${html(p.pegadinha)}</p>`
    : "";
  return `${blocoDaLetra(d, p.trecho?.texto, abrirNaLei)}${extras}${troca}${pegadinha}`;
}

// Com trecho decisivo (lacuna, certo ou errado), a letra da lei fica aberta.
// Nos casos, o fundamento legal também já aparece aberto após a tentativa.
export function solucao(
  item,
  dispositivos,
  titulo = "Resposta essencial",
  abrirNaLei = false,
  fundamentoAberto = false,
) {
  return `<section class="solucao"><h2 data-resposta tabindex="-1">${html(titulo)}</h2><p>${html(item.resposta)}</p><h3>Elementos para conferir</h3><ul>${item.essenciais.map((criterio) => "<li>" + html(criterio) + "</li>").join("")}</ul>
    ${item.trecho || abrirNaLei ? letraDoItem(item, dispositivos, abrirNaLei) : fundamentos(item.fontes, dispositivos, fundamentoAberto)}</section>`;
}

export function editor(s, id) {
  const texto = s.rascunhos?.[id] ?? "";
  return `<details class="estudo-rascunho"${texto ? " open" : ""}><summary>Escrever resposta</summary>
    <label>Seu rascunho<textarea name="rascunho" data-item="${html(id)}" rows="4">
${html(texto)}</textarea></label>
    <small role="status" data-status-rascunho></small></details>`;
}

const criterios = {
  1: "Esqueci ou omiti algo que muda a solução.",
  2: "Lembrei todos os elementos essenciais com grande esforço.",
  3: "Lembrei a resposta essencial com esforço normal.",
  4: "Respondi de imediato e com segurança.",
};
// Cada nota mostra quando o item volta (seção 4.1).
export function avaliacoes(id, card, now) {
  const vencimentos = previsoes(card, now);
  return `<div class="avaliacoes">${[...notas]
    .map(
      ([n, rotulo]) =>
        `<div><button data-a="${n}" data-item="${html(id)}" aria-describedby="intervalo-${n} criterio-${n}" aria-keyshortcuts="${n}">
      <kbd aria-hidden="true">${n}</kbd>${html(rotulo)}</button><small class="intervalo" id="intervalo-${n}" data-intervalo="${n}">Volta em ${intervalo(now, vencimentos.get(n))}.</small><small id="criterio-${n}">${criterios[n]}</small></div>`,
    )
    .join("")}</div>`;
}
