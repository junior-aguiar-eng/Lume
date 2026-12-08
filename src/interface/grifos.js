import {
  funcaoDoGrifo,
  grifosDoTexto,
  textoDoLeitor,
} from "../dominio/grifos.js";
import { html } from "./elementos.js";

export function classeDaLinha(texto) {
  if (/^\s*(§|Parágrafo único\b)/iu.test(texto)) return "norma-paragrafo";
  if (/^\s*[IVXLCDM]+\s*[-–—]/u.test(texto)) return "norma-inciso";
  if (/^\s*[a-z]\)/u.test(texto)) return "norma-alinea";
  return "norma-caput";
}

// Monta as linhas da norma com marcas de grifo, tarjas de oclusão (E08) e
// "zonas" que envolvem um trecho sem alterar o texto: o número do artigo e as
// remissões. O texto visível continua idêntico ao do acervo, de onde saem os offsets.
export function linhasDaNorma(
  texto,
  grifos = [],
  zonas = [],
  decisivo,
  oclusoes = [],
) {
  const marcas = decisivo ? [...grifos, decisivo] : grifos;
  const zonasSeguras = oclusoes.length
    ? zonas.filter(
        (z) => !oclusoes.some((o) => o.inicio < z.fim && o.fim > z.inicio),
      )
    : zonas;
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
      for (const item of [...marcas, ...zonasSeguras, ...oclusoes])
        for (const ponto of [item.inicio, item.fim])
          if (ponto > base && ponto < fim) cortes.add(ponto);
      const pontos = [...cortes].sort((a, b) => a - b);
      let conteudo = "";
      for (let i = 0; i + 1 < pontos.length; i++) {
        const [de, ate] = [pontos[i], pontos[i + 1]];
        const oclusao = oclusoes.find((o) => o.inicio <= de && ate <= o.fim);
        const trecho = html(texto.slice(de, ate));
        if (oclusao) {
          const funcao = oclusao.funcao ?? "regra";
          const classe = rotulosDeGrifo.has(funcao) ? funcao : "trecho";
          const rotulo = rotulosDeGrifo.get(funcao) ?? "Trecho-chave";
          const revelada = Boolean(oclusao.revelada);
          conteudo += `<button type="button" class="oclusao-tarja oclusao-${classe}${revelada ? " oclusao-revelada" : ""}" data-oclusao-tarja="${html(oclusao.chave)}" aria-pressed="${revelada}" aria-label="${revelada ? "Ocultar trecho" : "Revelar trecho oculto"} (${html(rotulo)})"><span class="oclusao-texto">${trecho}</span></button>`;
          continue;
        }
        const zona = zonasSeguras.find((z) => z.inicio <= de && ate <= z.fim);
        if (zona?.inicio === de || (zona && de === base))
          conteudo += zona.abrir;
        const marca = marcas.find((g) => g.inicio <= de && ate <= g.fim);
        if (!marca) conteudo += trecho;
        else if (marca === decisivo)
          conteudo += `<mark class="decisivo">${trecho}</mark>`;
        else {
          const funcao = funcaoDoGrifo(marca);
          const classe = rotulosDeGrifo.has(funcao) ? funcao : "regra";
          conteudo += `<mark class="grifo grifo-${classe}"${typeof marca.chave === "string" && marca.chave ? ` data-grifo="${html(marca.chave)}"` : ""}>${trecho}</mark>`;
        }
        if (zona?.fim === ate || (zona && ate === fim)) conteudo += zona.fechar;
      }
      return (
        '<span class="' + classeDaLinha(linha) + '">' + conteudo + "</span>"
      );
    })
    .join("");
}

export const rotulosDeGrifo = new Map([
  ["regra", "Regra"],
  ["excecao", "Exceção"],
  ["prazo", "Prazo"],
  ["quem", "Quem age"],
]);

