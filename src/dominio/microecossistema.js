import { institutoDoArtigo } from "./instituto.js";
import { camadasDoMapa, referenciasDaCamada } from "./mapa-instituto.js";

// Microecossistema (E20, D39): o instituto é a unidade de estudo completa. O
// que pertence a ele sai do dado: a unidade e o mapa pertencem ao instituto
// cujo tronco contém algum artigo que citam; o laboratório, pelo `institutoId`.
// Nada aqui conhece um instituto pelo nome.

function doInstituto(catalogo, instituto, ids) {
  return ids.some((id) => {
    const d = catalogo.dispositivos.get(id);
    return d && institutoDoArtigo(catalogo, d)?.id === instituto.id;
  });
}

const idsDaUnidade = (unidade) => [
  ...unidade.secoes.flatMap((s) => (s.referencias ?? []).map((r) => r.id)),
  ...unidade.perguntas.flatMap((p) => p.fontes ?? []),
];

function idsDoMapa(mapa) {
  const camadas = camadasDoMapa(mapa);
  return mapa.etapas.flatMap((etapa) =>
    camadas.flatMap((c) => referenciasDaCamada(etapa, c.id).map((r) => r.id)),
  );
}

export const unidadesDoInstituto = (catalogo, instituto) =>
  catalogo.unidades.filter((u) =>
    doInstituto(catalogo, instituto, idsDaUnidade(u)),
  );

export const mapasDoInstituto = (catalogo, instituto) =>
  (catalogo.mapas ?? []).filter((m) =>
    doInstituto(catalogo, instituto, idsDoMapa(m)),
  );

// O que o microecossistema oferece, para o instituto mostrar de uma vez.
export function conteudoDoInstituto(catalogo, instituto) {
  const unidades = unidadesDoInstituto(catalogo, instituto);
  const mapas = mapasDoInstituto(catalogo, instituto);
  const ativas = new Set(catalogo.perguntas.map((p) => p.id));
  return {
    unidades,
    mapas,
    laboratorios: catalogo.laboratoriosDoInstituto(instituto.id),
    perguntas: new Set(
      unidades
        .flatMap((u) => u.perguntas.map((p) => p.id))
        .filter((id) => ativas.has(id)),
    ).size,
    casos: new Set(
      [...unidades, ...mapas].flatMap((item) => item.casos.map((c) => c.id)),
    ).size,
  };
}
