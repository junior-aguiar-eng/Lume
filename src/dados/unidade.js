import { acervo, demonstracao, leis } from "virtual:lume-acervo";
import { criarCatalogo, recortarAcervo } from "./catalogo.js";

export { demonstracao, leis };
export const catalogo = criarCatalogo(
  recortarAcervo(acervo.unidades, acervo.dispositivos, {
    demonstracao,
    mapas: acervo.mapas,
    institutos: acervo.institutos,
    laboratorios: acervo.laboratorios,
  }),
);
