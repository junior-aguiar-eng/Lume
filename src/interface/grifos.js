import { grifosDoTexto, textoDoLeitor } from "../dominio/grifos.js";
import { html } from "./elementos.js";

export function classeDaLinha(texto) {
  if (/^\s*(§|Parágrafo único\b)/iu.test(texto)) return "norma-paragrafo";
  if (/^\s*[IVXLCDM]+\s*[-–—]/u.test(texto)) return "norma-inciso";
  if (/^\s*[a-z]\)/u.test(texto)) return "norma-alinea";
  return "norma-caput";
}

// Monta as linhas da norma com marcas de grifo e "zonas" que envolvem um
// trecho sem alterar o texto: o número do artigo e as remissões. O texto
// visível continua idêntico ao do acervo, de onde saem os offsets.
export function linhasDaNorma(texto, grifos = [], zonas = []) {
  let inicio = 0;
  return texto
    .split(/(\n+)/)
    .map((linha) => {
      const fim = inicio + linha.length;
      const base = inicio;
      inicio = fim;
      // A quebra continua no texto (os offsets dependem dela), mas o recuo
      // passa a separar incisos e parágrafos, como no código impresso.
      if (!linha) return linha;
      if (linha.startsWith("\n"))
        return '<span class="norma-quebra">' + linha + "</span>";
      const cortes = new Set([base, fim]);
      for (const item of [...grifos, ...zonas])
        for (const ponto of [item.inicio, item.fim])
          if (ponto > base && ponto < fim) cortes.add(ponto);
      const pontos = [...cortes].sort((a, b) => a - b);
      let conteudo = "";
      for (let i = 0; i + 1 < pontos.length; i++) {
        const [de, ate] = [pontos[i], pontos[i + 1]];
        const zona = zonas.find((z) => z.inicio <= de && ate <= z.fim);
        if (zona?.inicio === de || (zona && de === base))
          conteudo += zona.abrir;
        const trecho = html(texto.slice(de, ate));
        conteudo += grifos.some((g) => g.inicio <= de && ate <= g.fim)
          ? '<mark class="grifo">' + trecho + "</mark>"
          : trecho;
        if (zona?.fim === ate || (zona && ate === fim)) conteudo += zona.fechar;
      }
      return (
        '<span class="' + classeDaLinha(linha) + '">' + conteudo + "</span>"
      );
    })
    .join("");
}

export function textoGrifavel(d, grifos, aposTexto = "", zonas = []) {
  const texto = textoDoLeitor(d.texto);
  const atuais = grifosDoTexto(grifos, d);
  const lista = atuais
    .map(
      (g) =>
        `<li><q>${html(g.trecho)}</q> <button type="button" data-a="remover-grifo" data-inicio="${g.inicio}" data-fim="${g.fim}" aria-label="Remover grifo: ${html(g.trecho)}">Remover grifo</button></li>`,
    )
    .join("");
  return `<div data-grifos="${html(d.id)}" data-versao-normativa="${html(d.versaoNormativa)}" data-versao-texto="${html(d.versaoTexto)}">
    <article class="texto-legal" data-texto-grifavel tabindex="-1" aria-label="${html(d.ref)}">${linhasDaNorma(texto, atuais, zonas)}</article>
    ${aposTexto}
    <div class="grifo-controles">
      <details class="grifo-teclado"><summary>Selecionar pelo teclado</summary>
        <label>Texto de ${html(d.ref)} para selecionar<textarea aria-readonly="true" inputmode="none" data-selecao-grifo>
${html(texto)}</textarea></label>
      </details>
      <button type="button" data-a="grifar" disabled>Grifar seleção</button>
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

function selecionarCampo(campo) {
  const inicio = campo.selectionStart;
  const fim = campo.selectionEnd;
  const trecho = campo.value.slice(inicio, fim);
  if (trecho.trim())
    return { bloco: campo.closest("[data-grifos]"), inicio, fim, trecho };
}

export function criarControleGrifos(main) {
  const documento = main.ownerDocument;
  let pendente;
  function guardar(proxima) {
    if (pendente?.bloco !== proxima?.bloco && pendente?.bloco.isConnected) {
      pendente.bloco.querySelector('[data-a="grifar"]').disabled = true;
    }
    pendente = proxima;
    if (proxima)
      proxima.bloco.querySelector('[data-a="grifar"]').disabled = false;
  }
  function acompanhar(evento) {
    const ativo = documento.activeElement;
    if (ativo?.matches("[data-selecao-grifo]") && main.contains(ativo))
      return guardar(selecionarCampo(ativo));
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
  // Chromium restringe o movimento do cursor em textarea[readonly]. Deixamos
  // a seleção e os atalhos nativos e bloqueamos apenas a edição do texto.
  main.addEventListener("beforeinput", (evento) => {
    if (evento.target.matches("[data-selecao-grifo]")) evento.preventDefault();
  });
  main.addEventListener("input", (evento) => {
    const campo = evento.target;
    if (!campo.matches("[data-selecao-grifo]")) return;
    const artigo = campo
      .closest("[data-grifos]")
      .querySelector("[data-texto-grifavel]");
    campo.value = artigo.textContent;
    guardar(undefined);
  });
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
