import { textoDoLeitor } from "../dominio/grifos.js";
import { html } from "./elementos.js";
import { linhasDaNorma } from "./grifos.js";

// Apresentação da lei seca (N11): localização acima do texto, número do
// artigo abrindo a redação, remissões navegáveis e proveniência abaixo.

export function localizacao(d) {
  const niveis = d.localizacao.filter((n) => n.nivel !== "Parte");
  const ultimo = niveis.at(-1);
  const caminho = niveis
    .map((n) => html(n.nivel + (n.numero ? " " + n.numero : "")))
    .join(" › ");
  return `<p class="lei-localizacao"><span class="diploma diploma-${html(d.sigla.toLowerCase())}">${html(d.sigla)}</span> ${caminho}${ultimo ? " · " + html(ultimo.titulo) : ""}</p>`;
}

function dataCurta(iso) {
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
  // As notas da fonte oficial dizem qual lei deu a redação de cada parte;
  // sem notas, a versão normativa informa a redação original.
  const redacao = d.notasRedacao.length
    ? d.notasRedacao.map(html).join(" ")
    : html(d.versaoNormativa) + ".";
  return `<p class="lei-proveniencia">${redacao} Conferido em ${dataCurta(d.consultadoEm)} na <a href="${html(d.url)}" target="_blank" rel="noopener noreferrer">fonte oficial</a>.</p>`;
}

const numeroDoArtigo = /^Art\. ?[\d.]+(?:[º°])?(?:-[A-Z])?\.?/;
const remissao = /\barts?\. ?(\d{1,3}(?:\.\d{3})*(?:[º°])?(?:-[A-Z])?)/gi;
const outroDiploma =
  /^\s*(?:,\s*(?:caput|par[aá]grafo\s+[uú]nico|§+\s*\d+[º°]?|incisos?\s+[IVXLCDM]+|[IVXLCDM]+|al[íi]neas?\s*["“]?[a-z]["”]?))*\s*,?\s*(?:d[oa]|nos termos d[oa])\s+(?:(CPC|CC|CF|CP|CDC|CLT|ECA|CTN)\b|(C[oó]digo\s+(?:Civil|Penal|de\s+Processo\s+\w+|de\s+Defesa\s+do\s+Consumidor|Tribut[aá]rio\s+Nacional)|Constitui[cç][aã]o(?:\s+Federal)?|Lei\b|Decreto\b|Estatuto\b))/i;

function resolverArtigoNoDiploma(catalogo, sigla, bruto) {
  if (!catalogo || !sigla) return undefined;
  const num = bruto.replace("°", "º");
  return (
    catalogo.artigo(sigla, num) ??
    catalogo.artigo(sigla, num.replace(/º$/, "")) ??
    (num.endsWith("º") ? undefined : catalogo.artigo(sigla, num + "º"))
  );
}

function citaOutroDiploma(trechoApos, d) {
  const m = outroDiploma.exec(trechoApos);
  if (!m) return false;
  if (m[1]) return m[1].toUpperCase() !== d.sigla?.toUpperCase();
  const alvo = m[2].normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const proprio = (d.diploma ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  return !proprio.startsWith(alvo);
}

// Zonas do texto apresentado: o número inicial e as remissões a artigos do
// mesmo diploma que existem no acervo.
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
  for (const m of texto.matchAll(remissao)) {
    if (m.index < (numero?.[0].length ?? 0)) continue;
    const candidatos = [
      { inicio: m.index, fim: m.index + m[0].length, bruto: m[1] },
    ];
    let fimDaCadeia = m.index + m[0].length;
    if (/^arts/i.test(m[0])) {
      const sequencia =
        /^(?:,\s*|\s+e\s+)(\d{1,3}(?:\.\d{3})*(?:[º°])?(?:-[A-Z])?)/i;
      let resto = texto.slice(fimDaCadeia);
      let prox;
      while ((prox = sequencia.exec(resto))) {
        const inicio = fimDaCadeia + prox[0].indexOf(prox[1]);
        const fim = inicio + prox[1].length;
        candidatos.push({ inicio, fim, bruto: prox[1] });
        fimDaCadeia = fim;
        resto = texto.slice(fimDaCadeia);
      }
    }
    if (citaOutroDiploma(texto.slice(fimDaCadeia, fimDaCadeia + 90), d))
      continue;
    for (const item of candidatos) {
      const alvo = resolverArtigoNoDiploma(catalogo, d.sigla, item.bruto);
      if (!alvo || alvo.artigo === d.artigo) continue;
      zonas.push({
        inicio: item.inicio,
        fim: item.fim,
        abrir: `<a class="remissao" href="#" data-remissao="${html(alvo.id)}" aria-haspopup="dialog">`,
        fechar: "</a>",
      });
    }
  }
  return zonas;
}

export function textoDaNorma(d, catalogo) {
  const texto = textoDoLeitor(d.contexto || d.texto);
  return linhasDaNorma(texto, [], zonasDoTexto(texto, d, catalogo));
}

function conteudoDaRemissao(d, catalogo) {
  const { anterior, seguinte } = catalogo.vizinhos(d);
  const ir = (alvo, rotulo) =>
    alvo
      ? `<button type="button" data-remissao-ir="${html(alvo.id)}">${rotulo}: art. ${html(alvo.artigo)}</button>`
      : "";
  return `<div class="contexto-conteudo">${localizacao(d)}
    <h2 tabindex="-1" id="remissao-titulo">${html(d.sigla)}, art. ${html(d.artigo)}</h2>
    <div class="norma-integral">${textoDaNorma(d, catalogo)}</div>${proveniencia(d)}</div>
    <footer>${ir(anterior, "Anterior")}${ir(seguinte, "Seguinte")}<button type="button" data-remissao-fechar>Voltar ao texto</button></footer>`;
}

// Um único diálogo serve a todas as remissões da página.
export function instalarRemissoes(documento, catalogo) {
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
        if (origem?.isConnected) origem.focus({ preventScroll: true });
      });
      documento.body.append(dialogo);
    }
    dialogo.innerHTML = conteudoDaRemissao(d, catalogo);
    if (!dialogo.open) dialogo.showModal();
    dialogo.querySelector("h2").focus();
  }
  documento.addEventListener("click", (evento) => {
    const link = evento.target.closest?.("a[data-remissao]");
    if (link) {
      evento.preventDefault();
      if (!dialogo?.contains(link)) origem = link;
      mostrar(link.dataset.remissao);
      return;
    }
    const ir = evento.target.closest?.("[data-remissao-ir]");
    if (ir) return mostrar(ir.dataset.remissaoIr);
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
