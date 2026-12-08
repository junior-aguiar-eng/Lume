import { ordemDoArtigo } from "./artigos.js";
import { estadoDoArtigo } from "./revisao-artigos.js";

// Instituto (E16, D31): entrada da Lei por área do direito e instituto. O
// cadastro só diz qual é o tronco (código e intervalo de artigos); títulos e
// capítulos vêm do próprio código, e "estudado" é ter registro de leitura na
// versão atual do texto, sem campo novo. Nada aqui conhece um instituto.

const niveisDeAgrupamento = ["Parte", "Livro"];
const rotuloDoNivel = (n) => n.nivel + (n.numero ? " " + n.numero : "");

const artigoEstudado = (db, d) => Boolean(estadoDoArtigo(db, d));

// Áreas (ramos) com seus institutos cadastrados, na ordem do cadastro.
export function areasDoAcervo(catalogo) {
  const porRamo = Map.groupBy(catalogo.institutos ?? [], (i) => i.ramo);
  return [...porRamo].map(([ramo, institutos]) => ({ ramo, institutos }));
}

function noIntervalo(tronco, d) {
  const ordem = ordemDoArtigo(d.artigo);
  return (
    d.sigla === tronco.sigla &&
    ordem >= ordemDoArtigo(tronco.de) &&
    ordem <= ordemDoArtigo(tronco.ate)
  );
}

// O instituto cujo tronco cobre o artigo, se houver.
export function institutoDoArtigo(catalogo, d) {
  return (catalogo.institutos ?? []).find((i) => noIntervalo(i.tronco, d));
}

// Capítulos do instituto na ordem do código, derivados dos artigos já
// carregados. Cada entrada é a menor divisão que o texto mostra (um capítulo,
// ou a seção dentro dele) e traz os `cabecalhos` novos que a precedem, para a
// tela abrir "Título I" ou "Título III › Capítulo III" sem repetir. Só entram
// os artigos do intervalo; sem o texto integral a lista fica curta, por isso
// quem chama pede a lei inteira antes de mostrar contagens.
export function estruturaDoInstituto(catalogo, instituto) {
  const { tronco } = instituto;
  const capitulos = [];
  const artigos = [];
  let anteriores = [];
  for (const lista of catalogo.capitulos.values()) {
    const doIntervalo = lista.filter((d) => noIntervalo(tronco, d));
    if (!doIntervalo.length) continue;
    const [primeiro] = doIntervalo;
    const niveis = primeiro.localizacao.filter(
      (n) => !niveisDeAgrupamento.includes(n.nivel),
    );
    const proprio = niveis.at(-1);
    const acima = niveis.slice(0, -1).map((n, i, todos) => ({
      chave: todos
        .slice(0, i + 1)
        .map(rotuloDoNivel)
        .join(" › "),
      rotulo: rotuloDoNivel(n) + " · " + n.titulo,
    }));
    const cabecalhos = [];
    for (const [i, nivel] of acima.entries())
      if (anteriores[i]?.chave !== nivel.chave)
        cabecalhos.push({ nivel: i, rotulo: nivel.rotulo });
    anteriores = acima;
    capitulos.push({
      id: primeiro.id,
      artigos: doIntervalo,
      rotulo: proprio ? rotuloDoNivel(proprio) : primeiro.diploma,
      titulo: proprio?.titulo ?? primeiro.diploma,
      de: doIntervalo[0].artigo,
      ate: doIntervalo.at(-1).artigo,
      cabecalhos,
    });
    artigos.push(...doIntervalo);
  }
  // Só com o código carregado o instituto tem os dois extremos do tronco; antes
  // disso as contagens "n de N" ficariam curtas e a tela não deve exibi-las.
  const completa =
    artigos.length > 0 &&
    ordemDoArtigo(artigos[0].artigo) === ordemDoArtigo(tronco.de) &&
    ordemDoArtigo(artigos.at(-1).artigo) === ordemDoArtigo(tronco.ate);
  return { capitulos, artigos, completa };
}

export function progressoDe(db, artigos) {
  return {
    n: artigos.filter((d) => artigoEstudado(db, d)).length,
    total: artigos.length,
  };
}

// Capítulo (menor divisão) do artigo dentro da estrutura do instituto.
export const capituloDoArtigo = (estrutura, d) =>
  estrutura.capitulos.find((c) => c.artigos.some((a) => a.id === d.id));

// O capítulo que vem depois, para seguir da fixação ao estudo seguinte.
export const capituloSeguinte = (estrutura, capitulo) =>
  estrutura.capitulos[estrutura.capitulos.indexOf(capitulo) + 1];

// Último artigo do instituto que o estudante avaliou, com a data da avaliação.
function ultimoEstudado(db, artigos) {
  let ultimo;
  for (const d of artigos) {
    const quando = estadoDoArtigo(db, d)?.card.lastReviewAt;
    if (quando && (!ultimo || quando > ultimo.quando)) ultimo = { d, quando };
  }
  return ultimo;
}

// "Continuar de onde parei": o primeiro artigo ainda não estudado depois do
// último que o estudante avaliou; sem nada depois, o primeiro que falta. Sem
// leitura registrada, começa pelo primeiro artigo do instituto.
export function pontoDeRetomada(db, estrutura) {
  const { artigos } = estrutura;
  if (!artigos.length) return undefined;
  const ultimo = ultimoEstudado(db, artigos)?.d;
  if (!ultimo) return { artigo: artigos[0], tipo: "comecar" };
  const depois = artigos
    .slice(artigos.indexOf(ultimo) + 1)
    .find((d) => !artigoEstudado(db, d));
  const falta = depois ?? artigos.find((d) => !artigoEstudado(db, d));
  return falta
    ? { artigo: falta, tipo: "continuar" }
    : { artigo: ultimo, tipo: "concluido" };
}

// Vizinhos no instituto, passando de um capítulo ao outro.
export function vizinhosNoInstituto(estrutura, d) {
  const i = estrutura.artigos.findIndex((a) => a.id === d.id);
  if (i < 0) return {};
  return {
    anterior: estrutura.artigos[i - 1],
    seguinte: estrutura.artigos[i + 1],
  };
}

// O instituto em que o estudante leu por último, para "Continuar de onde
// parei" na escolha; sem leitura em nenhum, não há o que continuar.
export function retomadaDoAcervo(db, catalogo) {
  let melhor;
  for (const instituto of catalogo.institutos ?? []) {
    const estrutura = estruturaDoInstituto(catalogo, instituto);
    const quando = ultimoEstudado(db, estrutura.artigos)?.quando;
    if (quando && (!melhor || quando > melhor.quando))
      melhor = { instituto, estrutura, quando };
  }
  return melhor && { ...melhor, ponto: pontoDeRetomada(db, melhor.estrutura) };
}
