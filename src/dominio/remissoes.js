// Remissões do texto legal a outros artigos do mesmo diploma. O analisador
// serve à apresentação da lei (links no texto) e ao grafo de conexões.

const remissao = /\barts?\. ?(\d{1,3}(?:\.\d{3})*(?:[º°])?(?:-[A-Z])?)/gi;
const outroDiploma =
  /^\s*(?:,\s*(?:caput|par[aá]grafo\s+[uú]nico|§+\s*\d+[º°]?|incisos?\s+[IVXLCDM]+|[IVXLCDM]+|al[íi]neas?\s*["“]?[a-z]["”]?))*\s*,?\s*(?:d[oa]|nos termos d[oa])\s+(?:(CPC|CC|CF|CP|CDC|CLT|ECA|CTN)\b|(C[oó]digo\s+(?:Civil|Penal|de\s+Processo\s+\w+|de\s+Defesa\s+do\s+Consumidor|Tribut[aá]rio\s+Nacional)|Constitui[cç][aã]o(?:\s+Federal)?|Lei\b|Decreto\b|Estatuto\b))/i;

const semAcento = (t) =>
  t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function citaOutroDiploma(trechoApos, d) {
  const m = outroDiploma.exec(trechoApos);
  if (!m) return false;
  if (m[1]) return m[1].toUpperCase() !== d.sigla?.toUpperCase();
  return !semAcento(d.diploma ?? "").startsWith(semAcento(m[2]));
}

// Números de artigo citados no texto, na ordem, sem os que apontam para
// outro diploma. `apos` é o fim do número do próprio artigo, que não conta.
export function citacoesDoTexto(texto, d, apos = 0) {
  const citacoes = [];
  for (const m of texto.matchAll(remissao)) {
    if (m.index < apos) continue;
    const candidatos = [
      { inicio: m.index, fim: m.index + m[0].length, bruto: m[1] },
    ];
    let fimDaCadeia = m.index + m[0].length;
    if (/^arts/i.test(m[0])) {
      const sequencia =
        /^(?:,\s*|\s+e\s+)(\d{1,3}(?:\.\d{3})*(?:[º°])?(?:-[A-Z])?)/i;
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
    if (citaOutroDiploma(texto.slice(fimDaCadeia, fimDaCadeia + 90), d))
      continue;
    citacoes.push(...candidatos);
  }
  return citacoes;
}

// "1.815-A", "1º" e "1°" chegam como no acervo: com o sinal ordinal e sem
// espaços. Tenta o número com e sem "º".
export function resolverArtigoNoDiploma(catalogo, sigla, bruto) {
  if (!catalogo || !sigla) return undefined;
  const num = bruto.replace("°", "º");
  return (
    catalogo.artigo(sigla, num) ??
    catalogo.artigo(sigla, num.replace(/º$/, "")) ??
    (num.endsWith("º") ? undefined : catalogo.artigo(sigla, num + "º"))
  );
}
