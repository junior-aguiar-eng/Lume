import {
  LIMITE_NOTA_MARGINAL,
  funcaoDoGrifo,
  grifosDoDispositivo,
  notaMarginalDoDispositivo,
  textoDoLeitor,
} from "../dominio/grifos.js";
import { unidadesDoArtigo, conexoesDoArtigo } from "../dominio/conexoes.js";
import {
  conferenciaDoArtigo,
  dominio,
  rotulosDeConferencia,
  rotulosDeEstado,
  situacaoDoArtigo,
} from "../dominio/lei.js";
import { notas } from "../dominio/revisao.js";
import { estadoDoArtigo, notasDoArtigo } from "../dominio/revisao-artigos.js";
import { avaliacaoArtigo } from "./avaliacao-artigo.js";
import { btn, classeDaSigla, data, html } from "./elementos.js";
import { grifosDaLei, linhasDaNorma, rotulosDeGrifo } from "./grifos.js";
import { cabecalhoDaPagina } from "./esqueleto.js";
import { pontesDoArtigo, tensoesDoArtigo } from "../dominio/mapa-instituto.js";
import { trilhaDoMetodo } from "../dominio/painel.js";
import {
  dataCurta,
  localizacao,
  proveniencia,
  textoDaNorma,
  zonasDoTexto,
} from "./lei.js";
import {
  conexoesDoPainel,
  etiquetaDeEstado,
  mapaDaUnidadeHtml,
} from "./mapa.js";
import {
  mapaDoInstitutoHtml,
  marcaDePonte,
  pontesDoPainel,
} from "./mapa-instituto.js";
import { meusGrifosHtml } from "./meus-grifos.js";
import {
  abasDoCapitulo,
  artigoEmFoco,
  barraDoCapitulo,
  capituloEmCartoes,
  escolhaDoInstituto,
  estruturaPorInstituto,
  institutoEscolhido,
  passoDoArtigo,
  recordarOCapitulo,
  trilhoDoInstituto,
  visaoDoInstituto,
  voltaAoInstituto,
} from "./tela-instituto.js";
import { mapasDoInstituto } from "../dominio/microecossistema.js";
import { fixarOCapitulo, telaDoCaso } from "./fixar-capitulo.js";
import { institutoDoArtigo } from "../dominio/instituto.js";
import { laboratorioHtml } from "./laboratorio.js";

// Tela Lei (seção 6.2): estrutura do código com domínio por capítulo,
// texto contínuo com o estado de cada artigo na margem e painel do artigo.

const porcento = (valor) => Math.round(valor * 100) + "%";
const rotuloDominio = (valor) =>
  valor === undefined ? "Nova" : "Domínio " + porcento(valor);
const quantidade = (n, um, varios) => n + " " + (n === 1 ? um : varios);

function conferencia(catalogo, d) {
  return conferenciaDoArtigo(
    d,
    catalogo.referenciasDoArtigo(d).map((r) => r.unidade),
  );
}

function etiquetaDeConferencia(catalogo, d) {
  const c = conferencia(catalogo, d);
  return `<small class="lei-conferencia" data-conferencia="${c}">${rotulosDeConferencia.get(c)}</small>`;
}

function canonico(catalogo, d) {
  return catalogo.artigo(d.sigla, d.artigo) ?? d;
}

function primeiroDoTema(catalogo, tema) {
  const d = catalogo.dispositivos.get(tema.secoes[0].referencias[0].id);
  return d && canonico(catalogo, d);
}

// Tema que acompanha o artigo escolhido: o atual, se o cobre; senão, o
// primeiro tema que o estuda.
export function temaDoArtigo(catalogo, d, atual) {
  const temas = catalogo.referenciasDoArtigo(d).map((r) => r.unidade);
  return (temas.find((u) => u.id === atual) ?? temas[0])?.id;
}

export function resolverLei(
  catalogo,
  { consulta = "", selecao, artigo, perfil },
) {
  const busca = consulta.trim();
  const temas = catalogo.doPerfil(catalogo.buscar(busca), perfil);
  const achados = busca ? catalogo.buscarArtigos(busca) : [];
  const escolhido = artigo && catalogo.dispositivos.get(artigo);
  let tema = temas.find((u) => u.id === selecao);
  if (!tema && !escolhido) tema = temas[0];
  const d =
    (escolhido && canonico(catalogo, escolhido)) ??
    achados[0] ??
    (tema && primeiroDoTema(catalogo, tema)) ??
    catalogo.artigos[0];
  return { busca, temas, achados, tema, d };
}

function niveis(d) {
  return d.localizacao.filter((n) => n.nivel !== "Parte");
}

function intervalo(lista) {
  const [primeiro, ultimo] = [lista[0], lista.at(-1)];
  if (lista.length === 1) return "art. " + primeiro.artigo;
  return `arts. ${primeiro.artigo} ${lista.length === 2 ? "e" : "a"} ${ultimo.artigo}`;
}

function perguntasDe(catalogo, artigos) {
  return [
    ...new Map(
      artigos
        .flatMap((d) => catalogo.perguntasDoArtigo(d))
        .map((p) => [p.id, p]),
    ).values(),
  ];
}

function barra(valor, sigla) {
  const classe = sigla ? ` class="diploma-${classeDaSigla(sigla)}"` : "";
  return `<span class="lei-barra" aria-hidden="true"><span${classe} style="width: ${valor === undefined ? 0 : porcento(valor)}"></span></span>`;
}

// A unidade deixou de ser caminho próprio (D39): vive como sessão guiada do
// instituto. O modo "unidade" só atende aos endereços antigos da unidade.
const modosDaLei = [
  ["instituto", "Por instituto"],
  ["diploma", "Por diploma"],
];

// Lentes sobre o mesmo artigo: o texto legal, o mapa da unidade, os grifos
// do estudante e as unidades que estudam o artigo.
const lentesDaLei = [
  ["texto", "Texto"],
  ["mapa", "Mapa"],
  ["grifos", "Grifos"],
  ["unidades", "Unidades"],
];

