import { grifosDoTexto, textoDoLeitor } from "../dominio/grifos.js";
import { html } from "./elementos.js";

export function classeDaLinha(texto) {
  if (/^\s*(§|Parágrafo único\b)/iu.test(texto)) return "norma-paragrafo";
  if (/^\s*[IVXLCDM]+\s*[-–—]/u.test(texto)) return "norma-inciso";
  if (/^\s*[a-z]\)/u.test(texto)) return "norma-alinea";
  return "norma-caput";
}

function marcarLinhas(texto, grifos) {
  let inicio = 0;
  return texto
    .split(/(\n+)/)
    .map((linha) => {
      const fim = inicio + linha.length;
      let cursor = inicio;
      inicio = fim;
      if (!linha || linha.startsWith("\n")) return linha;
      let conteudo = "";
      for (const g of grifos) {
        if (g.fim <= cursor) continue;
        if (g.inicio >= fim) break;
        const de = Math.max(cursor, g.inicio);
        const ate = Math.min(fim, g.fim);
        conteudo +=
          html(texto.slice(cursor, de)) +
          '<mark class="grifo">' +
          html(texto.slice(de, ate)) +
          "</mark>";
        cursor = ate;
      }
      return (
        '<span class="' +
        classeDaLinha(linha) +
        '">' +
        conteudo +
        html(texto.slice(cursor, fim)) +
        "</span>"
      );
    })
    .join("");
}

export function textoGrifavel(d, grifos, aposTexto = "") {
  const texto = textoDoLeitor(d.texto);
  const atuais = grifosDoTexto(grifos, d);
  const lista = atuais
    .map((g) => {
      const trecho = g.trecho.trim();
      const nome =
        trecho === texto.trim()
          ? "Artigo inteiro"
          : trecho.length > 64
            ? trecho.slice(0, 64) + "…"
            : trecho;
      return `<li><button type="button" data-a="remover-grifo" data-inicio="${g.inicio}" data-fim="${g.fim}">Remover grifo · ${html(nome)}</button></li>`;
    })
    .join("");
  const dica = "dica-grifo-" + html(d.id);
  return `<div data-grifos="${html(d.id)}" data-versao-normativa="${html(d.versaoNormativa)}" data-versao-texto="${html(d.versaoTexto)}">
    <article class="texto-legal" data-texto-grifavel tabindex="0" aria-label="${html(d.ref)}" aria-describedby="${dica}">${marcarLinhas(texto, atuais)}</article>
    <div class="grifo-controles">
      <small class="grifo-dica" id="${dica}">Use Shift + setas para selecionar e Tab para grifar.</small>
      <button type="button" data-a="grifar" hidden>Grifar seleção</button>
    </div>
    ${aposTexto}
    <div class="grifo-controles">
      ${lista ? "<details><summary>Grifos (" + atuais.length + ')</summary><ul class="grifo-lista">' + lista + "</ul></details>" : ""}
      <span role="status" data-status-grifo></span>
    </div></div>`;
}

function selecionarArtigo(documento, main) {
  const selecao = documento.getSelection();
  if (!selecao || selecao.rangeCount !== 1 || selecao.isCollapsed) return;
  const faixa = selecao.getRangeAt(0);
  const no = faixa.startContainer;
  const artigo = (no.nodeType === 1 ? no : no.parentElement)?.closest(
    "[data-texto-grifavel]",
  );
  if (!artigo || !main.contains(artigo) || !artigo.contains(faixa.endContainer))
    return;
  const antes = faixa.cloneRange();
  antes.selectNodeContents(artigo);
  antes.setEnd(no, faixa.startOffset);
  const inicio = antes.toString().length;
  const trecho = faixa.toString();
  const fim = inicio + trecho.length;
  if (trecho.trim() && artigo.textContent.slice(inicio, fim) === trecho) {
    return { bloco: artigo.closest("[data-grifos]"), inicio, fim, trecho };
  }
}

const movimentos = new Map([
  ["ArrowLeft", ["backward", "character"]],
  ["ArrowRight", ["forward", "character"]],
  ["ArrowUp", ["backward", "line"]],
  ["ArrowDown", ["forward", "line"]],
  ["Home", ["backward", "lineboundary"]],
  ["End", ["forward", "lineboundary"]],
]);

