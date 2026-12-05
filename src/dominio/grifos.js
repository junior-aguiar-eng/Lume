// Range e textarea medem offsets UTF-16 no texto apresentado pelo HTML.
// A impressão da versão, em contraste, usa a redação original do acervo.
export function textoDoLeitor(texto) {
  return texto.replace(/\r\n?/g, "\n");
}

function registroValido(g) {
  return (
    g !== null &&
    g !== undefined &&
    typeof g.referenciaId === "string" &&
    g.referenciaId.trim() !== "" &&
    typeof g.versaoNormativa === "string" &&
    g.versaoNormativa.trim() !== "" &&
    typeof g.versaoTexto === "string" &&
    /^[a-f0-9]{64}$/.test(g.versaoTexto) &&
    Number.isSafeInteger(g.inicio) &&
    g.inicio >= 0 &&
    Number.isSafeInteger(g.fim) &&
    g.fim > g.inicio &&
    typeof g.trecho === "string" &&
    g.trecho.trim() !== "" &&
    g.fim - g.inicio === g.trecho.length
  );
}

export function validarGrifos(grifos) {
  if (!Array.isArray(grifos)) throw new Error("Progresso inválido em grifos.");
  for (const [i, g] of grifos.entries()) {
    if (!registroValido(g))
      throw new Error("Progresso inválido em grifos[" + i + "].");
  }
}

function corresponde(g, dispositivo, texto) {
  return (
    registroValido(g) &&
    g.referenciaId === dispositivo.id &&
    g.versaoNormativa === dispositivo.versaoNormativa &&
    g.versaoTexto === dispositivo.versaoTexto &&
    g.fim <= texto.length &&
    texto.slice(g.inicio, g.fim) === g.trecho
  );
}

export function grifosDoTexto(grifos = [], dispositivo) {
  const texto = textoDoLeitor(dispositivo.texto);
  return grifos
    .filter((g) => corresponde(g, dispositivo, texto))
    .sort((a, b) => a.inicio - b.inicio);
}

export function alterarGrifos(db, acao, catalogo) {
  const s = db.sessao;
  if (
    !acao ||
    s?.etapa !== "leitura" ||
    s.id !== acao.sessaoId ||
    s.secaoId !== acao.secaoId
  )
    return false;
  const unidade = catalogo.unidades.find((u) => u.id === s.unidadeId);
  const secao = unidade?.secoes.find((item) => item.id === s.secaoId);
  if (!secao?.referencias.some((ref) => ref.id === acao.referenciaId))
    return false;
  const dispositivo = catalogo.dispositivos.get(acao.referenciaId);
  if (!dispositivo) return false;
  const texto = textoDoLeitor(dispositivo.texto);
  if (!corresponde(acao, dispositivo, texto)) return false;
  const grifos = db.grifos ?? [];
  const atuais = grifosDoTexto(grifos, dispositivo);
  if (acao.nome === "remover-grifo") {
    const remover = atuais.find(
      (g) => g.inicio === acao.inicio && g.fim === acao.fim,
    );
    if (!remover) return false;
    db.grifos = grifos.filter((g) => g !== remover);
    return true;
  }
  if (
    acao.nome !== "grifar" ||
    atuais.some((g) => g.inicio <= acao.inicio && g.fim >= acao.fim)
  )
    return false;
  let { inicio, fim } = acao;
  const sobrepostos = new Set();
  for (const g of atuais) {
    if (g.fim <= inicio || g.inicio >= fim) continue;
    sobrepostos.add(g);
    inicio = Math.min(inicio, g.inicio);
    fim = Math.max(fim, g.fim);
  }
  db.grifos = grifos.filter((g) => !sobrepostos.has(g));
  db.grifos.push({
    referenciaId: dispositivo.id,
    versaoNormativa: dispositivo.versaoNormativa,
    versaoTexto: dispositivo.versaoTexto,
    inicio,
    fim,
    trecho: texto.slice(inicio, fim),
  });
  return true;
}
