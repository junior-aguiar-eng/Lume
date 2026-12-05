import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { criarCatalogo } from "../src/dados/catalogo.js";
import { validarAcervo } from "../src/dados/contrato.js";
import { html } from "../src/interface/elementos.js";

function catalogoEditorial() {
  const raiz = join(import.meta.dirname, "..");
  const unidades = [];
  const dispositivos = [];
  const mapas = [];
  for (const arquivo of globSync("acervo/**/*.json", { cwd: raiz }).sort()) {
    const caminho = arquivo.replaceAll("\\", "/");
    const dado = JSON.parse(readFileSync(join(raiz, arquivo), "utf8"));
    const lista = caminho.startsWith("acervo/dispositivos/")
      ? dispositivos
      : caminho.startsWith("acervo/mapas/")
        ? mapas
        : unidades;
    lista.push({ caminho, dado });
  }
  validarAcervo(unidades, dispositivos, mapas);
  // A revisão inclui unidades pendentes. O recorte da distribuição de estudo é independente.
  return criarCatalogo({
    unidades: unidades.map(({ dado }) => dado),
    dispositivos: dispositivos.map(({ dado }) => dado),
  });
}

const estilo = `
  :root { color-scheme: light; --fundo: #f7f5f3; --texto: #25262b; --secundario: #62666f; --linha: #ebe6e2; --lei: #fbf1ed; --acao: #c9281c; --acento: #92510a; }
  @media (prefers-color-scheme: dark) {
    :root { color-scheme: dark; --fundo: #141211; --texto: #f4efed; --secundario: #b0a8a5; --linha: #322c2a; --lei: #262120; --acao: #ff9d8d; --acento: #f2c46e; }
  }
  * { box-sizing: border-box; }
  body { margin: 0 auto; max-width: 80ch; padding: clamp(1rem, 4vw, 3rem) 1rem 4rem; font: 1rem/1.6 system-ui, sans-serif; background: var(--fundo); color: var(--texto); overflow-wrap: anywhere; }
  h1, h2, h3 { font-weight: 800; letter-spacing: -0.02em; line-height: 1.2; }
  h1 { font-size: clamp(2rem, 5vw, 3rem); }
  h2 { margin-top: 2.5rem; padding-top: 1rem; border-top: 1px solid var(--linha); }
  h4 { line-height: 1.4; }
  a, summary { color: var(--acao); }
  a:focus-visible, summary:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
  small, .meta { color: var(--secundario); }
  header .meta:first-child { color: var(--acento); font-weight: 600; }
  article { margin-top: 1.75rem; }
  .fundamento { margin: 1.2rem 0; }
  .fundamento p { margin: .5rem 0; }
  blockquote { margin: .5rem 0; padding: .85rem 1rem; border-left: 3px solid var(--acao); background: var(--lei); font: 1.1rem/1.7 Georgia, serif; white-space: pre-wrap; }
  details { margin: .8rem 0; }
  summary { padding: .45rem 0; cursor: pointer; font-weight: 600; }
  li + li { margin-top: .25rem; }
  @media print { :root { color-scheme: light; --fundo: #ffffff; --texto: #25262b; --secundario: #62666f; --linha: #ebe6e2; --lei: #fbf1ed; --acao: #c9281c; --acento: #92510a; } body { margin: 0; max-width: none; } h1, h2, h3, h4, summary { break-after: avoid; } }
`;

function textoLegal(d) {
  if (d.tipo === "literal")
    return (
      "<p>Texto legal integral</p><blockquote>" +
      html(d.texto) +
      "</blockquote>"
    );
  const tipo =
    d.tipo === "recorte" ? "Recorte do texto legal" : "Síntese editorial";
  const integral = d.contexto
    ? "<p>Texto legal integral</p><blockquote>" +
      html(d.contexto) +
      "</blockquote>"
    : "<p>O acervo contém apenas a síntese editorial. Consulte o artigo na fonte oficial.</p>";
  return `<p>${tipo}</p><blockquote>${html(d.texto)}</blockquote>${integral}`;
}

