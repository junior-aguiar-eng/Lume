import { nomeDaLei } from "../dados/diplomas.js";
import {
  casoPodeSerAvaliado,
  casoPelaChave,
  casosDoCapitulo,
  ultimoResultado,
} from "../dominio/casos-do-capitulo.js";
import {
  capituloDoArtigo,
  capituloSeguinte,
  estruturaDoInstituto,
} from "../dominio/instituto.js";
import { html } from "./elementos.js";
import { solucao } from "./itens.js";

// Fixar o capítulo (E17, D34): depois de ler, o estudante aplica a lei em casos.
// Estas funções só desenham; quais casos tocam o capítulo vem de
// dominio/casos-do-capitulo.js, e o registro do resultado, do domínio.

const juntar = (partes, separador = ", ") =>
  partes.length < 2
    ? (partes[0] ?? "")
    : partes.slice(0, -1).join(separador) + " e " + partes.at(-1);

// A primeira frase dos fatos, curta, para reconhecer o caso na lista.
function resumo(fatos) {
  const frase = fatos.split(/(?<=[.!?])\s/)[0];
  if (frase.length <= 120) return frase;
  return frase.slice(0, 118).replace(/\s\S*$/, "") + "…";
}

// "Cruza com Código de Processo Civil, arts. 615 e 616 (nenhum estudado)": as
// fontes de fora, por lei, com o que ainda falta estudar.
function textoDasFontes(fora) {
  const porLei = Map.groupBy(fora, (a) => nomeDaLei(a.dispositivo).nome);
  const leis = [...porLei].map(([lei, itens]) => {
    const faltam = itens.filter((a) => !a.estudado);
    const situacao = !faltam.length
      ? "todos estudados"
      : faltam.length === itens.length
        ? "nenhum estudado"
        : "ainda não estudados: " + juntar(faltam.map((a) => a.artigo));
    return `${lei}, ${itens.length === 1 ? "art." : "arts."} ${juntar(itens.map((a) => a.artigo))} (${situacao})`;
  });
  return "Cruza com " + juntar(leis, "; ") + ".";
}

// "Libera quando você ler também Código de Processo Civil, arts. 615 e 616":
// o que falta ler, por lei, para abrir o caso que cruza.
function textoDaTrava(fora) {
  const faltam = fora.filter((a) => !a.estudado);
  const porLei = Map.groupBy(faltam, (a) => nomeDaLei(a.dispositivo).nome);
  const leis = [...porLei].map(
    ([lei, itens]) =>
      `${lei}, ${itens.length === 1 ? "art." : "arts."} ${juntar(itens.map((a) => a.artigo))}`,
  );
  return "Libera quando você ler também " + juntar(leis, "; ") + ".";
}

function linhaDoCaso(db, item) {
  const { caso, container, fora } = item;
  const resultado = ultimoResultado(db, item);
  const n = caso.quesitos.length;
  if (!item.liberado)
    return `<li><div class="lei-caso lei-caso-trancado" data-caso="${html(container.id + "/" + caso.id)}" data-trancado>
    <strong>${html(resumo(caso.fatos))}</strong>
    <small>${n} ${n === 1 ? "quesito" : "quesitos"}</small>
    <small class="lei-caso-fora">${html(textoDaTrava(fora))}</small></div></li>`;
  return `<li><button type="button" class="lei-caso" data-a="instituto-caso/${html(container.id)}/${html(caso.id)}" data-caso="${html(container.id + "/" + caso.id)}">
    <strong>${html(resumo(caso.fatos))}</strong>
    <small>${n} ${n === 1 ? "quesito" : "quesitos"}${resultado ? ` · último resultado: ${resultado.acerto ? "acertei" : "preciso rever"}` : ""}</small>
    ${fora.length ? `<small class="lei-caso-fora">${html(textoDasFontes(fora))}</small>` : ""}</button></li>`;
}

