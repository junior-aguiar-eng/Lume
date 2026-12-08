import { CopiaInvalida, lerCopia, resumirProgresso } from "../dados/copia.js";

globalThis.onmessage = async ({ data: arquivo }) => {
  try {
    const copia = lerCopia(await arquivo.text());
    globalThis.postMessage({
      ...copia,
      resumo: resumirProgresso(copia.estado),
    });
  } catch (erro) {
    globalThis.postMessage({
      erro:
        erro instanceof CopiaInvalida
          ? erro.message
          : "Não foi possível ler o arquivo.",
    });
  }
};

// O FSRS inicializa de forma assíncrona antes de instalarmos o receptor.
globalThis.postMessage({ pronto: true });
