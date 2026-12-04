const comparar = new Intl.Collator("pt-BR", {
  sensitivity: "base",
  numeric: true,
}).compare;

function dataBrasilia() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function vigente(item, data) {
  return (
    (!item.vigenteDesde || item.vigenteDesde <= data) &&
    (!item.vigenteAte || item.vigenteAte >= data)
  );
}

function fontesDaUnidade(unidade) {
  return new Set([
    ...unidade.secoes.flatMap((secao) =>
      secao.referencias.map((ref) => ref.id),
    ),
    ...unidade.perguntas.flatMap((pergunta) => pergunta.fontes),
    ...unidade.casos.flatMap((caso) => caso.quesitos.flatMap((q) => q.fontes)),
  ]);
}

// O mesmo recorte protege a distribuição no build e a abertura de uma cópia antiga.
export function recortarAcervo(
  unidades,
  dispositivos,
  { demonstracao = false, data = dataBrasilia() } = {},
) {
  const vigentes = new Map(
    dispositivos.filter((d) => vigente(d, data)).map((d) => [d.id, d]),
  );
  const disponiveis = [];
  const fontes = new Set();
  for (const unidade of unidades) {
    const liberada =
      (unidade.situacao === "conferido" && unidade.conferencia.data <= data) ||
      (demonstracao && unidade.situacao === "amostra");
    if (!liberada || !vigente(unidade, data)) continue;
    const referencias = fontesDaUnidade(unidade);
    if (![...referencias].every((id) => vigentes.has(id))) continue;
    disponiveis.push(unidade);
    for (const id of referencias) fontes.add(id);
  }
  disponiveis.sort(
    (a, b) =>
      (a.ordem ?? Infinity) - (b.ordem ?? Infinity) ||
      comparar(a.titulo, b.titulo) ||
      comparar(a.id, b.id),
  );
  return {
    unidades: disponiveis,
    dispositivos: [...fontes].map((id) => vigentes.get(id)),
  };
}

function termos(texto) {
  return (
    texto
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/(?<=\d)\.(?=\d)/g, "")
      .replace(/§+/g, " paragrafo ")
      .replace(/[ºª]/g, "")
      .replace(/\b(?:arts?|artigos?|incs?|incisos?|alineas?|d[aeo]s?)\b/g, " ")
      .replace(/\b(?:pars?|paragrafos?)\b/g, "paragrafo")
      .match(/[a-z0-9]+/g) ?? []
  );
}

export function criarCatalogo({ unidades, dispositivos }) {
  const normas = new Map(dispositivos.map((d) => [d.id, d]));
  const siglas = new Set(dispositivos.flatMap((d) => termos(d.sigla)));
  // Sigla, número e subdivisão devem pertencer ao mesmo dispositivo.
  const termoDeReferencia = (t) =>
    siglas.has(t) ||
    /^(?:[0-9]+|paragrafo|caput)$/.test(t) ||
    /^(?=[ivxlcdm]+$)m{0,3}(?:cm|cd|d?c{0,3})(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})$/.test(
      t,
    );
  const diplomas = new Map(
    dispositivos.map((d) => [
      termos(d.diploma).join(" "),
      termos(d.sigla).join(" "),
    ]),
  );
  const nomes = [...diplomas.keys()].sort((a, b) => b.length - a.length);
  const indice = unidades.map((u) => {
    const tema = termos(
      [u.ramo, u.instituto, u.titulo, u.objetivo].join(" "),
    ).filter((t) => !termoDeReferencia(t));
    return [...fontesDaUnidade(u)].map((id) => {
      const d = normas.get(id);
      const referencia = termos(
        [d.diploma, d.sigla, d.artigo, d.ref].join(" "),
      );
      return [...new Set([...tema, ...referencia])];
    });
  });
  return {
    unidades,
    dispositivos: normas,
    buscar(consulta) {
      if (!consulta.trim()) return unidades;
      let busca = " " + termos(consulta).join(" ") + " ";
      for (const nome of nomes) {
        busca = busca.replaceAll(
          " " + nome + " ",
          " " + diplomas.get(nome) + " ",
        );
      }
      const palavras = busca.trim().split(" ").filter(Boolean);
      if (!palavras.length) return [];
      return unidades.filter((_, i) =>
        indice[i].some((campos) =>
          palavras.every((t) =>
            termoDeReferencia(t) || t.length < 3
              ? campos.includes(t)
              : campos.some((campo) => campo.startsWith(t)),
          ),
        ),
      );
    },
  };
}
