import {
  camadasDoMapa,
  referenciasDaCamada,
  rotulosDeFuncao,
  rotulosDeNota,
  rotulosDeRelacao,
} from "../dominio/mapa-instituto.js";
import { html } from "./elementos.js";

// Caderno de revisão de uma unidade ou microecossistema: documento HTML
// completo, com o texto legal integral em cada seção/etapa e no gabarito.
// Serve ao comando do editor (`scripts/caderno-revisao.mjs`) e aos botões da
// interface, que imprimem ou baixam. Os dados chegam prontos; nada aqui acessa a rede.

const estilo = `
  :root { color-scheme: light; --fundo: #f6f8fa; --texto: #1f2430; --secundario: #5b6270; --linha: #e3e8ee; --lei: #eef3f8; --acao: #c9281c; --acento: #92510a; }
  @media (prefers-color-scheme: dark) {
    :root { color-scheme: dark; --fundo: #141211; --texto: #f4efed; --secundario: #b0a8a5; --linha: #322c2a; --lei: #262120; --acao: #ff9d8d; --acento: #f2c46e; }
  }
  * { box-sizing: border-box; }
  body { margin: 0 auto; max-width: 82ch; padding: clamp(1rem, 4vw, 3rem) 1rem 4rem; font: 1rem/1.6 system-ui, sans-serif; background: var(--fundo); color: var(--texto); overflow-wrap: anywhere; }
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
  .nota { margin: .8rem 0; padding: .65rem .85rem; border-left: 3px solid var(--acento); background: var(--lei); }
  .tensao { display: inline-block; padding: .08rem .45rem; border: 1px solid var(--linha); border-radius: 999px; color: var(--acento); font-size: .8rem; font-weight: 700; }
  table { width: 100%; border-collapse: collapse; margin: 1rem 0; font-size: .92rem; }
  th, td { padding: .55rem .65rem; border: 1px solid var(--linha); text-align: left; vertical-align: top; }
  th { background: var(--lei); font-weight: 700; }
  blockquote { margin: .5rem 0; padding: .85rem 1rem; border-left: 3px solid var(--acao); background: var(--lei); font: 1.1rem/1.7 Georgia, serif; white-space: pre-wrap; }
  details { margin: .8rem 0; }
  summary { padding: .45rem 0; cursor: pointer; font-weight: 600; }
  li + li { margin-top: .25rem; }
  @media print { :root { color-scheme: light; --fundo: #ffffff; --texto: #1f2430; --secundario: #5b6270; --linha: #e3e8ee; --lei: #eef3f8; --acao: #c9281c; --acento: #92510a; } body { margin: 0; max-width: none; } h1, h2, h3, h4, summary { break-after: avoid; } }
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

function notaDoDispositivo(notasMarginais, d) {
  if (!notasMarginais || !d?.id) return "";
  const nota = notasMarginais[d.id];
  if (!nota || nota.versaoTexto !== d.versaoTexto) return "";
  return `<p class="nota"><strong>Sua nota marginal:</strong> ${html(nota.texto)}</p>`;
}

function fundamento(d, papel, tensao, notasMarginais) {
  if (!d) return "";
  const metadados = [
    d.versaoNormativa,
    d.publicadoEm && "Publicação " + d.publicadoEm,
    d.vigenteDesde && "Vigência desde " + d.vigenteDesde,
    d.vigenteAte && "Vigência até " + d.vigenteAte,
    d.consultadoEm && "Consulta " + d.consultadoEm,
  ].filter(Boolean);
  return `<div class="fundamento" data-dispositivo="${html(d.id)}">
    <p><strong>${html(d.ref)}</strong> · ${html(d.diploma)}${tensao ? ` <span class="tensao">${html(tensao)}</span>` : ""}</p>
    ${papel ? "<p>" + html(papel) + "</p>" : ""}${textoLegal(d)}${notaDoDispositivo(notasMarginais, d)}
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

