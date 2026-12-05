// Conteúdo sintético usado apenas em testes, inclusive no build em pasta temporária.
export function dispositivo(sigla = "CC") {
  return {
    id: sigla.toLowerCase() + ".1813.v1",
    diploma: sigla === "CC" ? "Código Civil" : "Código de Processo Civil",
    sigla,
    artigo: "1.813",
    ref: sigla + ", art. 1.813, § 1º",
    url: "https://www.planalto.gov.br/",
    tipo: "literal",
    texto: "Texto sintético para testar o catálogo de " + sigla,
    versaoNormativa: "v1",
    consultadoEm: "2026-12-05",
    localizacao: [
      { nivel: "Parte", titulo: "Parte Especial" },
      { nivel: "Livro", numero: "V", titulo: "Livro sintético" },
    ],
    notasRedacao: [],
  };
}

export function unidade(id, titulo, fonte) {
  const secaoId = id + ".leitura";
  return {
    id,
    titulo,
    ramo: "Direito Civil",
    instituto: "Instituto sintético",
    objetivo: "Testar a seleção da unidade.",
    versaoFormato: 2,
    revisaoEditorial: 1,
    situacao: "conferido",
    conferencia: { data: "2024-01-01", responsavel: "Fixture de teste" },
    secoes: [
      {
        id: secaoId,
        titulo: "Leitura de teste",
        orientacao: "Leia o texto sintético.",
        conexao: "Explicação editorial de teste.",
        referencias: [{ id: fonte.id, papel: "Base do teste." }],
      },
    ],
    perguntas: [
      {
        id: id + ".pergunta",
        secaoId,
        texto: "Pergunta de teste?",
        resposta: "Resposta sintética.",
        essenciais: ["Elemento sintético."],
        fontes: [fonte.id],
      },
    ],
    casos: [
      {
        id: id + ".caso",
        fatos: "Fatos sintéticos.",
        quesitos: [
          {
            texto: "Quesito de teste?",
            resposta: "Solução sintética.",
            essenciais: ["Elemento sintético."],
            fontes: [fonte.id],
          },
        ],
      },
    ],
  };
}

export const arquivoUnidade = (dado) => ({
  caminho: "acervo/civil/testes/" + dado.id + ".json",
  dado,
});

export const arquivoDispositivo = (dado) => ({
  caminho: "acervo/dispositivos/" + dado.id + ".json",
  dado,
});
