import { textoDoLeitor } from "./grifos.js";
import { pontesDoArtigo } from "./mapa-instituto.js";
import { citacoesDoTexto, resolverArtigoNoDiploma } from "./remissoes.js";

// Ligações entre artigos (F14a / E04), derivadas das seções (`referencias`),
// das remissões do próprio texto legal (inclusive interdiploma) e das pontes
// declaradas nos mapas do instituto.

const canonico = (catalogo, d) => catalogo.artigo(d.sigla, d.artigo) ?? d;
const mesmo = (a, b) => a.sigla === b.sigla && a.artigo === b.artigo;

// Remissões de cada artigo, calculadas uma vez por catálogo: para onde cada
// um aponta, o que não está no acervo e quem aponta para ele.
const indices = new WeakMap();

function indiceDeRemissoes(catalogo) {
  const existente = indices.get(catalogo);
  const versao = catalogo.versao?.();
  if (existente && existente.versao === versao) return existente;
  const cita = new Map();
  const citadoPor = new Map();
  for (const d of catalogo.artigos) {
    const alvos = new Map();
    const ausentes = new Map();
    const texto = textoDoLeitor(d.contexto || d.texto);
    const cabecalho = /^Art\. ?[\d.]+(?:[º°])?(?:-[A-Z]{1,2})?\.?/i.exec(texto);
    for (const { bruto, sigla } of citacoesDoTexto(
      texto,
      d,
      cabecalho?.[0].length ?? 0,
    )) {
      const diplomaAlvo = sigla ?? d.sigla;
      const alvo = resolverArtigoNoDiploma(catalogo, diplomaAlvo, bruto);
      if (!alvo) {
        if (diplomaAlvo === d.sigla)
          ausentes.set(bruto, d.sigla + ", art. " + bruto);
      } else if (!mesmo(alvo, d)) alvos.set(alvo.id, alvo);
    }
    cita.set(d.id, { alvos: [...alvos.values()], ausentes: [...ausentes] });
    for (const alvo of alvos.values())
      citadoPor.set(alvo.id, [...(citadoPor.get(alvo.id) ?? []), d]);
  }
  const posicoes = new Map(catalogo.artigos.map((d, i) => [d.id, i]));
  const indice = { cita, citadoPor, posicoes, versao };
  indices.set(catalogo, indice);
  return indice;
}

// Unidades que estudam o artigo, sem repetir.
export function unidadesDoArtigo(catalogo, d) {
  return [
    ...new Map(
      catalogo
        .referenciasDoArtigo(d)
        .map(({ unidade }) => [unidade.id, unidade]),
    ).values(),
  ];
}

// Tudo o que liga o artigo a outros: `cita`, `citadoPor`, `juntos` (seção,
// unidade e papel) e `pontes` (etapas do mapa do instituto entre diplomas).
export function conexoesDoArtigo(catalogo, artigo) {
  const d = canonico(catalogo, artigo);
  const indice = indiceDeRemissoes(catalogo);
  const ligacoes = new Map();
  const ausentes = new Map();
  const ligacao = (alvo) => {
    const outro = canonico(catalogo, alvo);
    if (!ligacoes.has(outro.id))
      ligacoes.set(outro.id, {
        artigo: outro,
        cita: false,
        citadoPor: false,
        juntos: [],
        pontes: [],
        unidades: unidadesDoArtigo(catalogo, outro),
      });
    return ligacoes.get(outro.id);
  };
  for (const { unidade, secao } of catalogo.referenciasDoArtigo(d))
    for (const referencia of secao.referencias) {
      const alvo = catalogo.dispositivos.get(referencia.id);
      if (!alvo) {
        // Um dispositivo ausente não vira nó, mas a ausência fica visível.
        ausentes.set(referencia.id, referencia.id);
        continue;
      }
      if (mesmo(alvo, d)) continue;
      const juntos = ligacao(alvo).juntos;
      if (!juntos.some((j) => j.secao === secao))
        juntos.push({ unidade, secao, papel: referencia.papel });
    }
  for (const ponte of pontesDoArtigo(catalogo, d))
    for (const alvo of ponte.artigos) {
      if (mesmo(alvo, d)) continue;
      const listaPontes = ligacao(alvo).pontes;
      if (!listaPontes.some((p) => p.etapa.id === ponte.etapa.id))
        listaPontes.push({
          mapa: ponte.mapa,
          etapa: ponte.etapa,
          relacao: ponte.relacao,
          tensao: ponte.tensao,
        });
    }
  const proprio = indice.cita.get(d.id);
  for (const alvo of proprio?.alvos ?? []) ligacao(alvo).cita = true;
  for (const [chave, rotulo] of proprio?.ausentes ?? [])
    ausentes.set(d.sigla + "|" + chave, rotulo);
  for (const origem of indice.citadoPor.get(d.id) ?? [])
    ligacao(origem).citadoPor = true;
  const { posicoes } = indice;
  return {
    artigo: d,
    unidades: unidadesDoArtigo(catalogo, d),
    ligacoes: [...ligacoes.values()].sort(
      (a, b) =>
        (posicoes.get(a.artigo.id) ?? 0) - (posicoes.get(b.artigo.id) ?? 0),
    ),
    foraDoAcervo: [...ausentes.values()],
  };
}

// Os artigos de uma unidade, na ordem das seções, e as remissões entre eles.
// Cada artigo fica na primeira seção que o traz; `tambem` lista as demais.
export function mapaDaUnidade(catalogo, unidade) {
  const posicao = new Map();
  const secoes = unidade.secoes.map((secao, indice) => ({
    secao,
    indice,
    nos: [],
  }));
  for (const { secao, indice } of secoes)
    for (const referencia of secao.referencias) {
      const alvo = catalogo.dispositivos.get(referencia.id);
      if (!alvo) continue;
      const d = canonico(catalogo, alvo);
      const existente = posicao.get(d.id);
      if (existente) {
        if (!existente.tambem.includes(indice) && existente.secao !== indice)
          existente.tambem.push(indice);
        continue;
      }
      const no = {
        artigo: d,
        secao: indice,
        papel: referencia.papel,
        tambem: [],
      };
      posicao.set(d.id, no);
      secoes[indice].nos.push(no);
    }
  const indice = indiceDeRemissoes(catalogo);
  const remissoes = [];
  for (const [id, no] of posicao)
    for (const alvo of indice.cita.get(id)?.alvos ?? [])
      if (posicao.has(alvo.id)) remissoes.push({ de: no.artigo, para: alvo });
  return { unidade, secoes, nos: [...posicao.values()], remissoes };
}
