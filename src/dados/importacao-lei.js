import { createHash } from "node:crypto";

// Conversão da página de um código na Legislação Informatizada da Câmara dos
// Deputados para o arquivo da camada de lei integral (D12, seção 5.4).
// Roda só por decisão de quem mantém o acervo (scripts/importar-lei.mjs).

export const hashDoTexto = (texto) =>
  createHash("sha256").update(texto).digest("hex");

const entidades = Object.assign(Object.create(null), {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
});

function decodificar(texto) {
  return texto
    .replace(/&#x([0-9a-f]+);/gi, (_, n) =>
      String.fromCodePoint(parseInt(n, 16)),
    )
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(
      /&([a-z]+);/gi,
      (tudo, nome) => entidades[nome.toLowerCase()] ?? tudo,
    );
}

// Cada parágrafo da página vira um bloco de texto em linha única.
export function blocosDaPagina(pagina) {
  const corpo = pagina
    .replace(/<head[\s\S]*?<\/head>/i, "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<img[^>]*>/gi, "")
    .replace(/\s+/g, " ")
    .replace(/<\/(?:p|h[1-6]|li|tr|div|table)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  return decodificar(corpo)
    .split("\n")
    .map((linha) => linha.replace(/[\s ]+/g, " ").trim())
    .filter(Boolean);
}

const niveis = [
  ["PARTE", "Parte"],
  ["LIVRO", "Livro"],
  ["TÍTULO", "Título"],
  ["SUBTÍTULO", "Subtítulo"],
  ["CAPÍTULO", "Capítulo"],
  ["SEÇÃO", "Seção"],
  ["SUBSEÇÃO", "Subseção"],
];
const palavrasMenores = new Set(
  "a as o os de da das do dos sua suas seu seus e em no na nos nas ao aos à às por para com ou pelo pela pelos pelas sem sob sobre entre até".split(
    " ",
  ),
);

export function capitalizarTitulo(titulo) {
  if (titulo !== titulo.toUpperCase()) return titulo;
  return titulo
    .toLowerCase()
    .split(" ")
    .map((p, i) =>
      i && palavrasMenores.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1),
    )
    .join(" ");
}

const semAcento = (texto) => texto.normalize("NFD").replace(/\p{M}/gu, "");

// "PARTE GERAL", "LIVRO I", "TÍTULO I-A", "SUBTÍTULO II", "CAPÍTULO ÚNICO",
// "Seção Única". A fonte às vezes omite o acento ("TITULO", "CAPITULO"), então
// o rótulo é reconhecido sem ele; o título que o acompanha vem do bloco original.
function cabecalho(bloco) {
  const parte = /^PARTE (GERAL|ESPECIAL)$/i.exec(bloco);
  if (parte) return { k: 0, titulo: "Parte " + capitalizarTitulo(parte[1]) };
  if (/^LIVRO COMPLEMENTAR$/i.test(bloco)) return { k: 1, numero: undefined };
  const original = bloco.normalize("NFC");
  const m =
    /^(LIVRO|TITULO|SUBTITULO|CAPITULO|SECAO|SUBSECAO) ([IVXLCDM]+(?:-[A-Z])?|UNICO|UNICA)(?: ([A-ZÀ-Ý][^,.;]*))?$/i.exec(
      semAcento(original),
    );
  if (!m) return;
  const k = niveis.findIndex(
    ([nome]) => semAcento(nome) === m[1].toUpperCase(),
  );
  const numero = /^unic[oa]$/i.test(m[2])
    ? m[2].toUpperCase().endsWith("A")
      ? "Única"
      : "Único"
    : m[2].toUpperCase();
  // A remoção dos acentos preserva as posições, então o título sai do original.
  const titulo = m[3]
    ? original.slice(original.length - m[3].length)
    : undefined;
  return { k, numero, titulo };
}

const marcaDeNota =
  /^\((?:Artigo|Parágrafo|Inciso|Alínea|Item|Expressão|Palavra|Caput|Capítulo|Seção|Subseção|Título|Livro|Parte|Redação|Incluíd|Acrescid|Vide|Regulamento|Renumerad|Vigência|Prorrogad|Declarad|Mantid|Suspens|Dispositivo|Texto|Lei|Decreto|Alterad|Revigorad|Vetad)/i;
// O rótulo de um dispositivo sem conteúdo: só o número ou a marca de inciso.
const soRotulo =
  /^(?:Art\. ?[^ ]+|§ \d+º?|Parágrafo único\.?|[IVXLCDM]+ ?-|[a-z]\))?\s*$/;

// Notas de redação saem do texto e vão para notasRedacao; a marca de
// revogação fica no texto, porque é o conteúdo do dispositivo.
export function separarNotas(bloco) {
  const notas = [];
  const limpo = bloco
    .replace(/\s*\(([^()]*)\)/g, (tudo, dentro) => {
      const nota = "(" + dentro + ")";
      if (!marcaDeNota.test(nota) || /^\((?:Revogad|Vetad)/i.test(nota))
        return tudo;
      notas.push(nota.slice(1, -1));
      return "";
    })
    .trim();
  if (soRotulo.test(limpo) && notas.length) return { texto: bloco, notas: [] };
  return { texto: limpo, notas };
}

const reArtigo =
  /^Art\.? ?(\d{1,4}(?:\.\d{3})?)\s*(?:[º°]|o\b)?\s*(?:-\s*([A-Z]{1,2})\b)?\s*(?:[.º°]|\s|$)/;

export function numeroDoArtigo(bloco) {
  const m = reArtigo.exec(bloco);
  return m && m[1] + (m[2] ? "-" + m[2] : "");
}

// Posição do artigo no código; "1.815-A" fica entre "1.815" e "1.816", e "-AA" depois de "-Z".
export function ordemDoArtigo(artigo) {
  const m = /^([\d.]+)(?:-([A-Z]{1,2}))?$/.exec(artigo);
  if (!m) return 0;
  const [, n, letra = ""] = m;
  let sufixo = 0;
  for (const c of letra) sufixo = sufixo * 26 + (c.charCodeAt(0) - 64);
  return Number(n.replaceAll(".", "")) * 1000 + sufixo;
}

// "Arts. 757 a 777. (Revogados pela Lei ...)": a fonte funde faixas revogadas.
const reFaixa =
  /^Arts?\. ?(\d[\d.]*(?:-[A-Z])?) ?(?:a|ao) ?(\d[\d.]*(?:-[A-Z])?)\b/;

export function converterPagina(
  pagina,
  { sigla, diploma, fonte, versaoNormativa },
) {
  const blocos = blocosDaPagina(pagina);
  const capitulos = [];
  let pilha = [];
  let capitulo;
  let artigo;
  let ultima = -1;
  const capituloAtual = () => {
    if (!capitulo || capitulo.pilha !== pilha) {
      capitulo = { pilha, localizacao: pilha, artigos: [], revogados: [] };
      capitulos.push(capitulo);
    }
    return capitulo;
  };
  const fechar = () => {
    if (!artigo) return;
    artigo.texto = artigo.partes.join("\n\n");
    artigo.versaoTexto = hashDoTexto(artigo.texto);
    delete artigo.partes;
    artigo = undefined;
  };
  for (let i = 0; i < blocos.length; i++) {
    const bloco = blocos[i];
    if (/^Brasília, \d/.test(bloco) && ultima >= 0) break;
    const faixa = reFaixa.exec(bloco);
    if (faixa) {
      fechar();
      capituloAtual().revogados.push({
        de: faixa[1],
        ate: faixa[2],
        texto: bloco,
      });
      continue;
    }
    const numero = numeroDoArtigo(bloco);
    if (numero) {
      const ordem = ordemDoArtigo(numero);
      if (ordem <= ultima)
        throw new Error(
          `Art. ${numero} fora de ordem após o anterior (bloco ${i}): ${bloco.slice(0, 60)}`,
        );
      ultima = ordem;
      fechar();
      const { texto, notas } = separarNotas(bloco);
      artigo = { artigo: numero, partes: [texto], notasRedacao: notas };
      capituloAtual().artigos.push(artigo);
      continue;
    }
    const nivel = cabecalho(bloco);
    if (nivel) {
      fechar();
      let titulo = nivel.titulo;
      if (nivel.k > 0 && !titulo) {
        // O título pode vir depois de uma nota de redação do próprio cabeçalho.
        let j = i + 1;
        while (blocos[j]?.startsWith("(")) j++;
        const proximo = blocos[j];
        if (proximo && !numeroDoArtigo(proximo) && !cabecalho(proximo)) {
          titulo = proximo;
          i = j;
        }
      }
      const nome = niveis[nivel.k][1];
      const item = {
        nivel: nome,
        ...(nivel.numero ? { numero: nivel.numero } : {}),
        titulo: capitalizarTitulo(
          titulo ?? nome + (nivel.numero ? " " + nivel.numero : ""),
        ),
      };
      pilha = [
        ...pilha.filter(
          (n) => niveis.findIndex(([, x]) => x === n.nivel) < nivel.k,
        ),
        item,
      ];
      continue;
    }
    if (!artigo) continue;
    const { texto, notas } = separarNotas(bloco);
    // Nota solta depois do dispositivo pertence a ele.
    if (!texto && notas.length) artigo.notasRedacao.push(...notas);
    else {
      artigo.partes.push(texto);
      artigo.notasRedacao.push(...notas);
    }
  }
  fechar();
  return {
    formato: 1,
    sigla,
    diploma,
    situacao: "importado",
    versaoNormativa,
    fonte,
    capitulos: capitulos.map(({ localizacao, artigos, revogados }) => ({
      localizacao,
      ...(revogados.length ? { revogados } : {}),
      artigos: artigos.map((a) => ({
        artigo: a.artigo,
        texto: a.texto,
        versaoTexto: a.versaoTexto,
        ...(a.notasRedacao.length ? { notasRedacao: a.notasRedacao } : {}),
      })),
    })),
  };
}

const normalizar = (texto) => texto.replace(/\s+/g, " ").trim();

// Compara a lei guardada com a recém-lida da fonte e lista as divergências.
export function compararLeis(guardada, fonte) {
  const mapa = (lei) =>
    new Map(
      lei.capitulos.flatMap((c) =>
        c.artigos.map((a) => [a.artigo, { ...a, localizacao: c.localizacao }]),
      ),
    );
  const antes = mapa(guardada);
  const depois = mapa(fonte);
  const divergencias = [];
  for (const [artigo, a] of antes) {
    const b = depois.get(artigo);
    if (!b) divergencias.push({ artigo, tipo: "ausente na fonte" });
    else if (normalizar(a.texto) !== normalizar(b.texto))
      divergencias.push({
        artigo,
        tipo: "texto diferente",
        guardado: a.texto,
        fonte: b.texto,
      });
    else if (JSON.stringify(a.localizacao) !== JSON.stringify(b.localizacao))
      divergencias.push({ artigo, tipo: "localização diferente" });
  }
  for (const artigo of depois.keys())
    if (!antes.has(artigo))
      divergencias.push({ artigo, tipo: "ausente no acervo" });
  return { comparados: antes.size, divergencias };
}