// O instituto só vira lente quando existe um mapa para ele, e o laboratório,
// quando o instituto do artigo tem laboratório disponível (E18).
const lenteDoInstituto = ["instituto", "Instituto"];
const lenteDoLaboratorio = ["laboratorio", "Laboratório"];

function seletorDeLentes(lente, comInstituto, comLaboratorio) {
  const botoes = [
    ...lentesDaLei,
    ...(comInstituto ? [lenteDoInstituto] : []),
    ...(comLaboratorio ? [lenteDoLaboratorio] : []),
  ]
    .map(
      ([id, rotulo]) =>
        `<button type="button" data-a="lei-lente/${id}" aria-pressed="${id === lente}">${rotulo}</button>`,
    )
    .join("");
  return `<div class="lei-diplomas lei-lentes" role="group" aria-label="Lentes da Lei">${botoes}</div>`;
}

function seletorDeModo(modo) {
  const botoes = modosDaLei
    .map(
      ([id, rotulo]) =>
        `<button type="button" data-a="lei-modo/${id}" aria-pressed="${id === modo}">${rotulo}</button>`,
    )
    .join("");
  return `<div class="lei-diplomas lei-modos" role="group" aria-label="Como percorrer a lei">${botoes}</div>`;
}

// Unidades de estudo: reúnem artigos de um assunto, de qualquer diploma.
// Filtro opcional por perfil de prova: só aparece se o acervo tiver tags, e
// nunca esconde artigos da lei (D07).
function filtroDePerfil(catalogo, perfil) {
  if (!catalogo.perfis.length) return "";
  const opcoes = ["", ...catalogo.perfis]
    .map(
      (p) =>
        `<option value="${html(p)}"${p === (perfil ?? "") ? " selected" : ""}>${p ? html(p.replaceAll("-", " ")) : "Todos os perfis"}</option>`,
    )
    .join("");
  return `<label class="lei-rotulo" for="lei-perfil">Perfil de prova</label>
    <select id="lei-perfil" name="lei-perfil">${opcoes}</select>
    <p class="lei-ajuda">O filtro vale para as unidades. A lei seca é a mesma para todos.</p>`;
}

function unidadesDeEstudo(db, catalogo, temas, tema, now, perfil) {
  const porRamo = Map.groupBy(temas, (u) => u.ramo);
  const grupos = [...porRamo]
    .map(([ramo, doRamo]) => {
      const institutos = [...Map.groupBy(doRamo, (u) => u.instituto)]
        .map(([instituto, lista]) => {
          const itens = lista
            .map((u) => {
              const artigos = u.secoes
                .flatMap((s) =>
                  s.referencias.map((r) => catalogo.dispositivos.get(r.id)),
                )
                .filter(Boolean)
                .map((a) => canonico(catalogo, a));
              const valor = dominio(
                db.cards,
                perguntasDe(catalogo, artigos),
                now,
              );
              const siglasDoTema = [...new Set(artigos.map((a) => a.sigla))];
              return `<li><button type="button" data-a="selecionar/${html(u.id)}" aria-pressed="${u.id === tema?.id}">
                <span class="lei-cap-titulo">${html(u.titulo)}</span>
                <small>${html(siglasDoTema.join(" · "))} · ${rotuloDominio(valor)}</small>${barra(valor)}</button></li>`;
            })
            .join("");
          return `<h4>${html(instituto)}</h4><ul class="lei-temas">${itens}</ul>`;
        })
        .join("");
      return `<h3>${html(ramo)}</h3>${institutos}`;
    })
    .join("");
  return `<h2>Unidades de estudo</h2>${filtroDePerfil(catalogo, perfil)}
    <p class="lei-ajuda">Cada unidade reúne os artigos de um assunto, de qualquer código.</p>
    ${grupos || "<p>Nenhuma unidade com esses termos.</p>"}`;
}

// Estrutura de um diploma: capítulos com o domínio de cada um.
function estruturaDoDiploma(db, catalogo, d, now) {
  const siglas = Map.groupBy(catalogo.artigos, (a) => a.sigla);
  const opcoes = [...siglas]
    .map(
      ([sigla, [primeiro]]) =>
        `<option value="${html(primeiro.id)}"${sigla === d.sigla ? " selected" : ""}>${html(sigla)} · ${html(primeiro.diploma)}</option>`,
    )
    .join("");
  const atual = catalogo.capitulo(d);
  // O índice do código inteiro agrupa os capítulos a cada Parte ou Livro; só o
  // grupo do artigo aberto começa aberto, para a coluna não virar uma fila de
  // centenas de capítulos.
  const livro = (l) =>
    l[0].localizacao
      .filter((n) => ["Parte", "Livro"].includes(n.nivel))
      .map((n) =>
        n.nivel === "Parte"
          ? n.titulo
          : n.nivel + (n.numero ? " " + n.numero : "") + " · " + n.titulo,
      )
      .join(" › ");
  const grupos = [];
  for (const lista of catalogo.capitulos.values()) {
    if (lista[0].sigla !== d.sigla) continue;
    const rotulo = livro(lista);
    if (!grupos.length || grupos.at(-1).rotulo !== rotulo)
      grupos.push({ rotulo, listas: [] });
    grupos.at(-1).listas.push(lista);
  }
  const linha = (lista) => {
    const valor = dominio(db.cards, perguntasDe(catalogo, lista), now);
    const caminho = niveis(lista[0]).filter(
      (n) => !["Parte", "Livro"].includes(n.nivel),
    );
    const onde = caminho.slice(0, -1);
    return `<li><button type="button" data-a="artigo/${html(lista[0].id)}"${lista === atual ? ' aria-current="location"' : ""}>
        <span class="lei-cap-titulo">${html((caminho.at(-1) ?? niveis(lista[0]).at(-1))?.titulo ?? d.diploma)}</span>
        <small>${onde.length ? html(onde.map((n) => n.nivel + (n.numero ? " " + n.numero : "")).join(" › ")) + " · " : ""}${html(intervalo(lista))} · ${rotuloDominio(valor)}</small></button></li>`;
  };
  const capitulos = grupos
    .map((g) =>
      g.rotulo
        ? `<li class="lei-livro"><details${g.listas.includes(atual) ? " open" : ""}><summary><h3>${html(g.rotulo)}</h3><small>${g.listas.length} ${g.listas.length === 1 ? "capítulo" : "capítulos"}</small></summary><ol class="lei-capitulos-grupo">${g.listas.map(linha).join("")}</ol></details></li>`
        : g.listas.map(linha).join(""),
    )
    .join("");
  return `<label class="lei-rotulo" for="lei-diploma">Diploma</label>
    <select id="lei-diploma" name="lei-diploma">${opcoes}</select>
    <h2>${html(d.diploma)}</h2><ol class="lei-capitulos">${capitulos}</ol>`;
}

