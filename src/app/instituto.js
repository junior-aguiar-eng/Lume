import {
  capituloDoArtigo,
  estruturaDoInstituto,
  vizinhosNoInstituto,
} from "../dominio/instituto.js";

// Passo seguinte (ou anterior) na Lei por instituto (E16): o artigo de
// destino, ou o aviso de que o capítulo terminou. No
// último artigo de um capítulo o passo não segue adiante: `fixar` leva ao bloco
// "Fixar este capítulo" (E17), de onde o estudante decide o que fazer. Quando
// o artigo é o primeiro do instituto ao voltar, `destino` vem vazio.
export function passoNoInstituto(catalogo, institutoId, d, sentido = 1) {
  const instituto = (catalogo.institutos ?? []).find(
    (i) => i.id === institutoId,
  );
  if (!instituto) return {};
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const vizinhos = vizinhosNoInstituto(estrutura, d);
  const doCapitulo = capituloDoArtigo(estrutura, d);
  if (sentido > 0 && doCapitulo?.artigos.at(-1).id === d.id)
    return {
      fixar: true,
      aviso: vizinhos.seguinte
        ? `Capítulo concluído: ${doCapitulo.titulo}. Fixe-o com os casos ou siga ao próximo capítulo.`
        : `Você chegou ao último artigo de ${instituto.titulo}. Fixe o capítulo com os casos.`,
    };
  const destino = sentido > 0 ? vizinhos.seguinte : vizinhos.anterior;
  return destino ? { destino } : {};
}