export function textoGrifavel(d, grifos, aposTexto = "", zonas = []) {
  const texto = textoDoLeitor(d.texto);
  const atuais = grifosDoTexto(grifos, d);
  const faixas = atuais.map((g) => g.inicio + "-" + g.fim).join(",");
  return `<div data-grifos="${html(d.id)}" data-versao-normativa="${html(d.versaoNormativa)}" data-versao-texto="${html(d.versaoTexto)}" data-faixas="${faixas}">
    <article class="texto-legal" data-texto-grifavel tabindex="-1" aria-label="${html(d.ref)}">${linhasDaNorma(texto, atuais, zonas)}</article>
    ${aposTexto}</div>`;
}

function botoesDeCores() {
  return [...rotulosDeGrifo]
    .map(
      ([funcao, rotulo]) =>
        `<button type="button" data-a="grifar" data-funcao="${funcao}"><span class="amostra-grifo grifo-${funcao}" aria-hidden="true"></span>${rotulo}</button>`,
    )
    .join("");
}

// Um acesso por teclado e uma barra de marca-texto por seção (seção 6.2).
// A barra só aparece com um trecho selecionado.
export function grifosDaSecao(dispositivos) {
  const [primeiro] = dispositivos;
  const opcoes = dispositivos
    .map((d) => `<option value="${html(d.id)}">${html(d.ref)}</option>`)
    .join("");
  return `<div class="grifo-secao" data-grifo-secao>
    <details class="grifo-teclado"><summary>Grifar pelo teclado</summary>
      ${dispositivos.length > 1 ? `<label>Artigo<select data-artigo-grifo>${opcoes}</select></label>` : ""}
      <label>Selecione o trecho com Shift e as setas; Tab leva à barra<textarea aria-readonly="true" inputmode="none" rows="6" data-selecao-grifo data-alvo="${html(primeiro.id)}">
${html(textoDoLeitor(primeiro.texto))}</textarea></label>
    </details>
    <div class="barra-grifo" role="toolbar" aria-label="Marca-texto" data-barra-grifo hidden>${botoesDeCores()}<button type="button" data-a="remover-grifo" hidden>Remover grifo</button></div>
    <p class="oculto" role="status" data-status-grifo></p></div>`;
}

// Marca-texto livre na tela Lei (E08, V10): permite grifar qualquer artigo
// aberto no capítulo (curado ou importado) pelo mouse ou pelo teclado.
export function grifosDaLei(artigo) {
  if (!artigo) return "";
  const texto = textoDoLeitor(artigo.contexto || artigo.texto);
  return `<div class="grifo-secao grifo-lei" data-grifo-secao>
    <details class="grifo-teclado"><summary>Grifar ${html(artigo.ref)} pelo teclado</summary>
      <label>Selecione o trecho com Shift e as setas; Tab leva à barra<textarea aria-readonly="true" inputmode="none" rows="5" data-selecao-grifo data-alvo="${html(artigo.id)}">
${html(texto)}</textarea></label>
    </details>
    <div class="barra-grifo" role="toolbar" aria-label="Marca-texto" data-barra-grifo hidden>${botoesDeCores()}<button type="button" data-a="remover-grifo" hidden>Remover grifo</button></div>
    <p class="oculto" role="status" data-status-grifo></p></div>`;
}

function blocoDoArtigo(main, id) {
  return [...main.querySelectorAll("[data-grifos]")].find(
    (el) => el.dataset.grifos === id,
  );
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
    return {
      bloco: artigo.closest("[data-grifos]"),
      inicio,
      fim,
      trecho,
      retangulo: faixa.getBoundingClientRect(),
    };
  }
}

function selecionarCampo(main, campo) {
  const inicio = campo.selectionStart;
  const fim = campo.selectionEnd;
  const trecho = campo.value.slice(inicio, fim);
  const bloco = blocoDoArtigo(main, campo.dataset.alvo);
  if (trecho.trim() && bloco)
    return {
      bloco,
      inicio,
      fim,
      trecho,
      campo,
      retangulo: campo.getBoundingClientRect(),
    };
}