function estrutura(
  db,
  catalogo,
  d,
  temas,
  tema,
  modo,
  now,
  perfil,
  institutoId,
  trilho,
) {
  const corpo =
    modo === "diploma"
      ? estruturaDoDiploma(db, catalogo, d, now)
      : modo === "instituto"
        ? (trilho ?? estruturaPorInstituto(catalogo, institutoId))
        : unidadesDeEstudo(db, catalogo, temas, tema, now, perfil);
  return `<nav class="lei-estrutura" aria-label="Estrutura da lei">${seletorDeModo(modo)}${corpo}</nav>`;
}

function grifosDoArtigoNaLei(db, catalogo, artigo) {
  const fontes = [];
  for (const d of catalogo.dispositivos.values()) {
    if (d.sigla !== artigo.sigla || d.artigo !== artigo.artigo) continue;
    for (const g of grifosDoDispositivo(db.grifos, d))
      fontes.push({ grifo: g, origem: d });
  }
  return fontes;
}

function projetarGrifosNoContexto(entradas, artigo, contexto) {
  const projetados = [];
  const indiceUnico = (trecho) => {
    if (!trecho) return -1;
    const i = contexto.indexOf(trecho);
    return i >= 0 && contexto.indexOf(trecho, i + 1) === -1 ? i : -1;
  };
  for (const { grifo: g, origem } of entradas) {
    let inicio;
    if (
      (!artigo.contexto || g.escopo === "contexto") &&
      origem.id === artigo.id
    ) {
      inicio = g.inicio;
    } else {
      const recorte = textoDoLeitor(origem.texto);
      inicio = indiceUnico(g.trecho);
      if (inicio < 0) {
        const pre = recorte.slice(Math.max(0, g.inicio - 20), g.inicio);
        const pos = recorte.slice(g.fim, Math.min(recorte.length, g.fim + 20));
        const preLinha = pre.includes("\n")
          ? pre.slice(pre.lastIndexOf("\n") + 1)
          : pre;
        const posLinha = pos.includes("\n")
          ? pos.slice(0, pos.indexOf("\n"))
          : pos;
        const tentativas = [
          [pre, pos],
          [preLinha, posLinha],
          [preLinha, ""],
          ["", posLinha],
        ];
        for (const [antes, depois] of tentativas) {
          if (!antes && !depois) continue;
          const k = indiceUnico(antes + g.trecho + depois);
          if (k >= 0) {
            inicio = k + antes.length;
            break;
          }
        }
      }
    }
    if (inicio < 0) continue;
    const fim = inicio + g.trecho.length;
    if (projetados.some((x) => x.inicio < fim && x.fim > inicio)) continue;
    projetados.push({
      ...g,
      inicio,
      fim,
      chave: g.referenciaId + ":" + g.inicio,
    });
  }
  return projetados.sort((a, b) => a.inicio - b.inicio);
}

function oclusoesDoArtigo(catalogo, artigo, texto, grifos, oclusao) {
  if (!oclusao?.ativa) return [];
  const filtro = oclusao.funcao ?? "todos";
  const faixas = [];
  const revelada = (chave) =>
    Boolean(oclusao.todasReveladas || oclusao.reveladas?.has(chave));
  const sobrepoe = (de, ate) =>
    faixas.some((f) => f.inicio < ate && f.fim > de);
  for (const g of grifos) {
    const funcao = funcaoDoGrifo(g);
    if (filtro !== "todos" && funcao !== filtro) continue;
    const chave = `g:${artigo.id}:${g.inicio}:${g.fim}`;
    faixas.push({
      inicio: g.inicio,
      fim: g.fim,
      funcao,
      chave,
      revelada: revelada(chave),
    });
  }
  if (filtro === "todos") {
    for (const p of catalogo.perguntasDoArtigo(artigo)) {
      const trecho = p.trecho?.texto;
      if (!trecho) continue;
      const inicio = texto.indexOf(trecho);
      if (inicio < 0) continue;
      const fim = inicio + trecho.length;
      if (sobrepoe(inicio, fim)) continue;
      const chave = `t:${artigo.id}:${inicio}:${fim}`;
      faixas.push({
        inicio,
        fim,
        funcao: "trecho",
        chave,
        revelada: revelada(chave),
      });
    }
  }
  return faixas.sort((a, b) => a.inicio - b.inicio);
}

function textoNoCapitulo(db, catalogo, artigo, oclusao) {
  const texto = textoDoLeitor(artigo.contexto || artigo.texto);
  const grifos = projetarGrifosNoContexto(
    grifosDoArtigoNaLei(db, catalogo, artigo),
    artigo,
    texto,
  );
  const oclusoes = oclusoesDoArtigo(catalogo, artigo, texto, grifos, oclusao);
  return {
    html: linhasDaNorma(
      texto,
      grifos,
      zonasDoTexto(texto, artigo, catalogo),
      undefined,
      oclusoes,
    ),
    faixas: grifos.map((g) => g.inicio + "-" + g.fim).join(","),
    totalOclusoes: oclusoes.length,
  };
}