// Usa o cursor e os limites de palavra/linha do motor, sem tornar a lei editável.
function navegarNoTexto(evento) {
  const artigo = evento.target;
  if (
    !artigo.matches("[data-texto-grifavel]") ||
    evento.isComposing ||
    evento.altKey ||
    evento.defaultPrevented
  )
    return;
  const selecao = artigo.ownerDocument.getSelection();
  if (!selecao) return;
  if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === "a") {
    evento.preventDefault();
    selecao.selectAllChildren(artigo);
    return;
  }
  const movimento = movimentos.get(evento.key);
  if (!movimento || !selecao.modify) return;
  const [direcao, unidade] = movimento;
  const modificador = evento.ctrlKey || evento.metaKey;
  const passo =
    modificador && unidade === "character"
      ? "word"
      : modificador
        ? "documentboundary"
        : unidade;
  evento.preventDefault();
  if (
    !artigo.contains(selecao.anchorNode) ||
    !artigo.contains(selecao.focusNode)
  ) {
    selecao.collapse(artigo, 0);
  }
  selecao.modify(evento.shiftKey ? "extend" : "move", direcao, passo);
  if (!artigo.contains(selecao.focusNode)) {
    const limite = artigo.ownerDocument.createRange();
    limite.selectNodeContents(artigo);
    limite.collapse(direcao === "backward");
    if (evento.shiftKey)
      selecao.extend(limite.startContainer, limite.startOffset);
    else selecao.collapse(limite.startContainer, limite.startOffset);
  }
}

export function criarControleGrifos(main) {
  const documento = main.ownerDocument;
  let pendente;
  function guardar(proxima) {
    if (pendente?.bloco !== proxima?.bloco && pendente?.bloco.isConnected) {
      pendente.bloco.querySelector('[data-a="grifar"]').hidden = true;
    }
    pendente = proxima;
    if (proxima)
      proxima.bloco.querySelector('[data-a="grifar"]').hidden = false;
  }
  function acompanhar(evento) {
    const ativo = documento.activeElement;
    const nova = selecionarArtigo(documento, main);
    if (nova) return guardar(nova);
    // Tab e o toque no botão podem recolher a seleção antes do clique.
    if (
      evento.target?.closest?.('[data-a="grifar"]') ||
      ativo?.matches('[data-a="grifar"]')
    )
      return;
    guardar(undefined);
  }
  main.addEventListener("keydown", navegarNoTexto);
  documento.addEventListener("selectionchange", acompanhar);
  for (const evento of ["pointerup", "keyup", "select"])
    main.addEventListener(evento, acompanhar, true);
  return {
    acao(alvo, sessao) {
      const bloco = alvo.closest("[data-grifos]");
      if (!bloco || sessao?.etapa !== "leitura") return;
      const {
        grifos: referenciaId,
        versaoNormativa,
        versaoTexto,
      } = bloco.dataset;
      const nome = alvo.dataset.a;
      let faixa;
      if (nome === "grifar") {
        const selecao = selecionarArtigo(documento, main);
        faixa = selecao ?? pendente;
        if (faixa?.bloco !== bloco) return;
      } else if (nome === "remover-grifo") {
        const inicio = Number(alvo.dataset.inicio);
        const fim = Number(alvo.dataset.fim);
        faixa = {
          inicio,
          fim,
          trecho: bloco
            .querySelector("[data-texto-grifavel]")
            .textContent.slice(inicio, fim),
        };
      } else return;
      const { inicio, fim, trecho } = faixa;
      return {
        nome,
        sessaoId: sessao.id,
        secaoId: sessao.secaoId,
        referenciaId,
        versaoNormativa,
        versaoTexto,
        inicio,
        fim,
        trecho,
      };
    },
    confirmar(acao) {
      guardar(undefined);
      const bloco = [...main.querySelectorAll("[data-grifos]")].find(
        (el) => el.dataset.grifos === acao.referenciaId,
      );
      if (!bloco) return;
      bloco.querySelector("[data-status-grifo]").textContent =
        acao.nome === "grifar" ? "Grifo salvo." : "Grifo removido.";
      bloco
        .querySelector("[data-texto-grifavel]")
        .focus({ preventScroll: true });
    },
  };
}