function sobrepoeGrifo(faixa) {
  return (faixa.bloco.dataset.faixas || "")
    .split(",")
    .filter(Boolean)
    .some((par) => {
      const [inicio, fim] = par.split("-").map(Number);
      return inicio < faixa.fim && fim > faixa.inicio;
    });
}

export function criarControleGrifos(main) {
  const documento = main.ownerDocument;
  let pendente;
  const barra = () => main.querySelector("[data-barra-grifo]");
  function posicionar(elemento, retangulo) {
    // No celular, a barra fica acima do rodapé (CSS); no computador, junto
    // ao trecho, sem sair da janela.
    if (globalThis.matchMedia("(max-width: 40rem)").matches) {
      elemento.style.removeProperty("top");
      elemento.style.removeProperty("left");
      return;
    }
    const altura = elemento.offsetHeight;
    const largura = elemento.offsetWidth;
    const janela = documento.documentElement;
    let topo = retangulo.bottom + 8;
    if (topo + altura > janela.clientHeight - 8)
      topo = Math.max(8, retangulo.top - altura - 8);
    const esquerda = Math.min(
      Math.max(8, retangulo.left),
      janela.clientWidth - largura - 8,
    );
    elemento.style.top = topo + "px";
    elemento.style.left = esquerda + "px";
  }
  function guardar(proxima) {
    pendente = proxima;
    const elemento = barra();
    if (!elemento) return;
    elemento.hidden = !proxima;
    if (!proxima) return;
    elemento.querySelector('[data-a="remover-grifo"]').hidden =
      !sobrepoeGrifo(proxima);
    posicionar(elemento, proxima.retangulo);
  }
  function acompanhar(evento) {
    const ativo = documento.activeElement;
    // Tab e o toque na barra podem recolher a seleção antes do clique.
    if (
      evento.target?.closest?.("[data-barra-grifo]") ||
      ativo?.closest?.("[data-barra-grifo]")
    )
      return;
    if (ativo?.matches("[data-selecao-grifo]") && main.contains(ativo))
      return guardar(selecionarCampo(main, ativo));
    guardar(selecionarArtigo(documento, main));
  }
  // Chromium restringe o movimento do cursor em textarea[readonly]. Deixamos
  // a seleção e os atalhos nativos e bloqueamos apenas a edição do texto.
  main.addEventListener("beforeinput", (evento) => {
    if (evento.target.matches("[data-selecao-grifo]")) evento.preventDefault();
  });
  main.addEventListener("input", (evento) => {
    const campo = evento.target;
    if (!campo.matches("[data-selecao-grifo]")) return;
    campo.value = blocoDoArtigo(main, campo.dataset.alvo).querySelector(
      "[data-texto-grifavel]",
    ).textContent;
    guardar(undefined);
  });
  main.addEventListener("change", (evento) => {
    if (!evento.target.matches("[data-artigo-grifo]")) return;
    const campo = main.querySelector("[data-selecao-grifo]");
    campo.dataset.alvo = evento.target.value;
    campo.value = blocoDoArtigo(main, campo.dataset.alvo).querySelector(
      "[data-texto-grifavel]",
    ).textContent;
    guardar(undefined);
  });
  documento.addEventListener("selectionchange", acompanhar);
  for (const evento of ["pointerup", "keyup", "select"])
    main.addEventListener(evento, acompanhar, true);
  globalThis.addEventListener(
    "scroll",
    () => {
      if (!pendente) return;
      if (!pendente.bloco.isConnected) return guardar(undefined);
      const atual = pendente.campo
        ? selecionarCampo(main, pendente.campo)
        : selecionarArtigo(documento, main);
      guardar(atual ?? (pendente.campo ? undefined : pendente));
    },
    { passive: true },
  );
  return {
    preservarSelecaoDoTeclado(atualizar) {
      const campo = main.querySelector("[data-selecao-grifo]");
      const detalhes = campo?.closest("details");
      if (!detalhes?.open) {
        atualizar();
        return;
      }
      const { value, selectionStart, selectionEnd, selectionDirection } = campo;
      const alvo = campo.dataset.alvo;
      const ativo = documento.activeElement;
      const resumo = detalhes.querySelector("summary");
      const indiceBotao = [
        ...(barra()?.querySelectorAll("button") ?? []),
      ].indexOf(ativo);
      const tinhaSelecao = pendente?.campo === campo;
      atualizar();
      const novoCampo = main.querySelector("[data-selecao-grifo]");
      if (
        !novoCampo ||
        novoCampo.dataset.alvo !== alvo ||
        novoCampo.value !== value
      )
        return;
      const novosDetalhes = novoCampo.closest("details");
      novosDetalhes.open = true;
      if (ativo === campo) novoCampo.focus({ preventScroll: true });
      else if (ativo === resumo)
        novosDetalhes.querySelector("summary").focus({ preventScroll: true });
      novoCampo.setSelectionRange(
        selectionStart,
        selectionEnd,
        selectionDirection,
      );
      if (tinhaSelecao) guardar(selecionarCampo(main, novoCampo));
      if (indiceBotao >= 0) {
        const botoes = barra()?.querySelectorAll("button");
        botoes?.[indiceBotao]?.focus({ preventScroll: true });
      }
    },
    limpar() {
      guardar(undefined);
    },
    acao(alvo, sessao, view) {
      const naLei = view === "Lei";
      if (!naLei && sessao?.etapa !== "leitura") return;
      const nome = alvo.dataset.a;
      if (nome !== "grifar" && nome !== "remover-grifo") return;
      const faixa = pendente?.campo
        ? (selecionarCampo(main, pendente.campo) ?? pendente)
        : (selecionarArtigo(documento, main) ?? pendente);
      if (!faixa?.bloco.isConnected) return;
      const {
        grifos: referenciaId,
        versaoNormativa,
        versaoTexto,
      } = faixa.bloco.dataset;
      const { inicio, fim, trecho } = faixa;
      return {
        nome,
        ...(naLei
          ? { origem: "lei" }
          : { sessaoId: sessao.id, secaoId: sessao.secaoId }),
        referenciaId,
        versaoNormativa,
        versaoTexto,
        inicio,
        fim,
        trecho,
        ...(nome === "grifar" ? { funcao: alvo.dataset.funcao } : {}),
        // Só orienta o foco depois de gravar; não é guardado.
        teclado: Boolean(faixa.campo),
      };
    },
    confirmar(acao) {
      guardar(undefined);
      documento.getSelection()?.removeAllRanges();
      const status = main.querySelector("[data-status-grifo]");
      if (status)
        status.textContent =
          acao.nome === "grifar"
            ? "Grifo salvo: " + rotulosDeGrifo.get(acao.funcao) + "."
            : "Grifo removido.";
      const bloco = blocoDoArtigo(main, acao.referenciaId);
      if (!bloco) return;
      if (!acao.teclado) {
        bloco
          .querySelector("[data-texto-grifavel]")
          .focus({ preventScroll: true });
        return;
      }
      // Pelo teclado, a pessoa continua no mesmo campo e artigo.
      main.querySelector(".grifo-teclado").open = true;
      const seletor = main.querySelector("[data-artigo-grifo]");
      if (seletor) seletor.value = acao.referenciaId;
      const campo = main.querySelector("[data-selecao-grifo]");
      campo.dataset.alvo = acao.referenciaId;
      campo.value = bloco.querySelector("[data-texto-grifavel]").textContent;
      campo.focus({ preventScroll: true });
      campo.setSelectionRange(acao.fim, acao.fim);
    },
  };
}
