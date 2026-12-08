// Posição de um artigo no código. Vale no navegador e no Node (sem dependências):
// "1.815-A" fica entre "1.815" e "1.816", e "-AA" depois de "-Z".
export function ordemDoArtigo(artigo) {
  const [, numero = "0", letra = ""] =
    /^([\d.]+)(?:-([A-Z]{1,2}))?/.exec(artigo) ?? [];
  let sufixo = 0;
  for (const c of letra) sufixo = sufixo * 26 + (c.charCodeAt(0) - 64);
  return Number(numero.replaceAll(".", "")) * 1000 + sufixo;
}