function secaoDeEstudo(secao, i, unidade, dispositivos, notasMarginais) {
  const artigos = secao.referencias
    .map(({ id, papel }) =>
      fundamento(dispositivos.get(id), papel, undefined, notasMarginais),
    )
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

export function caderno(u, dispositivos, notasMarginais) {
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
<main>${u.secoes.map((s, i) => secaoDeEstudo(s, i, u, dispositivos, notasMarginais)).join("\n")}
<section id="casos"><h2>Casos e soluções</h2>${u.casos.map((c, i) => casoPratico(c, i, dispositivos)).join("\n")}</section></main></body></html>
`;
}

// Caderno completo do microecossistema (E06): linha do tempo de etapas, quadro
// comparativo entre diplomas, mapa conceitual, contrastes, casos integrados e
// notas de divergência — pronto para impressão ou leitura offline.
export function cadernoDoMapa(mapa, dispositivos) {
  const camadas = camadasDoMapa(mapa);
  const confirmacao = mapa.conferencia
    ? ` · Conferência em ${html(mapa.conferencia.data)} por ${html(mapa.conferencia.responsavel)}`
    : "";
  const avisoAmostra =
    mapa.situacao === "conferido"
      ? ""
      : '<p class="nota"><strong>Mapa em demonstração.</strong> Etapas, notas e contrastes aguardam conferência humana com a fonte oficial. Dispositivos ainda sem texto integral estão indicados como pendentes.</p>';

  const quadroLinhas = mapa.etapas
    .map((etapa, i) => {
      const celulas = camadas
        .map((c) => {
          const refs = referenciasDaCamada(etapa, c.id).map((r) => {
            if (r.pendente || !r.id) return `${html(r.ref)} (pendente)`;
            const d = dispositivos.get(r.id);
            const tensao =
              r.tensao || r.relacao === "superado-por"
                ? ` [${html(r.tensao ?? rotulosDeRelacao.get(r.relacao))}]`
                : "";
            return d ? html(d.ref) + tensao : html(r.id);
          });
          return `<td>${refs.length ? refs.join("; ") : "—"}</td>`;
        })
        .join("");
      return `<tr><td><strong>${i + 1}. ${html(etapa.titulo)}</strong><br><small>${html(rotulosDeFuncao.get(etapa.funcao) ?? etapa.funcao)} · ${html(etapa.ponte)}</small></td>${celulas}</tr>`;
    })
    .join("\n");

  const quadro = `<section id="quadro-comparativo"><h2>Quadro comparativo entre diplomas</h2>
    <table><thead><tr><th>Etapa e ponte</th>${camadas.map((c) => `<th>${html(c.rotulo === (c.sigla ?? c.rotulo) ? c.rotulo : `${c.rotulo} (${c.sigla})`)}</th>`).join("")}</tr></thead>
    <tbody>${quadroLinhas}</tbody></table></section>`;

  const blocoConceitos = mapa.conceitos?.length
    ? `<section id="conceitos"><h2>Mapa conceitual do instituto</h2>${mapa.conceitos
        .map((c) => {
          const refs = c.dispositivos
            .map((id) => dispositivos.get(id)?.ref ?? id)
            .map(html)
            .join(" · ");
          const ligacoes = (c.conexoes ?? [])
            .map((con) => {
              const destino = mapa.conceitos.find((x) => x.id === con.para);
              return `<li><strong>${html(con.rotulo)}</strong> → ${html(destino?.titulo ?? con.para)}</li>`;
            })
            .join("");
          return `<article id="conceito-${html(c.id)}"><h3>${html(c.titulo)}</h3><p>${html(c.resumo)}</p>
            <p><small>Dispositivos: ${refs}</small></p>
            ${ligacoes ? `<ul>${ligacoes}</ul>` : ""}</article>`;
        })
        .join("\n")}</section>`
    : "";

  const etapasHtml = mapa.etapas
    .map((etapa, i) => {
      const camadasHtml = camadas
        .map((c) => {
          const refs = referenciasDaCamada(etapa, c.id);
          if (!refs.length) return "";
          const itens = refs
            .map((r) => {
              if (r.pendente || !r.id)
                return `<p class="meta"><strong>${html(r.ref)}</strong> — Cadastro pendente de conferência na fonte oficial.</p>`;
              const tensao =
                r.tensao || r.relacao === "superado-por"
                  ? (r.tensao ?? rotulosDeRelacao.get(r.relacao))
                  : undefined;
              return fundamento(dispositivos.get(r.id), r.papel, tensao);
            })
            .join("\n");
          return `<h3>${html(c.sigla ?? c.rotulo)}</h3>${itens}`;
        })
        .join("\n");
      const notas = (etapa.notas ?? [])
        .map(
          (n) =>
            `<p class="nota"><strong>${html(rotulosDeNota.get(n.natureza) ?? n.natureza)}.</strong> ${html(n.texto)}<br><small>Fonte: ${html(n.fonte)}</small></p>`,
        )
        .join("\n");
      return `<section id="${html(etapa.id)}" data-etapa="${html(etapa.id)}">
        <h2>Etapa ${i + 1} · ${html(etapa.titulo)}</h2>
        <p class="meta">${html(rotulosDeFuncao.get(etapa.funcao) ?? etapa.funcao)} · Ponte: ${html(etapa.ponte)}</p>
        <p>${html(etapa.orientacao)}</p>
        ${camadasHtml}${notas}</section>`;
    })
    .join("\n");

  const contrastesHtml = (mapa.contrastes ?? []).length
    ? `<section id="contrastes"><h2>Exercícios de Contraste</h2>${mapa.contrastes
        .map((c) => {
          const hips = c.hipoteses
            .map((h) => {
              const fontes = h.fontes
                .map((id) => dispositivos.get(id)?.ref ?? id)
                .map(html)
                .join(" · ");
              return `<tr><td><strong>${html(h.rotulo)}</strong></td><td>${html(h.fatoVariavel)}</td><td><strong>${html(h.resultado)}</strong><br>${html(h.explicacao)}${h.ressalva ? `<br><small>Ressalva: ${html(h.ressalva)}</small>` : ""}</td><td>${fontes}</td></tr>`;
            })
            .join("\n");
          return `<article id="${html(c.id)}" data-contraste="${html(c.id)}">
            <h3>${html(c.titulo)}</h3>
            <p>${html(c.cenario)}</p>
            <p><strong>${html(c.pergunta)}</strong></p>
            <table><thead><tr><th>Hipótese</th><th>Fato variável</th><th>Efeito jurídico</th><th>Fundamento</th></tr></thead><tbody>${hips}</tbody></table>
          </article>`;
        })
        .join("\n")}</section>`
    : "";

  const casosHtml = mapa.casos.length
    ? `<section id="casos"><h2>Casos integrados</h2>${mapa.casos.map((c, i) => casoPratico(c, i, dispositivos)).join("\n")}</section>`
    : "";

  const indice = [
    '<li><a href="#quadro-comparativo">Quadro comparativo entre diplomas</a></li>',
    mapa.conceitos?.length
      ? '<li><a href="#conceitos">Mapa conceitual do instituto</a></li>'
      : "",
    ...mapa.etapas.map(
      (e, i) =>
        `<li><a href="#${html(e.id)}">Etapa ${i + 1} · ${html(e.titulo)}</a></li>`,
    ),
    (mapa.contrastes ?? []).length
      ? '<li><a href="#contrastes">Exercícios de Contraste</a></li>'
      : "",
    mapa.casos.length ? '<li><a href="#casos">Casos integrados</a></li>' : "",
  ]
    .filter(Boolean)
    .join("\n");

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${html(mapa.titulo)} · Caderno do microecossistema Lume</title><style>${estilo}</style></head><body>
<header><p class="meta">Lume · Caderno do microecossistema · ${html(mapa.ramo)} / ${html(mapa.instituto)}</p>
<h1>${html(mapa.titulo)}</h1>
<p>${html(mapa.objetivo)}</p>
<p class="meta">Revisão editorial ${mapa.revisaoEditorial} · Situação no acervo: ${html(mapa.situacao)}${confirmacao}</p>
${avisoAmostra}</header>
<nav aria-label="Índice"><h2>Índice</h2><ol>${indice}</ol></nav>
<main>${quadro}${blocoConceitos}${etapasHtml}${contrastesHtml}${casosHtml}</main></body></html>
`;
}

// Caderno de Pontos Críticos (E07): documento imprimível e offline reunindo
// perguntas com mais lapsos/falhas, artigos de menor estabilidade, casos errados
// e contrastes errados.
export function cadernoDePontosCriticos(criticos, catalogo, now = new Date()) {
  const dispositivos = catalogo.dispositivos;
  const dataHoje = now.toLocaleDateString("pt-BR");
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  const perguntasHtml = criticos.perguntas.length
    ? `<section id="perguntas-criticas"><h2>Perguntas com mais lapsos e falhas</h2>${criticos.perguntas
        .map((item, i) => {
          const p = item.pergunta;
          const etiqueta = item.leech
            ? '<span class="tensao">Ponto crítico</span> '
            : "";
          const meta = [
            plural(item.lapses, "lapso", "lapsos"),
            plural(item.falhas, "falha", "falhas"),
            item.unidade ? item.unidade.titulo : "",
          ]
            .filter(Boolean)
            .join(" · ");
          const bases = (p.fontes ?? [])
            .map((id) => fundamento(dispositivos.get(id)))
            .join("\n");
          return `<article id="critico-p-${html(p.id)}">
            <h3>${etiqueta}${i + 1}. ${html(p.texto)}</h3>
            <p class="meta">${html(meta)}</p>
            <p class="nota"><strong>Orientação:</strong> releia os dispositivos literais abaixo e compare o núcleo da regra antes da próxima revisão.</p>
            <details open><summary>Gabarito e fundamentos</summary>
            <p>${html(p.resposta)}</p>
            ${bases}</details></article>`;
        })
        .join("\n")}</section>`
    : "";

  const artigosHtml = criticos.artigos.length
    ? `<section id="artigos-criticos"><h2>Artigos de menor estabilidade</h2>${criticos.artigos
        .map((item) => {
          const d = item.dispositivo;
          const etiqueta = item.leech ? "Ponto crítico" : undefined;
          const papel = [
            `Estabilidade estimada: ${item.estabilidade.toFixed(1)} dias`,
            item.lapses ? plural(item.lapses, "lapso", "lapsos") : "",
            item.falhas ? plural(item.falhas, "falha", "falhas") : "",
          ]
            .filter(Boolean)
            .join(" · ");
          return fundamento(d, papel, etiqueta);
        })
        .join("\n")}</section>`
    : "";

  const casosHtml = criticos.casos.length
    ? `<section id="casos-criticos"><h2>Casos errados para refazer</h2>${criticos.casos
        .map((item, i) => {
          const origem = item.unidade?.titulo ?? item.mapa?.titulo ?? "";
          const nota = `<p class="meta">${html([origem, plural(item.erros, "erro", "erros"), item.lapses ? plural(item.lapses, "lapso", "lapsos") : ""].filter(Boolean).join(" · "))}</p>`;
          return `${nota}${casoPratico(item.caso, i, dispositivos)}`;
        })
        .join("\n")}</section>`
    : "";

  const contrastesHtml = criticos.contrastes.length
    ? `<section id="contrastes-criticos"><h2>Contrastes errados para reforçar</h2>${criticos.contrastes
        .map((item) => {
          const c = item.contraste;
          const hips = c.hipoteses
            .map((h) => {
              const fontes = h.fontes
                .map((id) => dispositivos.get(id)?.ref ?? id)
                .map(html)
                .join(" · ");
              return `<tr><td><strong>${html(h.rotulo)}</strong></td><td>${html(h.fatoVariavel)}</td><td><strong>${html(h.resultado)}</strong><br>${html(h.explicacao)}</td><td>${fontes}</td></tr>`;
            })
            .join("\n");
          return `<article id="critico-c-${html(c.id)}">
            <h3>${item.leech ? '<span class="tensao">Ponto crítico</span> ' : ""}${html(c.titulo)}</h3>
            <p class="meta">${html([item.mapa?.titulo, plural(item.lapses, "lapso", "lapsos"), plural(item.falhas, "falha", "falhas")].filter(Boolean).join(" · "))}</p>
            <p>${html(c.cenario)}</p>
            <table><thead><tr><th>Hipótese</th><th>Fato variável</th><th>Efeito jurídico</th><th>Fundamento</th></tr></thead><tbody>${hips}</tbody></table>
          </article>`;
        })
        .join("\n")}</section>`
    : "";

  const indice = [
    criticos.perguntas.length
      ? `<li><a href="#perguntas-criticas">Perguntas com mais lapsos e falhas (${criticos.perguntas.length})</a></li>`
      : "",
    criticos.artigos.length
      ? `<li><a href="#artigos-criticos">Artigos de menor estabilidade (${criticos.artigos.length})</a></li>`
      : "",
    criticos.casos.length
      ? `<li><a href="#casos-criticos">Casos errados (${criticos.casos.length})</a></li>`
      : "",
    criticos.contrastes.length
      ? `<li><a href="#contrastes-criticos">Contrastes errados (${criticos.contrastes.length})</a></li>`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const vazio = !criticos.total
    ? "<p>Nenhum ponto crítico registrado neste momento.</p>"
    : "";

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Caderno de Pontos Críticos · Lume</title><style>${estilo}</style></head><body>
<header><p class="meta">Lume · Caderno de Pontos Críticos · Gerado em ${html(dataHoje)}</p>
<h1>Caderno de Pontos Críticos</h1>
<p>Reúne automaticamente os pontos com mais lapsos no FSRS, artigos de menor estabilidade e casos ou contrastes errados para revisão dirigida.</p>
<p class="meta">${html(plural(criticos.total, "item crítico", "itens críticos"))}${criticos.totalLeeches ? ` · ${html(plural(criticos.totalLeeches, "ponto crítico por lapsos repetidos", "pontos críticos por lapsos repetidos"))}` : ""}</p></header>
${indice ? `<nav aria-label="Índice"><h2>Índice</h2><ol>${indice}</ol></nav>` : ""}
<main>${vazio}${perguntasHtml}${artigosHtml}${casosHtml}${contrastesHtml}</main></body></html>
`;
}

// Quadro imprimível de Prazos, Exceções e Legitimados (E08): documento HTML
// autônomo e offline derivado dos grifos funcionais e dos metadados do acervo.
export function cadernoDoQuadro(quadro, now = new Date()) {
  const dataHoje = now.toLocaleDateString("pt-BR");
  const rotulos = new Map([
    ["prazo", "Prazo"],
    ["excecao", "Exceção"],
    ["quem", "Legitimado / Quem age"],
  ]);
  const origens = new Map([
    ["grifo", "Seu grifo"],
    ["conferido", "Acervo conferido"],
    ["amostra", "Acervo (amostra)"],
  ]);
  const gruposHtml = quadro.grupos.length
    ? quadro.grupos
        .map(
          (g) => `<section id="grupo-${html(g.chave)}">
            <h2>${html(g.rotulo)}</h2>
            <table><thead><tr><th>Categoria</th><th>Trecho / regra</th><th>Dispositivo</th><th>Origem</th></tr></thead>
            <tbody>${g.itens
              .map(
                (item) => `<tr>
                  <td><strong>${html(rotulos.get(item.categoria) ?? item.categoria)}</strong></td>
                  <td>${html(item.trecho)}</td>
                  <td>${html(item.dispositivo.ref)}</td>
                  <td><small>${html(origens.get(item.origem) ?? item.origem)}</small></td>
                </tr>`,
              )
              .join("\n")}</tbody></table></section>`,
        )
        .join("\n")
    : "<p>Nenhum prazo, exceção ou legitimado registrado com os filtros atuais.</p>";

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Quadro de Prazos, Exceções e Legitimados · Lume</title><style>${estilo}</style></head><body>
<header><p class="meta">Lume · Quadro automático · Gerado em ${html(dataHoje)}</p>
<h1>Quadro de Prazos, Exceções e Legitimados</h1>
<p>Reúne automaticamente os grifos funcionais e os metadados de prazos, exceções e legitimados do acervo.</p>
<p class="meta">${quadro.total} ${quadro.total === 1 ? "item" : "itens"} no quadro.</p></header>
<main>${gruposHtml}</main></body></html>
`;
}
