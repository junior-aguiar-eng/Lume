// Modelo `enquadramento`: a hipótese é classificada por tabelas de decisão do
// acervo (`decisoes`). Cada decisão vira uma linha de texto: vence o primeiro
// caso cujas condições batem com as entradas. Nada aqui conhece o instituto.

const bate = (quando, entradas) =>
  Object.entries(quando ?? {}).every(
    ([campo, valores]) =>
      Object.hasOwn(entradas, campo) && valores.includes(entradas[campo]),
  );

export function enquadramento(entradas, lab) {
  const linhas = [];
  const regras = [];
  const avisos = [];
  const juntar = (destino, ids) => {
    for (const id of ids ?? []) if (!destino.includes(id)) destino.push(id);
  };
  for (const decisao of lab.decisoes) {
    const caso = decisao.casos.find((c) => bate(c.quando, entradas));
    if (!caso) continue;
    linhas.push({
      id: decisao.linha,
      texto: caso.resultado,
      regras: [...(caso.regras ?? [])],
    });
    juntar(regras, caso.regras);
    juntar(avisos, caso.avisos);
  }
  return { calculavel: linhas.length > 0, linhas, regras, avisos };
}
