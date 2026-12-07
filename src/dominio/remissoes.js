// Remissões do texto legal a outros artigos do mesmo diploma ou de outros
// diplomas presentes no acervo (E04). O analisador serve à apresentação da lei
// (links no texto) e ao grafo de conexões.

const numeroRemissao =
  "(?:\\d{1,3}(?:\\.\\d{3})+|\\d{1,4})(?!\\d)(?:[º°])?(?:-[A-Z]{1,2})?(?![A-Za-z])";
const remissao = new RegExp(`\\barts?\\. ?(${numeroRemissao})`, "gi");
const outroDiploma =
  /^\s*(?:,\s*(?:caput|par[aá]grafo\s+[uú]nico|§+\s*\d+[º°]?|incisos?\s+[IVXLCDM]+|[IVXLCDM]+|al[íi]neas?\s*["“]?[a-z]["”]?))*\s*,?\s*(?:d[oa]|nos termos d[oa])\s+(?:(CPC|CC|CF|ADCT|CP|CPP|CDC|CLT|ECA|CTN|LINDB)\b|(C[oó]digo\s+(?:Civil|Penal|de\s+Processo\s+\w+|de\s+Defesa\s+do\s+Consumidor|Tribut[aá]rio\s+Nacional)|Constitui[cç][aã]o(?:\s+Federal)?|Ato\s+das\s+Disposi[cç][õo]es\s+Constitucionais\s+Transit[óo]rias|Lei\b|Decreto\b|Estatuto\b))/i;

const semAcento = (t) =>
  t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const siglasPorNome = [
  ["codigo de processo civil", "CPC"],
  ["codigo de processo penal", "CPP"],
  ["codigo civil", "CC"],
  ["codigo penal", "CP"],
  ["codigo de defesa do consumidor", "CDC"],
  ["codigo tributario nacional", "CTN"],
  ["constituicao", "CF"],
  ["ato das disposicoes constitucionais transitorias", "ADCT"],
];

// Devolve `{ sigla }` quando cita outro diploma conhecido, `{ desconhecido: true }`
// quando cita lei/decreto não identificado e `null` quando se refere ao próprio diploma.
function diplomaCitado(trechoApos, d) {
  const m = outroDiploma.exec(trechoApos);
  if (!m) return null;
  let sigla;
  if (m[1]) {
    sigla = m[1].toUpperCase();
  } else {
    const nome = semAcento(m[2]);
    sigla = siglasPorNome.find(([prefixo]) => nome.startsWith(prefixo))?.[1];
    if (!sigla) {
      if (semAcento(d.diploma ?? "").startsWith(nome)) return null;
      return { desconhecido: true };
    }
  }
  if (sigla === d.sigla?.toUpperCase()) return null;
  return { sigla };
}

// Números de artigo citados no texto, na ordem. Citações ao mesmo diploma trazem
// `sigla: d.sigla`; citações explícitas a outro diploma conhecido trazem a
// `sigla` do diploma citado; leis/decretos externos não mapeados são ignorados.
export function citacoesDoTexto(texto, d, apos = 0) {
  const citacoes = [];
  for (const m of texto.matchAll(remissao)) {
    if (m.index < apos) continue;
    const candidatos = [
      { inicio: m.index, fim: m.index + m[0].length, bruto: m[1] },
    ];
    let fimDaCadeia = m.index + m[0].length;
    if (/^arts/i.test(m[0])) {
      const sequencia = new RegExp(
        `^(?:,\\s*|\\s+e\\s+)(${numeroRemissao})`,
        "i",
      );
      let resto = texto.slice(fimDaCadeia);
      let prox;
      while ((prox = sequencia.exec(resto))) {
        const inicio = fimDaCadeia + prox[0].indexOf(prox[1]);
        const fim = inicio + prox[1].length;
        candidatos.push({ inicio, fim, bruto: prox[1] });
        fimDaCadeia = fim;
        resto = texto.slice(fimDaCadeia);
      }
    }
    const externo = diplomaCitado(
      texto.slice(fimDaCadeia, fimDaCadeia + 90),
      d,
    );
    if (externo?.desconhecido) continue;
    const sigla = externo?.sigla ?? d.sigla;
    for (const c of candidatos) citacoes.push({ ...c, sigla });
  }
  return citacoes;
}

function comPontoMilhar(num) {
  return num.replace(/^(\d+)(\d{3})((?:-[A-Z]{1,2})?)$/i, "$1.$2$3");
}

// "1.815-A", "1597", "1º" e "1°" chegam como no acervo: com ponto de milhar
// quando há 4 dígitos, com o sinal ordinal e sem espaços.
export function resolverArtigoNoDiploma(catalogo, sigla, bruto) {
  if (!catalogo || !sigla) return undefined;
  const num = bruto.replace("°", "º");
  const candidatos = [num, comPontoMilhar(num)];
  for (const c of candidatos) {
    const achado =
      catalogo.artigo(sigla, c) ??
      catalogo.artigo(sigla, c.replace(/º$/, "")) ??
      (c.endsWith("º") ? undefined : catalogo.artigo(sigla, c + "º"));
    if (achado) return achado;
  }
  return undefined;
}
