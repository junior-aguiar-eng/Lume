import { reaisParaCentavos } from "./centavos.js";
import { calcularLaboratorio } from "./index.js";
import { dataValida } from "./linha-do-tempo.js";

// Do que o estudante digita ao que o motor recebe. Os campos vêm do acervo
// (`entradas`); aqui não há nome de instituto, só tipos de campo.

export const valoresIniciais = (lab) =>
  Object.fromEntries(lab.entradas.map((e) => [e.id, e.padrao]));

export function campoVisivel(entrada, valores) {
  const condicao = entrada.visivelQuando;
  return !condicao || condicao.valores.includes(valores[condicao.campo]);
}

// Campo oculto não vai ao motor: ele não existe para aquela hipótese.
export function lerEntradas(lab, valores) {
  const entradas = {};
  const erros = {};
  for (const e of lab.entradas) {
    if (!campoVisivel(e, valores)) continue;
    const bruto = String(valores[e.id] ?? "").trim();
    if (e.tipo === "opcao") {
      if (e.opcoes.some((o) => o.valor === bruto)) entradas[e.id] = bruto;
      else erros[e.id] = "Escolha uma das opções.";
    } else if (e.tipo === "moeda") {
      const centavos = reaisParaCentavos(bruto);
      if (centavos === undefined)
        erros[e.id] = "Digite um valor em reais, como 1.250,00.";
      else entradas[e.id] = centavos;
    } else if (e.tipo === "data") {
      // Data opcional em branco simplesmente não existe para a hipótese.
      if (!bruto && e.opcional) continue;
      if (dataValida(bruto)) entradas[e.id] = bruto;
      else erros[e.id] = "Escolha uma data válida.";
    } else {
      const n = /^\d+$/.test(bruto) ? Number(bruto) : Number.NaN;
      if (n >= e.min && n <= e.max) entradas[e.id] = n;
      else erros[e.id] = `Digite um número inteiro de ${e.min} a ${e.max}.`;
    }
  }
  return { entradas, erros };
}

export function calcularDoFormulario(lab, valores) {
  const { entradas, erros } = lerEntradas(lab, valores);
  if (Object.keys(erros).length) return { erros };
  return { erros, resultado: calcularLaboratorio(lab.modelo, entradas, lab) };
}

// O palpite é opcional e não é gravado: só compara com a linha declarada.
// Linha ausente do resultado vale zero (por exemplo, o cônjuge que não herda).
export function compararPalpite(lab, resultado, texto) {
  if (!lab.palpite || !String(texto ?? "").trim() || !resultado.calculavel)
    return undefined;
  const arriscado = reaisParaCentavos(texto);
  if (arriscado === undefined) return { erro: true };
  const real =
    resultado.linhas.find((l) => l.id === lab.palpite.linha)?.valor ?? 0;
  return { arriscado, real, igual: arriscado === real };
}