const filtrosDeOclusao = [
  ["todos", "Todos"],
  ["prazo", "Prazo"],
  ["excecao", "Exceção"],
  ["quem", "Quem age"],
  ["regra", "Regra"],
];

function barraDeOclusao(oclusao, totalOclusoes) {
  if (!oclusao?.ativa) return "";
  const filtro = oclusao.funcao ?? "todos";
  const botoes = filtrosDeOclusao
    .map(
      ([id, rotulo]) =>
        `<button type="button" data-a="lei-oclusao-filtro/${id}" aria-pressed="${filtro === id}">${rotulo}</button>`,
    )
    .join("");
  const resumo = totalOclusoes
    ? `${totalOclusoes} ${totalOclusoes === 1 ? "trecho ocultável" : "trechos ocultáveis"} neste capítulo. Clique ou pressione Enter na tarja para revelar.`
    : "Nenhum trecho ocultável com este filtro neste capítulo. Grife o texto para criar novas tarjas.";
  return `<div class="lei-oclusao-barra" data-oclusao-barra>
    <div class="lei-diplomas lei-filtros" role="group" aria-label="Filtro de oclusão">${botoes}</div>
    <div class="acoes-unidade">
      <button type="button" data-a="lei-oclusao-revelar-todos">Revelar todos</button>
      <button type="button" data-a="lei-oclusao-ocultar-todos">Ocultar todos</button>
    </div>
    <p class="lei-nota" role="status">${resumo}</p>
  </div>`;
}

function capitulo(db, catalogo, d, now, oclusao) {
  const lista = catalogo.capitulo(d);
  const caminho = niveis(d);
  let totalOclusoes = 0;
  const artigos = lista
    .map((artigo) => {
      const perguntas = catalogo.perguntasDoArtigo(artigo);
      const s = situacaoDoArtigo(db, perguntas, artigo, now);
      const atual = artigo.id === d.id;
      const ligados = conexoesDoArtigo(catalogo, artigo).ligacoes.length;
      const corpo = textoNoCapitulo(db, catalogo, artigo, oclusao);
      totalOclusoes += corpo.totalOclusoes;
      const temNota = Boolean(notaMarginalDoDispositivo(db, artigo));
      return `<article class="lei-artigo" data-lei-artigo="${html(artigo.id)}" data-grifos="${html(artigo.id)}" data-versao-normativa="${html(artigo.versaoNormativa)}" data-versao-texto="${html(artigo.versaoTexto)}" data-faixas="${corpo.faixas}"${atual ? ' aria-current="true"' : ""}>
        <div class="norma-integral" data-texto-grifavel tabindex="-1">${corpo.html}</div>
        <button type="button" class="lei-margem" data-a="artigo/${html(artigo.id)}" data-lei-estado="${html(artigo.id)}" aria-pressed="${atual}"><span class="oculto">Art. ${html(artigo.artigo)}: </span>${etiquetaDeEstado(s.estado)}${s.dominio === undefined ? "" : `<small>${rotuloDominio(s.dominio)}</small>`}<small>${quantidade(perguntas.length, "pergunta", "perguntas")}</small>${ligados ? `<small class="lei-ligacoes">${quantidade(ligados, "conexão", "conexões")}</small>` : ""}${temNota ? '<small class="lei-tem-nota">Com nota</small>' : ""}${marcaDePonte(catalogo, artigo)}${etiquetaDeConferencia(catalogo, artigo)}</button>
        ${proveniencia(artigo, { fonte: false })}</article>`;
    })
    .join("");
  const importados = lista.filter((a) => a.situacao === "importado");
  const aviso = importados.length
    ? `<p class="lei-nota lei-importado">Texto importado em ${html(dataCurta(importados[0].consultadoEm))} (${html(importados[0].fonteImportada)}). A conferência com a publicação oficial está pendente: o texto pode ser lido, buscado, grifado e anotado, e ainda não gera perguntas.</p>`
    : "";
  return `<section class="lei-capitulo" aria-labelledby="titulo-capitulo">
    <p class="lei-caminho">${html([d.sigla, ...caminho.map((n) => n.nivel + (n.numero ? " " + n.numero : ""))].join(" › "))} · ${html(intervalo(lista))}</p>
    <h2 id="titulo-capitulo">${html(caminho.at(-1)?.titulo ?? d.diploma)}</h2>${barraDeOclusao(oclusao, totalOclusoes)}${oclusao?.ativa ? "" : grifosDaLei(d)}${aviso}${artigos}</section>`;
}

function trecho(d, busca) {
  const linhas = textoDoLeitor(d.contexto || d.texto).split(/\n+/);
  const normal = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const palavras = normal(busca).match(/\p{L}{3,}/gu) ?? [];
  const linha =
    linhas.find((l) => palavras.some((p) => normal(l).includes(p))) ??
    linhas[0];
  return linha.length > 160 ? linha.slice(0, 157) + "…" : linha;
}

export const LIMITE_RESULTADOS_LEI = 40;

function resultados(achados, d, busca, limite = LIMITE_RESULTADOS_LEI) {
  if (!achados.length) return "";
  const visiveis = achados.slice(0, Math.max(1, limite));
  const restantes = achados.length - visiveis.length;
  const itens = visiveis
    .map(
      (a) =>
        `<li><button type="button" data-a="artigo/${html(a.id)}" aria-pressed="${a.id === d.id}"><span class="diploma diploma-${classeDaSigla(a.sigla)}">${html(a.sigla)}</span> <strong>Art. ${html(a.artigo)}</strong> <span class="lei-trecho">${html(trecho(a, busca))}</span></button></li>`,
    )
    .join("");
  const mais = restantes
    ? `<button type="button" class="lei-mais-resultados" data-a="lei-mais-resultados">Mostrar mais (${quantidade(restantes, "artigo restante", "artigos restantes")})</button>`
    : "";
  return `<section class="lei-resultados" aria-labelledby="titulo-resultados">
    <h2 id="titulo-resultados">Na lei · ${quantidade(achados.length, "artigo", "artigos")}</h2><ol>${itens}</ol>${mais}</section>`;
}

