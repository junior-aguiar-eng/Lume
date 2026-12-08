import { centavos } from "./centavos.js";

// Modelo `legitima`: herança líquida, legítima, parte disponível e excesso do
// testamento. A ficha 1b traz os casos L1–L3. A colação soma-se só à parte
// indisponível (CC, art. 2.002, parágrafo único).

export function legitima(entradas) {
  const bens = centavos(entradas.bens ?? 0, "bens");
  const dividas = centavos(entradas.dividas ?? 0, "dividas");
  const colacao = centavos(entradas.colacao ?? 0, "colacao");
  const testamento = centavos(entradas.testamento ?? 0, "testamento");
  if (dividas > bens)
    return {
      calculavel: false,
      linhas: [],
      regras: [],
      avisos: ["heranca-insolvente"],
    };

  const liquida = bens - dividas;
  const disponivel = Math.floor(liquida / 2);
  // O centavo ímpar fica com a legítima, a parte protegida.
  const indisponivel = liquida - disponivel + colacao;
  const excesso = Math.max(0, testamento - disponivel);

  const regras = ["legitima-abate-e-soma", "metade-indisponivel"];
  if (colacao > 0) regras.push("colacao-na-indisponivel");
  if (excesso > 0) regras.push("reducao-excesso");
  return {
    calculavel: true,
    linhas: [
      {
        id: "heranca-liquida",
        valor: liquida,
        regras: ["legitima-abate-e-soma"],
      },
      {
        id: "legitima",
        valor: indisponivel,
        regras:
          colacao > 0
            ? ["metade-indisponivel", "colacao-na-indisponivel"]
            : ["metade-indisponivel"],
      },
      { id: "disponivel", valor: disponivel, regras: ["metade-indisponivel"] },
      {
        id: "excesso",
        valor: excesso,
        regras: excesso > 0 ? ["reducao-excesso"] : [],
      },
    ],
    regras,
    avisos: liquida % 2 ? ["sobra-centavos"] : [],
  };
}
