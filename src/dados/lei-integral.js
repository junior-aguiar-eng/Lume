// Camada de lei integral (D12, seção 5.4): converte o arquivo de um código em
// dispositivos que entram no catálogo com situação "importado". Um dispositivo
// curado com o mesmo ID prevalece, e nenhuma unidade cita um artigo importado.

export const idDoArtigo = (sigla, artigo) =>
  sigla.toLowerCase() + "." + artigo.toLowerCase().replaceAll(".", "") + ".v1";

// Até o artigo 9º a lei usa ordinal; o campo `artigo` guarda só o número.
export const refDoArtigo = (sigla, artigo) =>
  `${sigla}, art. ${artigo}${/^[1-9]$/.test(artigo) ? "º" : ""}`;

function fragmento(texto) {
  const inicio = texto.split(/\s+/).slice(0, 6).join(" ");
  return "#:~:text=" + encodeURIComponent(inicio).replaceAll("-", "%2D");
}

export function dispositivosDaLei(lei, existentes = new Map()) {
  const lista = [];
  for (const trecho of lei.capitulos)
    for (const a of trecho.artigos) {
      const id = idDoArtigo(lei.sigla, a.artigo);
      if (existentes.has(id)) continue;
      lista.push({
        id,
        diploma: lei.diploma,
        sigla: lei.sigla,
        artigo: a.artigo,
        ref: refDoArtigo(lei.sigla, a.artigo),
        tipo: "literal",
        situacao: "importado",
        texto: a.texto,
        versaoTexto: a.versaoTexto,
        url: lei.fonte.url + fragmento(a.texto),
        versaoNormativa: lei.versaoNormativa,
        consultadoEm: lei.fonte.importadoEm,
        localizacao: trecho.localizacao,
        notasRedacao: a.notasRedacao ?? [],
        fonteImportada: lei.fonte.orgao,
      });
    }
  return lista;
}

// Resumo leve da lei para a interface antes de carregar o texto.
export function resumoDaLei(lei) {
  return {
    sigla: lei.sigla,
    diploma: lei.diploma,
    artigos: lei.capitulos.reduce((n, c) => n + c.artigos.length, 0),
    importadoEm: lei.fonte.importadoEm,
    orgao: lei.fonte.orgao,
  };
}