function testeRapido(db, d, perguntas, now, comAvaliacao = true) {
  const disponiveis = perguntas.filter(
    (p) => !(Object.hasOwn(db.cards, p.id) && db.cards[p.id].dueAt <= now),
  );
  const vencidas = perguntas.length - disponiveis.length;
  const itens = disponiveis
    .map(
      (p, i) =>
        `<li data-teste${i ? " hidden" : ""}><p class="teste-posicao" tabindex="-1">Pergunta ${i + 1} de ${disponiveis.length}</p>
        <p class="teste-enunciado">${html(p.texto)}</p>
        <details class="teste-resposta"><summary>Revelar resposta</summary><p>${html(p.resposta)}</p></details></li>`,
    )
    .join("");
  const aviso = vencidas
    ? `<p class="lei-nota">${quantidade(vencidas, "pergunta vencida fica", "perguntas vencidas ficam")} para Revisar.</p>`
    : "";
  const vazio = perguntas.length
    ? ""
    : d.situacao === "importado"
      ? "<p>Texto importado, com conferência pendente: as perguntas só nascem depois da conferência humana.</p>"
      : "<p>Este artigo ainda não tem perguntas no acervo.</p>";
  return `<section class="lei-teste" aria-labelledby="painel-teste"><h3 id="painel-teste">Teste rápido</h3>
    ${itens ? '<ol class="teste-perguntas">' + itens + "</ol>" : ""}${disponiveis.length > 1 ? '<button type="button" data-teste-seguinte>Próxima pergunta</button>' : ""}${aviso}${vazio}
    ${comAvaliacao ? `<p class="lei-nota">Como está este artigo para você?</p>${avaliacaoArtigo(db, d, now)}` : ""}</section>`;
}

function caso(catalogo, d) {
  const [primeiro] = catalogo.casosDoArtigo(d);
  if (!primeiro) return "";
  return `<section aria-labelledby="painel-caso"><h3 id="painel-caso">Aplique</h3>
    <p class="lei-caso">${html(primeiro.caso.fatos)}</p>
    <p class="lei-nota">Caso da unidade “${html(primeiro.unidade.titulo)}”, resolvido ao final da sessão.</p></section>`;
}

const escolhaDaNota = new Map(
  [...notasDoArtigo].map(([escolha, nota]) => [
    nota,
    escolha === "entendi" ? "Entendi" : "Preciso revisar",
  ]),
);

function historico(db, d, perguntas) {
  const porId = new Map(perguntas.map((p) => [p.id, p]));
  const eventos = db.historico
    .filter((e) => porId.has(e.perguntaId ?? e.id))
    .map((e) => ({
      // Registros migrados da versão 1 não guardam a data do evento.
      quando: e.data ?? e.registro.reviewTime,
      texto: porId.get(e.perguntaId ?? e.id).texto,
      nota: notas.get(e.registro.rating),
    }));
  for (const { registro } of estadoDoArtigo(db, d)?.historico ?? [])
    eventos.push({
      quando: registro.reviewTime,
      texto: "Leitura do artigo",
      nota: escolhaDaNota.get(registro.rating),
    });
  eventos.sort((a, b) => b.quando - a.quando);
  const itens = eventos
    .slice(0, 5)
    .map(
      (e) =>
        `<li><time datetime="${e.quando.toISOString()}">${data(e.quando)}</time> <span>${html(e.texto)}</span> <strong>${html(e.nota ?? "")}</strong></li>`,
    )
    .join("");
  return `<section aria-labelledby="painel-historico"><h3 id="painel-historico">Seu histórico neste artigo</h3>
    ${itens ? '<ol class="lei-historico">' + itens + "</ol>" : "<p>Nenhuma tentativa registrada.</p>"}</section>`;
}

function grifos(db, catalogo, d) {
  const entradas = grifosDoArtigoNaLei(db, catalogo, d);
  const lista = entradas.map(({ grifo }) => grifo);
  const temRecorte =
    d.contexto || entradas.some(({ origem }) => origem.id !== d.id);
  const nota =
    lista.length && temRecorte
      ? '<p class="lei-nota">Grifos feitos no recorte da unidade.</p>'
      : "";
  const todos = db.grifos?.length
    ? '<button type="button" data-a="lei-lente/grifos">Ver todos os meus grifos</button>'
    : "";
  return `<section aria-labelledby="painel-grifos"><h3 id="painel-grifos">Grifos</h3>
    ${lista.length ? '<ul class="lei-grifos">' + lista.map((g) => `<li><mark class="grifo grifo-${funcaoDoGrifo(g)}">${html(g.trecho)}</mark> <small>${rotulosDeGrifo.get(funcaoDoGrifo(g))}</small></li>`).join("") + "</ul>" + nota : "<p>Nenhum grifo neste artigo.</p>"}${todos}</section>`;
}

function leituraEspelhada(catalogo, artigoEspelhado) {
  const esp = artigoEspelhado && catalogo.dispositivos.get(artigoEspelhado);
  if (!esp) return "";
  const [tensao] = tensoesDoArtigo(catalogo, esp);
  return `<section class="lei-espelhada" data-espelhada="${html(esp.id)}" aria-labelledby="espelhada-titulo">
    <div class="lei-espelhada-topo">
      <div>
        <p class="lei-espelhada-eyebrow">Leitura espelhada</p>
        ${localizacao(esp)}
        <h3 id="espelhada-titulo" tabindex="-1">${html(esp.ref)}</h3>
        ${tensao ? `<small class="lei-tensao">${html(tensao.rotulo)}</small>` : ""}
      </div>
    </div>
    <div class="norma-integral">${textoDaNorma(esp, catalogo)}</div>
    ${proveniencia(esp, { fonte: false })}
    <div class="lei-espelhada-acoes">
      <button type="button" data-a="artigo/${html(esp.id)}" data-lente="texto">Abrir na Lei</button>
      <button type="button" data-a="espelhada-fechar">Fechar comparação</button>
    </div>
  </section>`;
}

