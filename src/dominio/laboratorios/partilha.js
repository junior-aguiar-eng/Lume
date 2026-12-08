import { centavos, contagem, repartir } from "./centavos.js";

// Modelo `partilha-conjugal`: separa a meação da herança e reparte esta entre
// cônjuge, descendentes e ascendentes. Devolve valores, os IDs das regras
// aplicadas a cada linha e os IDs dos avisos; os textos vêm do acervo.
// A ficha 1b traz os casos P1–P10.

const regimes = ["parcial", "universal", "separacao", "sem-conjuge"];

const nada = (aviso) => ({
  calculavel: false,
  linhas: [],
  regras: [],
  avisos: [aviso],
});

export function partilhaConjugal(entradas) {
  const { regime } = entradas;
  if (!regimes.includes(regime))
    throw new RangeError("regime: desconhecido " + regime);
  const comuns = centavos(entradas.comuns ?? 0, "comuns");
  const particulares = centavos(entradas.particulares ?? 0, "particulares");
  const filhosComuns = contagem(entradas.filhosComuns ?? 0, "filhosComuns", 50);
  const filhosProprios = contagem(
    entradas.filhosProprios ?? 0,
    "filhosProprios",
    50,
  );
  const pais = contagem(entradas.pais ?? 0, "pais", 2);
  // Bens comuns só existem nas comunhões; sem cônjuge não há filho comum.
  const comunhao = regime === "parcial" || regime === "universal";
  if (comuns > 0 && !comunhao)
    throw new RangeError("comuns: o regime não tem bens comuns");
  if (filhosComuns > 0 && regime === "sem-conjuge")
    throw new RangeError("filhosComuns: não há cônjuge");

  const conjuge = regime !== "sem-conjuge";
  const descendentes = filhosComuns + filhosProprios;
  if (comuns + particulares === 0) return nada("sem-bens");

  const meacao = comunhao ? Math.floor(comuns / 2) : 0;
  const comunsDoFalecido = comuns - meacao;
  const total = comunsDoFalecido + particulares;
  const avisos = new Set();
  if (comunhao && comuns % 2) avisos.add("sobra-centavos");

  const linhas = [];
  const regras = new Set();
  const linha = (id, valor, aplicadas, indice) => {
    linhas.push({
      id,
      ...(indice ? { indice } : {}),
      valor,
      regras: aplicadas,
    });
    for (const r of aplicadas) regras.add(r);
  };
  const dividir = (valor, pesos) => {
    const { valores, sobra } = repartir(valor, pesos);
    if (sobra) avisos.add("sobra-centavos");
    return valores;
  };
  if (comunhao) linha("meacao", meacao, ["meacao-regime"]);

  if (descendentes > 0) {
    const doRegime = [];
    let concorre = false;
    if (regime === "parcial") {
      doRegime.push("parcial-particulares");
      concorre = particulares > 0;
    } else if (regime === "universal")
      doRegime.push("universal-sem-concorrencia");
    else if (regime === "separacao") {
      doRegime.push("separacao-convencional-concorre");
      concorre = true;
    }
    const base = ["ordem-da-vocacao", ...doRegime];
    const umPorFilho = Array(descendentes).fill(1);
    let doConjuge = 0;
    let porFilho;
    let aplicadasAoConjuge = [];
    if (concorre) {
      // O cônjuge concorre só sobre os bens em que concorre (os particulares);
      // a metade do falecido nos bens comuns vai só aos descendentes.
      aplicadasAoConjuge = [...base, "quinhao-igual"];
      [doConjuge, ...porFilho] = dividir(particulares, [1, ...umPorFilho]);
      if (filhosComuns > 0 && filhosProprios > 0)
        aplicadasAoConjuge.push("filiacao-hibrida");
      else if (filhosProprios === 0) {
        const minimo = Math.ceil(particulares / 4);
        if (doConjuge < minimo) {
          doConjuge = minimo;
          porFilho = dividir(particulares - minimo, umPorFilho);
          aplicadasAoConjuge.push("reserva-quarta-parte");
        }
      }
      const dosComuns = dividir(comunsDoFalecido, umPorFilho);
      porFilho = porFilho.map((v, i) => v + dosComuns[i]);
    } else porFilho = dividir(total, umPorFilho);
    if (concorre) linha("conjuge", doConjuge, aplicadasAoConjuge);
    const aplicadasAosFilhos = concorre
      ? aplicadasAoConjuge.filter((r) => r !== "reserva-quarta-parte")
      : base;
    porFilho.forEach((valor, i) => {
      const comum = i < filhosComuns;
      linha(
        comum ? "filho-comum" : "filho-proprio",
        valor,
        aplicadasAosFilhos,
        comum ? i + 1 : i - filhosComuns + 1,
      );
    });
  } else if (pais > 0) {
    const aplicadas = conjuge
      ? ["ordem-da-vocacao", "ascendentes-um-terco-meio"]
      : ["ordem-da-vocacao"];
    // Com os dois pais o cônjuge fica com um terço; com um só, com a metade.
    const pesos = conjuge ? [1, ...Array(pais).fill(1)] : Array(pais).fill(1);
    const partes = dividir(total, pesos);
    if (conjuge) linha("conjuge", partes.shift(), aplicadas);
    partes.forEach((valor, i) => linha("ascendente", valor, aplicadas, i + 1));
  } else if (conjuge) {
    linha("conjuge", total, ["ordem-da-vocacao", "conjuge-herdeiro-unico"]);
  } else return nada("colaterais-nao-cobertos");

  return { calculavel: true, linhas, regras: [...regras], avisos: [...avisos] };
}