// O bloco ao fim do capítulo: os casos que pedem só o que há nele, os que
// cruzam capítulos (abertos depois de ler as normas de fora) e o caminho
// para o seguinte.
export function fixarOCapitulo(db, catalogo, instituto, d) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const capitulo = capituloDoArtigo(estrutura, d);
  if (!capitulo || !estrutura.completa) return "";
  const { proprios, cruzam } = casosDoCapitulo(db, catalogo, capitulo);
  const seguinte = capituloSeguinte(estrutura, capitulo);
  const lista = (itens) =>
    `<ul class="lei-casos">${itens.map((item) => linhaDoCaso(db, item)).join("")}</ul>`;
  const casos =
    proprios.length || cruzam.length
      ? (proprios.length ? `<h3>Deste capítulo</h3>${lista(proprios)}` : "") +
        (cruzam.length
          ? `<h3>Cruzam capítulos</h3><p class="lei-ajuda">Juntam normas de fora deste capítulo e abrem depois que você as ler.</p>${lista(cruzam)}`
          : "")
      : "<p>Este capítulo ainda não tem caso.</p>";
  return `<section class="lei-fixar" data-fixar-capitulo aria-labelledby="titulo-fixar">
    <h2 id="titulo-fixar" tabindex="-1">Fixar este capítulo</h2>
    ${casos}
    ${seguinte ? `<p class="lei-fixar-segue"><button type="button" class="lei-continuar" data-a="artigo/${html(seguinte.artigos[0].id)}">Próximo capítulo · ${html(seguinte.titulo)} ›</button></p>` : ""}</section>`;
}

// Os motivos do erro, na ordem do protótipo (R09).
export const motivos = [
  ["artigo", "Não sabia o artigo"],
  ["norma", "Não liguei a outra norma"],
  ["aplicacao", "Apliquei errado"],
];

// O caso aberto pelo capítulo, quesito a quesito (R06, protótipo 3.0): os
// fatos, o quesito atual, a resposta só depois de "Responda de cabeça e
// confira" (D21) e Acertei ou Errei, que leva ao quesito seguinte (Errei pergunta
// antes "Por quê?", R09). O resultado
// do caso é gravado no último quesito: acerta quem acertou todos.
export function telaDoCaso(db, catalogo, instituto, d, estado, now) {
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const capitulo = capituloDoArtigo(estrutura, d);
  const item = estado.caso && casoPelaChave(catalogo, ...estado.caso);
  if (!capitulo || !item) return "";
  const { caso } = item;
  const n = caso.quesitos.length;
  const i = Math.min(Math.max(estado.quesito ?? 0, 0), n - 1);
  const quesito = caso.quesitos[i];
  const ultimo = i === n - 1;
  const avaliavel = casoPodeSerAvaliado(db, item, now);
  const acoes = !estado.aberta
    ? `<p class="lei-caso-acoes"><button type="button" class="main" data-a="instituto-caso-conferir">Responda de cabeça e confira</button></p>`
    : solucao(quesito, catalogo.dispositivos, "Resposta", false, true) +
      (avaliavel && estado.porque
        ? `<div class="lei-caso-motivo lei-caso-resultado" role="group" aria-labelledby="titulo-motivo" data-motivo>
            <h4 id="titulo-motivo">Por quê?</h4>
            ${motivos.map(([chave, rotulo]) => `<button type="button" data-a="instituto-caso-motivo/${chave}">${rotulo}</button>`).join("")}
            <button type="button" class="lei-caso-pular" data-a="instituto-caso-motivo/pular">Pular</button></div>`
        : avaliavel
          ? `<div class="lei-caso-acoes lei-caso-resultado" role="group" aria-label="Como foi no quesito ${i + 1}">
            <button type="button" class="main" data-a="instituto-caso-acerto">Acertei</button>
            <button type="button" data-a="instituto-caso-erro">Errei</button></div>`
          : `<p class="lei-ajuda">Este caso já tem cartão em Revisar e só é avaliado quando vencer.</p>${
              ultimo
                ? ""
                : `<p class="lei-caso-acoes"><button type="button" data-a="instituto-caso-proximo">Próximo quesito ›</button></p>`
            }`);
  return `<section class="lei-caso-tela" data-caso-tela aria-labelledby="titulo-caso">
    <div class="lei-caso-topo">
      <button type="button" class="lei-voltar" data-a="instituto-voltar-fixar">‹ ${html(capitulo.titulo)}</button>
      <span data-caso-posicao>Quesito ${i + 1} de ${n}</span>
    </div>
    <p class="lei-legenda">Caso prático · ${html(nomeDaLei(d).nome)} · ${html(capitulo.rotulo)}</p>
    <h2 id="titulo-caso" tabindex="-1">Caso</h2>
    <article class="estudo-fatos">${html(caso.fatos)}</article>
    <h3 class="lei-caso-quesito" id="quesito-atual" tabindex="-1">${html(quesito.texto)}</h3>
    ${acoes}</section>`;
}
