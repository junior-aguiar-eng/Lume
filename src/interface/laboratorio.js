import {
  calcularDoFormulario,
  campoVisivel,
  compararPalpite,
  valoresIniciais,
} from "../dominio/laboratorios/formulario.js";
import { formatarReais } from "../dominio/laboratorios/centavos.js";
import { html } from "./elementos.js";

// Laboratório (E18, D35): uma calculadora de hipóteses, escolhida pelo modelo
// do JSON. Estas funções só desenham; o cálculo é do domínio, os textos e os
// fundamentos são do acervo, e nada do que se digita é gravado.

export const estadoInicialDoLaboratorio = (lab) => ({
  valores: valoresIniciais(lab),
  arriscar: false,
  palpite: "",
  revelado: false,
});

function campo(entrada, valor, erro) {
  const id = "lab-" + entrada.id;
  const descricao = [
    entrada.ajuda ? id + "-ajuda" : "",
    erro ? id + "-erro" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const comum = `id="${id}" data-lab-campo="${html(entrada.id)}"${descricao ? ` aria-describedby="${descricao}"` : ""}${erro ? ' aria-invalid="true"' : ""}`;
  let controle;
  if (entrada.tipo === "opcao")
    controle = `<select ${comum}>${entrada.opcoes
      .map(
        (o) =>
          `<option value="${html(o.valor)}"${o.valor === valor ? " selected" : ""}>${html(o.rotulo)}</option>`,
      )
      .join("")}</select>`;
  else if (entrada.tipo === "data")
    controle = `<input ${comum} type="date" value="${html(valor)}">`;
  else if (entrada.tipo === "moeda")
    controle = `<input ${comum} type="text" inputmode="decimal" autocomplete="off" value="${html(valor)}">`;
  else
    controle = `<input ${comum} type="number" inputmode="numeric" min="${entrada.min}" max="${entrada.max}" step="1" value="${html(valor)}">`;
  return `<div class="lab-campo">
    <label for="${id}">${html(entrada.rotulo)}</label>${controle}
    ${entrada.ajuda ? `<small id="${id}-ajuda">${html(entrada.ajuda)}</small>` : ""}
    ${erro ? `<small id="${id}-erro" class="lab-erro">${html(erro)}</small>` : ""}</div>`;
}

function fundamento(catalogo, lab, ids) {
  const regras = ids.map((id) => lab.regras.find((r) => r.id === id));
  return `<ul class="lab-regras">${regras
    .map((r) => {
      const fontes = r.fontes
        .map((f) => catalogo.dispositivos.get(f))
        .filter(Boolean)
        .map(
          (d) =>
            `<a href="${html(d.url)}" target="_blank" rel="noopener noreferrer">${html(d.ref)}</a>`,
        );
      const origem = fontes.length
        ? fontes.join(", ")
        : html(r.fundamentoPendente);
      const notas = (r.notas ?? [])
        .map(
          (n) =>
            `<p class="lab-nota"><strong>Nota, pendente de conferência:</strong> ${html(n.texto)} <small>${html(n.fonte)}</small></p>`,
        )
        .join("");
      return `<li data-regra="${html(r.id)}">${html(r.texto)} <small class="lab-fontes">${fontes.length ? "Fonte: " : "Fundamento a cadastrar: "}${origem}</small>${notas}</li>`;
    })
    .join("")}</ul>`;
}

// A linha traz um valor em reais, uma data ou, no enquadramento, um texto.
function valorDaLinha(l) {
  if (l.texto !== undefined) return html(l.texto);
  if (l.data !== undefined) return l.data.split("-").reverse().join("/");
  return formatarReais(l.valor);
}

// Cada grupo é uma lista: o nome e o valor na mesma linha, o fundamento logo
// abaixo, aberto só quando o estudante quer.
function grupoDeLinhas(catalogo, lab, grupo, linhas) {
  const rotulos = new Map(lab.saidas.linhas.map((l) => [l.id, l.rotulo]));
  return `<section class="lab-grupo" data-lab-grupo="${html(grupo.id)}" aria-label="${html(grupo.titulo)}">
    <h4>${html(grupo.titulo)}</h4>
    <ul class="lab-linhas">${linhas
      .map(
        (l) =>
          `<li data-lab-linha="${html(l.id)}"><div class="lab-linha-topo"><span class="lab-nome">${html(rotulos.get(l.id))}${l.indice ? " " + l.indice : ""}</span><strong class="lab-valor${l.texto !== undefined ? " lab-valor-texto" : ""}">${valorDaLinha(l)}</strong></div>${
            l.regras.length
              ? `<details data-lab-fundamento="${html(l.id)}/${l.indice ?? 0}"><summary>Ver fundamento</summary>${fundamento(catalogo, lab, l.regras)}</details>`
              : l.valor !== undefined
                ? "<small>Sem regra aplicada: valor zero.</small>"
                : ""
          }</li>`,
      )
      .join("")}</ul></section>`;
}

function comparacao(lab, resultado, estado) {
  const c = compararPalpite(lab, resultado, estado.palpite);
  if (!c) return "";
  if (c.erro)
    return '<p class="lab-palpite-resultado" data-lab-comparacao>Seu palpite não é um valor em reais; ele não foi comparado.</p>';
  return `<p class="lab-palpite-resultado" data-lab-comparacao>Você arriscou ${formatarReais(c.arriscado)}; o resultado é ${formatarReais(c.real)}${c.igual ? ": acertou." : "."}</p>`;
}

// A região que muda a cada tecla: erros, resultado e avisos.
function resultado(catalogo, lab, estado) {
  const { resultado: r } = calcularDoFormulario(lab, estado.valores);
  if (!r)
    return `<p class="lab-vazio" role="status">Corrija os campos indicados para calcular.</p>`;
  if (lab.palpite && estado.arriscar && !estado.revelado)
    return `<div class="lab-palpite">
      <label for="lab-palpite">${html(lab.palpite.pergunta)}</label>
      <input id="lab-palpite" type="text" inputmode="decimal" autocomplete="off" data-lab-palpite value="${html(estado.palpite)}">
      <button type="button" class="main" data-a="lab-ver">Ver resultado</button></div>`;
  const avisos = r.avisos
    .map((id) => lab.avisos.find((a) => a.id === id))
    .map((a) => `<li data-aviso="${html(a.id)}">${html(a.texto)}</li>`)
    .join("");
  const corpo = r.calculavel
    ? lab.saidas.grupos
        .map((g) => {
          const linhas = r.linhas.filter(
            (l) => lab.saidas.linhas.find((s) => s.id === l.id).grupo === g.id,
          );
          return linhas.length ? grupoDeLinhas(catalogo, lab, g, linhas) : "";
        })
        .join("") + (estado.arriscar ? comparacao(lab, r, estado) : "")
    : "";
  return `${corpo}${avisos ? `<ul class="lab-avisos" role="status">${avisos}</ul>` : ""}`;
}

function formulario(catalogo, lab, estado) {
  const { erros } = calcularDoFormulario(lab, estado.valores);
  const campos = lab.entradas
    .filter((e) => campoVisivel(e, estado.valores))
    .map((e) => campo(e, estado.valores[e.id], erros[e.id]))
    .join("");
  return `<section class="lab-bloco" aria-labelledby="lab-titulo-fatos">
    <h3 id="lab-titulo-fatos">Os fatos</h3>
    <div class="lab-campos">${campos}</div>
    <div class="lab-acoes">
      ${
        lab.palpite
          ? `<label class="lab-arriscar"><input type="checkbox" data-lab-arriscar${estado.arriscar ? " checked" : ""}> Arriscar antes de ver</label>`
          : ""
      }
      <button type="button" data-a="lab-restaurar">Voltar aos valores iniciais</button></div>
  </section>`;
}

function premissas(catalogo, lab) {
  return `<section class="lab-bloco" aria-labelledby="lab-titulo-premissas">
    <h3 id="lab-titulo-premissas">O que o cálculo supõe</h3>
    <ul>${lab.premissas
      .map(
        (p) =>
          `<li>${html(p.texto)} <small class="lab-fontes">Fonte: ${p.fontes
            .map((f) => catalogo.dispositivos.get(f))
            .filter(Boolean)
            .map(
              (d) =>
                `<a href="${html(d.url)}" target="_blank" rel="noopener noreferrer">${html(d.ref)}</a>`,
            )
            .join(", ")}</small></li>`,
      )
      .join("")}</ul></section>`;
}

// O que não foi considerado fica sempre à vista, junto do resultado.
function naoCobre(lab) {
  return `<section class="lab-bloco lab-nao-cobre" aria-labelledby="lab-titulo-nao-cobre">
    <h3 id="lab-titulo-nao-cobre">O que não foi considerado</h3>
    <ul>${lab.naoCobre.map((t) => `<li>${html(t)}</li>`).join("")}</ul></section>`;
}

function seletor(labs, ativo) {
  if (labs.length < 2) return "";
  return `<div class="lei-diplomas lei-lentes lab-escolha" role="group" aria-label="Laboratórios do instituto">${labs
    .map(
      (l) =>
        `<button type="button" data-a="lab-escolher/${html(l.id)}" aria-pressed="${l.id === ativo.id}">${html(l.titulo)}</button>`,
    )
    .join("")}</div>`;
}

export function laboratorioHtml(catalogo, labs, escolhido, estados) {
  const lab = labs.find((l) => l.id === escolhido) ?? labs[0];
  const estado = estados.get(lab.id) ?? estadoInicialDoLaboratorio(lab);
  const conferido = lab.situacao === "conferido";
  return `<section class="lab" data-laboratorio="${html(lab.id)}" aria-labelledby="titulo-laboratorio">
    <h2 id="titulo-laboratorio" tabindex="-1">Laboratório</h2>
    ${seletor(labs, lab)}
    <h3 class="lab-titulo">${html(lab.titulo)}</h3>
    <p>${html(lab.objetivo)}</p>
    ${conferido ? "" : '<p class="lab-situacao" data-lab-situacao>Em amostra: regras e notas ainda pendentes de conferência com a fonte oficial.</p>'}
    ${formulario(catalogo, lab, estado)}
    <section class="lab-bloco" aria-labelledby="lab-titulo-resultado">
      <h3 id="lab-titulo-resultado" tabindex="-1">Resultado</h3>
      <div class="lab-resultado" data-lab-resultado aria-live="polite">${resultado(catalogo, lab, estado)}</div>
    </section>
    ${premissas(catalogo, lab)}${naoCobre(lab)}
  </section>`;
}