function notaMarginalHtml(db, d, notaStatus) {
  const nota = notaMarginalDoDispositivo(db, d);
  const texto = nota?.texto ?? "";
  return `<section class="lei-nota-marginal" aria-labelledby="painel-nota-marginal" data-nota-marginal="${html(d.id)}">
    <h3 id="painel-nota-marginal">Nota marginal</h3>
    <label for="campo-nota-marginal">Anotação curta sobre ${html(d.ref)} (até ${LIMITE_NOTA_MARGINAL} caracteres)</label>
    <textarea id="campo-nota-marginal" name="nota-marginal" rows="3" maxlength="${LIMITE_NOTA_MARGINAL}" data-nota-artigo="${html(d.id)}" data-nota-versao="${html(d.versaoTexto)}" placeholder="Ex.: atenção ao prazo, exceção ou remissão cruzada">${html(texto)}</textarea>
    <div class="lei-nota-marginal-rodape">
      <small data-nota-contador>${texto.length}/${LIMITE_NOTA_MARGINAL}</small>
      <div class="acoes-unidade">
        <button type="button" data-a="salvar-nota-marginal" data-item="${html(d.id)}" data-versao="${html(d.versaoTexto)}">Salvar nota</button>
        ${nota ? `<button type="button" data-a="remover-nota-marginal" data-item="${html(d.id)}" data-versao="${html(d.versaoTexto)}">Remover nota</button>` : ""}
      </div>
    </div>
    <p class="lei-nota" role="status" data-status-nota>${notaStatus && notaStatus.id === d.id ? html(notaStatus.texto) : ""}</p>
  </section>`;
}

function painel(db, catalogo, d, modo, now, artigoEspelhado, notaStatus) {
  const perguntas = catalogo.perguntasDoArtigo(d);
  const s = situacaoDoArtigo(db, perguntas, d, now);
  return `<aside class="lei-painel" id="lei-painel" data-regiao="contexto" aria-labelledby="painel-titulo">
    ${leituraEspelhada(catalogo, artigoEspelhado)}
    ${localizacao(d)}${modo === "unidade" ? `<button type="button" class="lei-ver-codigo" data-a="lei-modo/diploma">Ver na estrutura do ${html(d.sigla)}</button>` : ""}
    <h2 id="painel-titulo" tabindex="-1">${html(d.ref)}</h2>
    <p class="lei-situacao" data-lei-estado="${html(d.id)}">${etiquetaDeEstado(s.estado)}${s.dominio === undefined ? "" : " · " + rotuloDominio(s.dominio)}${etiquetaDeConferencia(catalogo, d)}</p>
    ${conexoesDoPainel(db, catalogo, d, now)}${pontesDoPainel(catalogo, d)}${testeRapido(db, d, perguntas, now)}${caso(catalogo, d)}${historico(db, d, perguntas)}${notaMarginalHtml(db, d, notaStatus)}${grifos(db, catalogo, d)}</aside>`;
}

// Centro da tela, conforme a lente: o texto da lei continua sendo o padrão e
// as conexões ficam no painel em todas elas.
function mapaDaTela(catalogo, tema, d, etapaDoMapa) {
  if (etapaDoMapa) {
    const daEtapa = (catalogo.mapas ?? []).find((m) =>
      m.etapas.some((e) => e.id === etapaDoMapa),
    );
    if (daEtapa) return daEtapa;
  }
  return (
    catalogo.mapaDaUnidade(tema ?? unidadesDoArtigo(catalogo, d)[0]) ??
    pontesDoArtigo(catalogo, d)[0]?.mapa
  );
}

function centro(
  db,
  catalogo,
  {
    lente,
    filtrosDeGrifos,
    etapaDoMapa,
    visaoDoMapa,
    conceitoDoMapa,
    artigoDoConceito,
    contrastes,
    mapaInstituto,
    laboratorios,
    laboratorio,
    oclusao,
  },
  tema,
  d,
  cartaoDoTema,
  now,
) {
  if (lente === "laboratorio" && laboratorios.length)
    return laboratorioHtml(
      catalogo,
      laboratorios,
      laboratorio?.id,
      laboratorio?.estados ?? new Map(),
    );
  if (lente === "mapa") {
    const unidade = tema ?? unidadesDoArtigo(catalogo, d)[0];
    return unidade
      ? mapaDaUnidadeHtml(db, catalogo, unidade, now)
      : '<section class="lei-mapa"><h2 id="titulo-mapa" tabindex="-1">Mapa da unidade</h2><p>Este artigo não pertence a nenhuma unidade do acervo atual.</p></section>';
  }
  if (lente === "instituto" && mapaInstituto)
    return mapaDoInstitutoHtml(
      db,
      catalogo,
      mapaInstituto,
      etapaDoMapa,
      now,
      contrastes,
      {
        visao: visaoDoMapa,
        conceitoId: conceitoDoMapa,
        artigoConceitoId: artigoDoConceito,
      },
    );
  if (lente === "grifos") return meusGrifosHtml(db, catalogo, filtrosDeGrifos);
  if (lente === "unidades") {
    const unidades = unidadesDoArtigo(catalogo, d);
    return `<section class="lei-unidades" aria-labelledby="titulo-unidades">
      <h2 id="titulo-unidades" tabindex="-1">Unidades que estudam ${html(d.ref)}</h2>
      ${unidades.length ? unidades.map(cartaoDoTema).join("") : "<p>Este artigo não pertence a nenhuma unidade do acervo atual.</p>"}</section>`;
  }
  return (
    (tema ? `<div class="lei-unidade-faixa">${cartaoDoTema(tema)}</div>` : "") +
    capitulo(db, catalogo, d, now, oclusao)
  );
}

