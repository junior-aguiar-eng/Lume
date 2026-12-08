import { textoDoLeitor } from "../dominio/grifos.js";
import { pontesDoArtigo, tensoesDoArtigo } from "../dominio/mapa-instituto.js";
import {
  citacoesDoTexto,
  resolverArtigoNoDiploma,
} from "../dominio/remissoes.js";
import { classeDaSigla, conterFocoNoDialogo, html } from "./elementos.js";
import { linhasDaNorma } from "./grifos.js";

// Apresentação da lei seca (N11, E05): localização acima do texto, número do
// artigo abrindo a redação, remissões navegáveis, cartão contextual com ponte
// e tensão normativa, e ação para Leitura Espelhada no painel da Lei.

export function localizacao(d) {
  const niveis = d.localizacao.filter((n) => n.nivel !== "Parte");
  const ultimo = niveis.at(-1);
  const caminho = niveis
    .map((n) => html(n.nivel + (n.numero ? " " + n.numero : "")))
    .join(" › ");
  return `<p class="lei-localizacao"><span class="diploma diploma-${classeDaSigla(d.sigla)}">${html(d.sigla)}</span> ${caminho}${ultimo ? " · " + html(ultimo.titulo) : ""}</p>`;
}

export function dataCurta(iso) {
  return iso.split("-").reverse().join("/");
}

// `fonte: false` (tela Lei) omite a conferência e o link da fonte oficial e
// mantém só o que muda o sentido do texto: síntese editorial e alterações.
export function proveniencia(d, { fonte = true } = {}) {
  if (!fonte)
    return d.tipo === "sintese"
      ? '<p class="lei-proveniencia">Síntese editorial.</p>'
      : d.notasRedacao.length
        ? `<p class="lei-proveniencia">${d.notasRedacao.map(html).join(" ")}</p>`
        : "";
  if (d.tipo === "sintese")
    return `<p class="lei-proveniencia">Síntese editorial. ${html(d.versaoNormativa)}. <a href="${html(d.url)}" target="_blank" rel="noopener noreferrer">Fonte oficial</a></p>`;
  if (d.situacao === "importado")
    return `<p class="lei-proveniencia">Importado de ${html(d.fonteImportada)} em ${dataCurta(d.consultadoEm)}. Conferência com a publicação oficial pendente. <a href="${html(d.url)}" target="_blank" rel="noopener noreferrer">Fonte</a></p>`;
  // As notas da fonte oficial dizem qual lei deu a redação de cada parte;
  // sem notas, a versão normativa informa a redação original.
  const redacao = d.notasRedacao.length
    ? d.notasRedacao.map(html).join(" ")
    : html(d.versaoNormativa) + ".";
  return `<p class="lei-proveniencia">${redacao} Conferido em ${dataCurta(d.consultadoEm)} na <a href="${html(d.url)}" target="_blank" rel="noopener noreferrer">fonte oficial</a>.</p>`;
}

const numeroDoArtigo = /^Art\. ?[\d.]+(?:[º°])?(?:-[A-Z])?\.?/;

// Zonas do texto apresentado: o número inicial e as remissões a artigos que
// existem no acervo (no mesmo diploma ou em remissão interdiploma explícita).
export function zonasDoTexto(texto, d, catalogo) {
  const zonas = [];
  const numero = numeroDoArtigo.exec(texto);
  if (numero)
    zonas.push({
      inicio: 0,
      fim: numero[0].length,
      abrir: '<strong class="norma-numero">',
      fechar: "</strong>",
    });
  for (const item of citacoesDoTexto(texto, d, numero?.[0].length ?? 0)) {
    const alvo = resolverArtigoNoDiploma(
      catalogo,
      item.sigla ?? d.sigla,
      item.bruto,
    );
    if (!alvo || (alvo.sigla === d.sigla && alvo.artigo === d.artigo)) continue;
    zonas.push({
      inicio: item.inicio,
      fim: item.fim,
      abrir: `<a class="remissao" href="#" data-remissao="${html(alvo.id)}" aria-haspopup="dialog">`,
      fechar: "</a>",
    });
  }
  return zonas;
}

export function textoDaNorma(d, catalogo) {
  const texto = textoDoLeitor(d.contexto || d.texto);
  return linhasDaNorma(texto, [], zonasDoTexto(texto, d, catalogo));
}

