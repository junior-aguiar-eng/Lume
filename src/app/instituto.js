import {
  capituloDoArtigo,
  estruturaDoInstituto,
  vizinhosNoInstituto,
} from "../dominio/instituto.js";

// Passo seguinte (ou anterior) na Lei por instituto (E16): o artigo de
// destino e o aviso de quando a travessia muda de capítulo ou termina.
// Quando o artigo é o último do instituto, `destino` vem vazio.
export function passoNoInstituto(catalogo, institutoId, d, sentido = 1) {
  const instituto = (catalogo.institutos ?? []).find(
    (i) => i.id === institutoId,
  );
  if (!instituto) return {};
  const estrutura = estruturaDoInstituto(catalogo, instituto);
  const vizinhos = vizinhosNoInstituto(estrutura, d);
  const destino = sentido > 0 ? vizinhos.seguinte : vizinhos.anterior;
  if (!destino) {
    return sentido > 0
      ? {
          aviso: `Você chegou ao último artigo de ${instituto.titulo}.`,
          fim: true,
        }
      : {};
  }
  const daqui = capituloDoArtigo(estrutura, d);
  const dali = capituloDoArtigo(estrutura, destino);
  const aviso =
    sentido > 0 && daqui && dali && daqui !== dali
      ? `Capítulo concluído: ${daqui.titulo}. Agora, ${dali.rotulo} · ${dali.titulo}.`
      : undefined;
  return { destino, aviso };
}
