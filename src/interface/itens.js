import { textoDoLeitor } from "../dominio/grifos.js";
import { html } from "./elementos.js";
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
export function letraDoItem(p, dispositivos, abrirNaLei = true) {
  const d = dispositivos.get(p.trecho?.fonte ?? p.fontes[0]);
  if (!d) return "";
  const titulo = `${html(d.sigla)}, art. ${html(d.artigo)}`;
  const troca = p.troca
    ? `<p class="item-troca">A afirmação troca “${html(p.troca.de)}” por “${html(p.troca.para)}”.</p>`
    : "";
  const pegadinha = p.pegadinha
    ? `<p class="item-pegadinha"><strong>Pegadinha comum:</strong> ${html(p.pegadinha)}</p>`
    : "";
  const abrir = abrirNaLei
    ? `<button type="button" data-a="artigo/${html(d.id)}">Abrir na Lei</button>`
    : "";
  return `<section class="letra-do-item" data-letra="${html(d.id)}"><h3>${titulo}</h3>
    <div class="norma-integral">${letraDestacada(d, p.trecho?.texto)}</div>${abrir}</section>${troca}${pegadinha}`;
}
