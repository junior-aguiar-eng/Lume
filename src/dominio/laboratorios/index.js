import { enquadramento } from "./enquadramento.js";
import { legitima } from "./legitima.js";
import { linhaDoTempo } from "./linha-do-tempo.js";
import { partilhaConjugal } from "./partilha.js";

// Cada laboratório do acervo declara um `modelo`; este mapa o liga ao motor.
// Nenhum motor conhece instituto, unidade ou ramo (D22, D35).
// Os modelos `enquadramento` e `linha-do-tempo` leem as tabelas do próprio
// laboratório, que por isso também chega ao motor.
const motores = {
  "partilha-conjugal": partilhaConjugal,
  legitima,
  enquadramento,
  "linha-do-tempo": linhaDoTempo,
};

export const modeloTemMotor = (modelo) => Object.hasOwn(motores, modelo);

export function calcularLaboratorio(modelo, entradas, lab) {
  if (!modeloTemMotor(modelo))
    throw new Error("laboratório sem motor para o modelo " + modelo);
  return motores[modelo](entradas, lab);
}