// Objeto e estado do cabeçalho da Lei: o artigo escolhido e o que o
// estudante já sabe dele.
function resumoDoCabecalho(db, catalogo, d, now) {
  const s = situacaoDoArtigo(db, catalogo.perguntasDoArtigo(d), d, now);
  return {
    objeto: html(d.ref),
    estado:
      rotulosDeEstado.get(s.estado) +
      (s.dominio === undefined ? "" : " · " + rotuloDominio(s.dominio)),
  };
}

// Estado da carga da lei integral dos códigos (D12): o texto chega depois da
// primeira tela e o estudante vê quando ainda falta ou falhou.
function avisoDaCarga(integral) {
  if (!integral || integral === "pronta" || integral === "pendente") return "";
  if (integral === "falhou")
    return `<div class="lei-nota" role="alert"><p>Não foi possível carregar o texto integral dos códigos.</p>${btn("lei-integral-tentar", "Tentar de novo")}</div>`;
  return '<p class="lei-nota" role="status">Carregando o texto integral dos códigos…</p>';
}

export function telaLei(db, catalogo, estado, cartaoDoTema, now, demonstracao) {
  const { busca, temas, achados, tema, d } = resolverLei(catalogo, estado);
  const carga = avisoDaCarga(estado.integral);
  if (!d)
    return `${cabecalhoDaPagina("Lei", { demonstracao })}<div class="estado-vazio">${carga || "<h2>Nenhum código disponível.</h2><p>O acervo ainda não tem artigos para ler.</p>"}</div>`;
  const buscaDoInstituto = busca && estado.buscaDoInstituto;
  // Fora de um instituto aberto, a busca continua na leitura de consulta.
  const modo =
    busca && estado.modo === "instituto" && !buscaDoInstituto
      ? "unidade"
      : ["diploma", "instituto"].includes(estado.modo)
        ? estado.modo
        : "unidade";
  // Por instituto, a Lei tem três etapas: escolha, instituto e capítulo. Só a
  // última mostra o texto e o painel do artigo (E16).
  const instituto =
    modo === "instituto"
      ? institutoEscolhido(catalogo, estado.instituto?.id)
      : undefined;
  // O mapa e o laboratório do instituto abrem dentro dele (E20), pela mesma
  // lente que os abre na leitura isolada.
  const mapaDoInstituto =
    instituto &&
    (mapasDoInstituto(catalogo, instituto).find((m) =>
      m.etapas.some((e) => e.id === estado.etapaDoMapa),
    ) ??
      mapasDoInstituto(catalogo, instituto)[0]);
  const labsDoInstituto = instituto
    ? catalogo.laboratoriosDoInstituto(instituto.id)
    : [];
  const etapa =
    modo !== "instituto"
      ? "texto"
      : !instituto
        ? "escolha"
        : ["artigo", "caso"].includes(estado.instituto?.etapa)
          ? estado.instituto.etapa
          : estado.lente === "instituto" && mapaDoInstituto
            ? "mapa"
            : estado.lente === "laboratorio" && labsDoInstituto.length
              ? "laboratorio"
              : estado.instituto?.etapa === "capitulo"
                ? "capitulo"
                : "instituto";
  const aba = ["recordar", "aplicar"].includes(estado.instituto?.aba)
    ? estado.instituto.aba
    : "ler";
  // O texto com lentes e painel é só da Lei por unidade e por diploma; no
  // instituto, capítulo e artigo têm telas próprias (D32).
  const noTexto = etapa === "texto";
  const mapaInstituto = mapaDaTela(catalogo, tema, d, estado.etapaDoMapa);
  const comInstituto = Boolean(mapaInstituto);
  const laboratorios = catalogo.laboratoriosDoInstituto(
    institutoDoArtigo(catalogo, d)?.id,
  );
  const comLaboratorio = laboratorios.length > 0;
  const lente =
    lentesDaLei.some(([id]) => id === estado.lente) ||
    (comInstituto && estado.lente === "instituto") ||
    (comLaboratorio && estado.lente === "laboratorio")
      ? estado.lente
      : "texto";
  const foco = Boolean(estado.focoLei);
  const oclusao = estado.oclusaoLei;
  const mostrarRetorno =
    estado.retornoLei &&
    (estado.retornoLei.tipo !== "mapa" || lente !== "instituto");
  const barraRetorno = mostrarRetorno
    ? `<div class="lei-retorno" data-retorno-lei><button type="button" data-a="retorno-lei">${html(estado.retornoLei.rotulo)}</button></div>`
    : "";
  const botaoOclusao =
    lente === "texto"
      ? `<button type="button" class="lei-oclusao-btn" data-a="lei-oclusao" aria-pressed="${Boolean(oclusao?.ativa)}">${oclusao?.ativa ? "Sair da oclusão" : "Modo oclusão"}</button>`
      : "";
  const botaoFoco = `<button type="button" class="lei-foco-btn" data-a="lei-foco" aria-pressed="${foco}">${foco ? "Sair do modo foco" : "Modo foco"}</button>`;
  // O hero da Lei traz a trilha do método com "Ler" em destaque, como as
  // outras áreas; sem artigo escolhido, o cabeçalho fica no título.
  const cabecalho = (resumo) =>
    cabecalhoDaPagina("Lei", {
      ...resumo,
      compacto: true,
      demonstracao,
      trilha: trilhaDoMetodo(db, catalogo, now, estado.aRevisar ?? 0),
      ativo: "ler",
    });
  if (buscaDoInstituto)
    return `${cabecalho({})}<div class="lei lei-sem-painel lei-so-texto" data-modo="instituto">
      <div class="lei-texto" data-regiao="trabalho">
        ${btn("limpar-busca", "Voltar ao estudo")}${carga}
        ${resultados(achados, d, busca, estado.limiteResultados)}
        ${temas.length ? unidadesDeEstudo(db, catalogo, temas, tema, now, estado.perfil) : ""}
        ${!temas.length && !achados.length ? "<p>Nada encontrado na lei.</p>" : ""}
      </div></div>`;
  if (busca && !temas.length && !achados.length)
    return `${cabecalho({})}<div class="estado-vazio"><h2>Nada encontrado na lei.</h2><p>Confira a grafia ou busque pelo número do artigo.</p>${btn("limpar-busca", "Limpar busca")}</div>`;
  const textoDe = (artigo) =>
    textoNoCapitulo(db, catalogo, artigo, undefined).html;
  const emFoco = () => {
    const corpo = textoNoCapitulo(db, catalogo, d, oclusao);
    return artigoEmFoco(db, catalogo, instituto, d, {
      aviso: estado.instituto?.aviso,
      texto: corpo.html,
      faixas: corpo.faixas,
      oculto: Boolean(oclusao?.ativa),
      grifos: grifosDaLei(d),
      nota: notaMarginalHtml(db, d, estado.notaStatus),
    });
  };
  const doCapitulo = () =>
    barraDoCapitulo(db, catalogo, instituto, d, estado.instituto?.aviso) +
    abasDoCapitulo(db, catalogo, instituto, d, aba) +
    (aba === "recordar"
      ? recordarOCapitulo(db, catalogo, instituto, d, estado.instituto, now)
      : aba === "aplicar"
        ? fixarOCapitulo(db, catalogo, instituto, d)
        : capituloEmCartoes(db, catalogo, instituto, d, textoDe) +
          fixarOCapitulo(db, catalogo, instituto, d));
  const miolo =
    etapa === "escolha"
      ? escolhaDoInstituto(db, catalogo)
      : etapa === "instituto"
        ? visaoDoInstituto(
            db,
            catalogo,
            instituto,
            estado.instituto?.aviso,
            cartaoDoTema,
            estado.instituto?.destaque,
          )
        : etapa === "mapa"
          ? voltaAoInstituto(instituto) +
            mapaDoInstitutoHtml(
              db,
              catalogo,
              mapaDoInstituto,
              estado.etapaDoMapa,
              now,
              estado.contrastes,
              {
                visao: estado.visaoDoMapa,
                conceitoId: estado.conceitoDoMapa,
                artigoConceitoId: estado.artigoDoConceito,
              },
            )
          : etapa === "laboratorio"
            ? voltaAoInstituto(instituto) +
              laboratorioHtml(
                catalogo,
                labsDoInstituto,
                estado.laboratorio?.id,
                estado.laboratorio?.estados ?? new Map(),
              )
            : etapa === "capitulo"
              ? doCapitulo()
              : etapa === "caso"
                ? telaDoCaso(db, catalogo, instituto, d, estado.instituto, now)
                : etapa === "artigo"
                  ? emFoco()
                  : centro(
                      db,
                      catalogo,
                      {
                        lente,
                        filtrosDeGrifos: estado.filtrosDeGrifos,
                        etapaDoMapa: estado.etapaDoMapa,
                        visaoDoMapa: estado.visaoDoMapa,
                        conceitoDoMapa: estado.conceitoDoMapa,
                        artigoDoConceito: estado.artigoDoConceito,
                        contrastes: estado.contrastes,
                        mapaInstituto,
                        laboratorios,
                        laboratorio: estado.laboratorio,
                        oclusao,
                      },
                      tema,
                      d,
                      cartaoDoTema,
                      now,
                    );
  const ferramentas = noTexto
    ? `<div class="lei-ferramentas">${seletorDeLentes(lente, comInstituto, comLaboratorio)}<div class="lei-ferramentas-acoes">${botaoOclusao}${botaoFoco}</div></div>`
    : "";
  const passo =
    etapa === "artigo" ? passoDoArtigo(db, catalogo, instituto, d, now) : "";
  const lateral = noTexto
    ? painel(
        db,
        catalogo,
        d,
        modo,
        now,
        estado.artigoEspelhado,
        estado.notaStatus,
      )
    : "";
  return `${cabecalho(noTexto ? resumoDoCabecalho(db, catalogo, d, now) : {})}<div class="lei${foco && noTexto ? " lei-foco" : ""}${noTexto ? "" : " lei-sem-painel"}${["artigo", "caso"].includes(etapa) ? " lei-so-texto" : ""}${etapa === "artigo" ? " lei-com-passo" : ""}" data-foco="${foco}" data-modo="${modo}">${["artigo", "caso"].includes(etapa) ? "" : estrutura(db, catalogo, d, temas, tema, modo, now, estado.perfil, instituto?.id, etapa === "capitulo" ? trilhoDoInstituto(db, catalogo, instituto, d) : undefined)}
    <div class="lei-texto" data-regiao="trabalho">${barraRetorno}<div class="lei-carga" data-carga${carga ? "" : " hidden"}>${carga}</div>${ferramentas}${resultados(achados, d, busca, estado.limiteResultados)}${miolo}</div>
    ${lateral}${passo}</div>`;
}

// "Próxima pergunta" troca o item sem redesenhar o painel.
export function instalarTesteRapido(main) {
  main.addEventListener("click", (evento) => {
    const botao = evento.target.closest?.("[data-teste-seguinte]");
    if (!botao) return;
    const itens = [
      ...botao.closest(".lei-teste").querySelectorAll("[data-teste]"),
    ];
    const atual = itens.findIndex((item) => !item.hidden);
    const proximo = itens[(atual + 1) % itens.length];
    itens[atual].hidden = true;
    proximo.hidden = false;
    proximo.querySelector(".teste-posicao").focus();
  });
}
