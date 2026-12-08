// Valores em centavos inteiros: nenhum cálculo dos laboratórios usa ponto
// flutuante com dinheiro. O limite mantém toda multiplicação em inteiro seguro.
export const LIMITE_EM_CENTAVOS = 1e13;

export function centavos(valor, campo) {
  if (!Number.isSafeInteger(valor) || valor < 0 || valor > LIMITE_EM_CENTAVOS)
    throw new RangeError(
      campo + ": esperado inteiro de centavos até R$ 100 bilhões",
    );
  return valor;
}

export function contagem(valor, campo, maximo) {
  if (!Number.isSafeInteger(valor) || valor < 0 || valor > maximo)
    throw new RangeError(campo + ": esperado inteiro de 0 a " + maximo);
  return valor;
}

// Divide `total` na proporção dos pesos. O que sobra da divisão inteira vai,
// um centavo por vez, aos primeiros da lista: regra fixa, sem sorteio.
export function repartir(total, pesos) {
  const soma = pesos.reduce((a, b) => a + b, 0);
  const valores = pesos.map((p) => Math.floor((total * p) / soma));
  let resto = total - valores.reduce((a, b) => a + b, 0);
  const sobra = resto > 0;
  for (let i = 0; resto > 0; i = (i + 1) % valores.length, resto--)
    valores[i] += 1;
  return { valores, sobra };
}

const reReais = /^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;

// "1.234,56" → 123456. Texto fora do formato brasileiro devolve undefined.
export function reaisParaCentavos(texto) {
  const limpo = String(texto).trim();
  const achado = reReais.exec(limpo);
  if (!achado) return undefined;
  const [inteiro] = limpo.split(",");
  const centavosDaParte = Number((achado[1] ?? "").padEnd(2, "0") || 0);
  const total = Number(inteiro.replaceAll(".", "")) * 100 + centavosDaParte;
  return Number.isSafeInteger(total) && total <= LIMITE_EM_CENTAVOS
    ? total
    : undefined;
}

export function formatarReais(valor) {
  const inteiro = Math.floor(valor / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return "R$ " + inteiro + "," + String(valor % 100).padStart(2, "0");
}
