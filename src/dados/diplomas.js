// Cadastro central de diplomas (E03/E04): identificadores imutáveis, siglas
// curtas de exibição, nível de ingestão e URN LexML de referência.
// Mantém 100% de retrocompatibilidade com os IDs já publicados (`cc.*`, `cpc.*`).

export const diplomasCanonicos = Object.freeze([
  {
    id: "cf",
    sigla: "CF",
    diploma: "Constituição Federal de 1988",
    nivel: "lei-integral",
    urnLex: "urn:lex:br:federal:constituicao:1988-10-05;1988",
    semCapitulos: false,
  },
  {
    id: "adct",
    sigla: "ADCT",
    diploma: "Ato das Disposições Constitucionais Transitórias",
    nivel: "artigos-pontuais",
    urnLex:
      "urn:lex:br:federal:ato.disposicoes.constitucionais.transitorias:1988-10-05;1988",
    semCapitulos: true,
  },
  {
    id: "cc",
    sigla: "CC",
    diploma: "Código Civil",
    nivel: "lei-integral",
    urnLex: "urn:lex:br:federal:lei:2002-01-10;10406",
    semCapitulos: false,
  },
  {
    id: "cpc",
    sigla: "CPC",
    diploma: "Código de Processo Civil",
    nivel: "lei-integral",
    urnLex: "urn:lex:br:federal:lei:2015-03-16;13105",
    semCapitulos: false,
  },
  {
    id: "cp",
    sigla: "CP",
    diploma: "Código Penal",
    nivel: "lei-integral",
    urnLex: "urn:lex:br:federal:decreto.lei:1940-12-07;2848",
    semCapitulos: false,
  },
  {
    id: "cpp",
    sigla: "CPP",
    diploma: "Código de Processo Penal",
    nivel: "lei-integral",
    urnLex: "urn:lex:br:federal:decreto.lei:1941-10-03;3689",
    semCapitulos: false,
  },
  {
    id: "cdc",
    sigla: "CDC",
    diploma: "Código de Defesa do Consumidor",
    nivel: "lei-integral",
    urnLex: "urn:lex:br:federal:lei:1990-09-11;8078",
    semCapitulos: false,
  },
  {
    id: "ctn",
    sigla: "CTN",
    diploma: "Código Tributário Nacional",
    nivel: "lei-integral",
    urnLex: "urn:lex:br:federal:lei:1966-10-25;5172",
    semCapitulos: false,
  },
  {
    id: "clt",
    sigla: "CLT",
    diploma: "Consolidação das Leis do Trabalho",
    nivel: "lei-integral",
    urnLex: "urn:lex:br:federal:decreto.lei:1943-05-01;5452",
    semCapitulos: false,
  },
  {
    id: "eca",
    sigla: "ECA",
    diploma: "Estatuto da Criança e do Adolescente",
    nivel: "lei-integral",
    urnLex: "urn:lex:br:federal:lei:1990-07-13;8069",
    semCapitulos: false,
  },
  {
    id: "lindb",
    sigla: "LINDB",
    diploma: "Lei de Introdução às Normas do Direito Brasileiro",
    nivel: "artigos-pontuais",
    urnLex: "urn:lex:br:federal:decreto.lei:1942-09-04;4657",
    semCapitulos: true,
  },
  {
    id: "lei-5478-1968",
    sigla: "Lei 5.478/68",
    diploma: "Lei de Alimentos",
    nivel: "artigos-pontuais",
    urnLex: "urn:lex:br:federal:lei:1968-07-25;5478",
    semCapitulos: true,
  },
  {
    id: "lei-6015-1973",
    sigla: "LRP",
    diploma: "Lei de Registros Públicos",
    nivel: "artigos-pontuais",
    urnLex: "urn:lex:br:federal:lei:1973-12-31;6015",
    semCapitulos: false,
  },
  {
    id: "lei-6858-1980",
    sigla: "Lei 6.858/80",
    diploma: "Lei nº 6.858/1980",
    assunto: "Valores não recebidos em vida pelo titular",
    nivel: "artigos-pontuais",
    urnLex: "urn:lex:br:federal:lei:1980-11-24;6858",
    semCapitulos: true,
  },
  {
    id: "lei-7960-1989",
    sigla: "Lei 7.960/89",
    diploma: "Lei da Prisão Temporária",
    nivel: "artigos-pontuais",
    urnLex: "urn:lex:br:federal:lei:1989-12-21;7960",
    semCapitulos: true,
  },
  {
    id: "lei-8009-1990",
    sigla: "Lei 8.009/90",
    diploma: "Lei do Bem de Família",
    nivel: "artigos-pontuais",
    urnLex: "urn:lex:br:federal:lei:1990-03-29;8009",
    semCapitulos: true,
  },
  {
    id: "lei-8072-1990",
    sigla: "Lei 8.072/90",
    diploma: "Lei dos Crimes Hediondos",
    nivel: "artigos-pontuais",
    urnLex: "urn:lex:br:federal:lei:1990-07-25;8072",
    semCapitulos: true,
  },
  {
    id: "lei-8429-1992",
    sigla: "LIA",
    diploma: "Lei de Improbidade Administrativa",
    nivel: "artigos-pontuais",
    urnLex: "urn:lex:br:federal:lei:1992-06-02;8429",
    semCapitulos: false,
  },
  {
    id: "lei-9099-1995",
    sigla: "Lei 9.099/95",
    diploma: "Lei dos Juizados Especiais",
    nivel: "artigos-pontuais",
    urnLex: "urn:lex:br:federal:lei:1995-09-26;9099",
    semCapitulos: false,
  },
  {
    id: "lei-13869-2019",
    sigla: "Lei 13.869/19",
    diploma: "Lei de Abuso de Autoridade",
    nivel: "artigos-pontuais",
    urnLex: "urn:lex:br:federal:lei:2019-09-05;13869",
    semCapitulos: false,
  },
  {
    id: "lei-14133-2021",
    sigla: "Lei 14.133/21",
    diploma: "Lei de Licitações e Contratos Administrativos",
    nivel: "lei-integral",
    urnLex: "urn:lex:br:federal:lei:2021-04-01;14133",
    semCapitulos: false,
  },
]);

const porId = new Map(diplomasCanonicos.map((d) => [d.id, d]));
const porSigla = new Map(
  diplomasCanonicos.map((d) => [d.sigla.toUpperCase(), d]),
);

export const diplomaPorId = (id) =>
  typeof id === "string" ? porId.get(id.toLowerCase()) : undefined;

export const diplomaPorSigla = (sigla) =>
  typeof sigla === "string" ? porSigla.get(sigla.toUpperCase()) : undefined;

// Nome da lei para quem lê uma conexão (D33): o diploma por extenso e, quando
// o nome sozinho não diz do que a lei trata, o `assunto` do cadastro.
export function nomeDaLei(dispositivo) {
  const cadastro = diplomaPorSigla(dispositivo.sigla);
  return {
    nome: cadastro?.diploma ?? dispositivo.diploma,
    assunto: cadastro?.assunto,
  };
}