function contextoDaRemissao(d, catalogo) {
  const [ponte] = pontesDoArtigo(catalogo, d);
  const [tensao] = tensoesDoArtigo(catalogo, d);
  if (!ponte && !tensao) return "";
  const partes = [];
  if (ponte)
    partes.push(
      `<p><strong>Ponte · ${html(ponte.etapa.titulo)}:</strong> ${html(ponte.etapa.ponte)}</p>`,
    );
  if (tensao)
    partes.push(
      `<p><small class="lei-tensao">${html(tensao.rotulo)}</small></p>`,
    );
  return `<div class="remissao-contexto">${partes.join("")}</div>`;
}

function conteudoDaRemissao(d, catalogo, { mostrarEspelhar = false } = {}) {
  const { anterior, seguinte } = catalogo.vizinhos(d);
  const ir = (alvo, rotulo) =>
    alvo
      ? `<button type="button" data-remissao-ir="${html(alvo.id)}">${rotulo}: art. ${html(alvo.artigo)}</button>`
      : "";
  const espelhar = mostrarEspelhar
    ? `<button type="button" class="main" data-remissao-espelhar="${html(d.id)}">Comparar lado a lado</button>`
    : "";
  return `<div class="contexto-conteudo">${localizacao(d)}
    <h2 tabindex="-1" id="remissao-titulo">${html(d.sigla)}, art. ${html(d.artigo)}</h2>
    ${contextoDaRemissao(d, catalogo)}
    <div class="norma-integral">${textoDaNorma(d, catalogo)}</div>${proveniencia(d)}</div>
    <footer>${espelhar}${ir(anterior, "Anterior")}${ir(seguinte, "Seguinte")}<button type="button" data-remissao-fechar>Voltar ao texto</button></footer>`;
}

// Um único diálogo serve a todas as remissões da página.
export function instalarRemissoes(
  documento,
  catalogo,
  { podeEspelhar, aoEspelhar } = {},
) {
  let dialogo;
  let origem;
  function mostrar(id) {
    const d = catalogo.dispositivos.get(id);
    if (!d) return;
    if (!dialogo) {
      dialogo = documento.createElement("dialog");
      dialogo.className = "contexto-integral remissao-dialogo";
      dialogo.setAttribute("aria-labelledby", "remissao-titulo");
      dialogo.addEventListener("close", () => {
        if (origem?.isConnected && !origem.closest('[aria-hidden="true"]')) {
          origem.focus({ preventScroll: true });
          return;
        }
        const destino =
          documento.querySelector(
            "#painel-titulo, #titulo-mapa, main h1, main h2",
          ) ?? documento.querySelector("main");
        if (destino) {
          if (!destino.hasAttribute("tabindex")) destino.tabIndex = -1;
          destino.focus({ preventScroll: true });
        }
      });
      conterFocoNoDialogo(dialogo);
      documento.body.append(dialogo);
    }
    const mostrarEspelhar = Boolean(
      aoEspelhar && (!podeEspelhar || podeEspelhar()),
    );
    dialogo.innerHTML = conteudoDaRemissao(d, catalogo, { mostrarEspelhar });
    if (!dialogo.open) dialogo.showModal();
    dialogo.querySelector("h2").focus();
  }
  documento.addEventListener("click", (evento) => {
    const link = evento.target.closest?.(
      "a[data-remissao], .mapa-no[data-remissao]",
    );
    if (link) {
      evento.preventDefault();
      if (!dialogo?.contains(link)) origem = link;
      mostrar(link.dataset.remissao);
      return;
    }
    const ir = evento.target.closest?.("[data-remissao-ir]");
    if (ir) return mostrar(ir.dataset.remissaoIr);
    const espelhar = evento.target.closest?.("[data-remissao-espelhar]");
    if (espelhar) {
      const id = espelhar.dataset.remissaoEspelhar;
      origem = undefined;
      dialogo?.close();
      aoEspelhar?.(id);
      return;
    }
    if (evento.target.closest?.("[data-remissao-fechar]")) dialogo.close();
  });
  return {
    fechar() {
      if (!dialogo?.open) return;
      origem = undefined;
      dialogo.close();
    },
  };
}
