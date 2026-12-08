import { legitima } from "./legitima.js";
import { partilhaConjugal } from "./partilha.js";

// Cada laboratório do acervo declara um `modelo`; este mapa o liga ao motor.
// Nenhum motor conhece instituto, unidade ou ramo (D22, D35).
const motores = { "partilha-conjugal": partilhaConjugal, legitima };

export const modeloTemMotor = (modelo) => Object.hasOwn(motores, modelo);

export function calcularLaboratorio(modelo, entradas) {
  if (!modeloTemMotor(modelo))
    throw new Error("laboratório sem motor para o modelo " + modelo);
  return motores[modelo](entradas);
}