function fundamento(d, papel) {
  const metadados = [
    d.versaoNormativa,
    d.publicadoEm && "Publicação " + d.publicadoEm,
    d.vigenteDesde && "Vigência desde " + d.vigenteDesde,
    d.vigenteAte && "Vigência até " + d.vigenteAte,
    d.consultadoEm && "Consulta " + d.consultadoEm,
  ].filter(Boolean);
  return `<div class="fundamento" data-dispositivo="${html(d.id)}">
    <p><strong>${html(d.ref)}</strong> · ${html(d.diploma)}</p>
    ${papel ? "<p>" + html(papel) + "</p>" : ""}${textoLegal(d)}
    <p><small>${metadados.map(html).join(" · ")}</small><br><a href="${html(d.url)}">Fonte oficial · ${html(d.ref)}</a></p></div>`;
}

function gabarito(item, dispositivos) {
  const essenciais = item.essenciais.map((e) => `<li>${html(e)}</li>`).join("");
  const fontes = item.fontes
    .map((id) => fundamento(dispositivos.get(id)))
    .join("\n");
  return `<p><strong>Gabarito</strong></p><p>${html(item.resposta)}</p>
    <p><strong>Elementos essenciais</strong></p><ul>${essenciais}</ul>
    <details open><summary>Fundamentos do gabarito</summary>${fontes}</details>`;
}

function secaoDeEstudo(secao, i, unidade, dispositivos) {
  const artigos = secao.referencias
    .map(({ id, papel }) => fundamento(dispositivos.get(id), papel))
    .join("\n");
  const perguntas = unidade.perguntas
    .filter((p) => p.secaoId === secao.id)
    .map(
      (p, j) => `<article id="${html(p.id)}" data-pergunta="${html(p.id)}">
      <h4>${j + 1}. ${html(p.texto)}</h4>${gabarito(p, dispositivos)}</article>`,
    )
    .join("\n");
  return `<section id="${html(secao.id)}" data-secao="${html(secao.id)}"><h2>${i + 1}. ${html(secao.titulo)}</h2>
    <p>${html(secao.orientacao)}</p>${artigos}
    <h3>Conexão normativa</h3><p>${html(secao.conexao)}</p>
    ${perguntas ? "<h3>Perguntas e gabaritos</h3>" + perguntas : ""}</section>`;
}

function casoPratico(caso, i, dispositivos) {
  const itens = caso.quesitos
    .map(
      (q, j) => `<article data-quesito="${html(caso.id)}/${j + 1}">
    <h4>Quesito ${j + 1} · ${html(q.texto)}</h4>${gabarito(q, dispositivos)}</article>`,
    )
    .join("\n");
  return `<section id="${html(caso.id)}"><h3>Caso ${i + 1}</h3><p>${html(caso.fatos)}</p>${itens}</section>`;
}

function caderno(u, dispositivos) {
  const titulos = u.secoes
    .map((s) => `<li><a href="#${html(s.id)}">${html(s.titulo)}</a></li>`)
    .join("\n");
  const confirmacao = u.conferencia
    ? ` · Conferência em ${html(u.conferencia.data)} por ${html(u.conferencia.responsavel)}`
    : "";
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${html(u.titulo)} · Caderno de revisão Lume</title><style>${estilo}</style></head><body>
<header><p class="meta">Lume · Caderno de revisão jurídica e pedagógica</p><h1>${html(u.titulo)}</h1>
<p>${html(u.objetivo)}</p><p class="meta">Revisão editorial ${u.revisaoEditorial} · Situação no acervo: ${html(u.situacao)}${confirmacao}</p></header>
<nav aria-label="Índice"><h2>Índice</h2><ol>${titulos}<li><a href="#casos">Casos e soluções</a></li></ol></nav>
<main>${u.secoes.map((s, i) => secaoDeEstudo(s, i, u, dispositivos)).join("\n")}
<section id="casos"><h2>Casos e soluções</h2>${u.casos.map((c, i) => casoPratico(c, i, dispositivos)).join("\n")}</section></main></body></html>
`;
}

try {
  const [id, ...extras] = process.argv.slice(2);
  if (!id || extras.length)
    throw new Error("Uso: node scripts/caderno-revisao.mjs <id-da-unidade>");
  const { unidades, dispositivos } = catalogoEditorial();
  const unidade = unidades.find((u) => u.id === id);
  if (!unidade) throw new Error("Unidade ausente do acervo: " + id);
  process.stdout.write(caderno(unidade, dispositivos));
} catch (erro) {
  process.stderr.write(erro.message + "\n");
  process.exitCode = 1;
}
