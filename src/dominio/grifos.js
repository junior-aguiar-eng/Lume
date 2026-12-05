// Range e textarea medem offsets UTF-16 no texto apresentado pelo HTML.
// A impressão da versão, em contraste, usa a redação original do acervo.
export function textoDoLeitor(texto) {
  return texto.replace(/\r\n?/g, "\n");
}

// Funções do marca-texto (seção 6.3). Grifos gravados antes da F13 não têm
// função e valem como regra.
export const funcoes = ["regra", "excecao", "prazo", "quem"];
export const funcaoDoGrifo = (g) => g.funcao ?? "regra";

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
    g.fim - g.inicio === g.trecho.length &&
    (g.funcao === undefined || funcoes.includes(g.funcao))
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
  const sobrepoe = (g, inicio, fim) => g.inicio < fim && g.fim > inicio;
  // Remover apaga as marcas que tocam a seleção.
  if (acao.nome === "remover-grifo") {
    const remover = new Set(
      atuais.filter((g) => sobrepoe(g, acao.inicio, acao.fim)),
    );
    if (!remover.size) return false;
    db.grifos = grifos.filter((g) => !remover.has(g));
    return true;
  }
  const funcao = acao.funcao ?? "regra";
  if (
    acao.nome !== "grifar" ||
    !funcoes.includes(funcao) ||
    atuais.some(
      (g) =>
        funcaoDoGrifo(g) === funcao &&
        g.inicio <= acao.inicio &&
        g.fim >= acao.fim,
    )
  )
    return false;
  // Marcas da mesma função que se tocam ou sobrepõem se unem; as de outra função cedem o trecho.
  const toca = (g, inicio, fim) => g.inicio <= fim && g.fim >= inicio;
  let { inicio, fim } = acao;
  let mudou = true;
  while (mudou) {
    mudou = false;
    for (const g of atuais) {
      if (funcaoDoGrifo(g) !== funcao || !toca(g, inicio, fim)) continue;
      const novoInicio = Math.min(inicio, g.inicio);
      const novoFim = Math.max(fim, g.fim);
      if (novoInicio !== inicio || novoFim !== fim) {
        inicio = novoInicio;
        fim = novoFim;
        mudou = true;
      }
    }
  }
  const restantes = [];
  for (const g of atuais) {
    if (!sobrepoe(g, inicio, fim)) continue;
    if (funcaoDoGrifo(g) === funcao) continue;
    for (const [de, ate] of [
      [g.inicio, inicio],
      [fim, g.fim],
    ])
      if (de < ate && texto.slice(de, ate).trim())
        restantes.push({
          ...g,
          inicio: de,
          fim: ate,
          trecho: texto.slice(de, ate),
        });
  }
  const alterados = new Set(atuais.filter((g) => sobrepoe(g, inicio, fim)));
  db.grifos = [...grifos.filter((g) => !alterados.has(g)), ...restantes];
  db.grifos.push({
    referenciaId: dispositivo.id,
    versaoNormativa: dispositivo.versaoNormativa,
    versaoTexto: dispositivo.versaoTexto,
    inicio,
    fim,
    trecho: texto.slice(inicio, fim),
    funcao,
  });
  return true;
}

// Visão do estudante sobre todos os seus grifos (F14a): só entram as marcas
// que ainda correspondem à redação publicada de um dispositivo. Cada item
// leva a chave do artigo (diploma e número) para agrupar e ordenar.
export function meusGrifos(grifos = [], dispositivos) {
  return [...dispositivos].flatMap((d) =>
    grifosDoTexto(grifos, d).map((grifo) => ({
      grifo,
      d,
      chave: d.sigla + "|" + d.artigo,
      ponto: grifo.referenciaId + ":" + grifo.inicio,
    })),
  );
}

// Filtra por função e diploma e agrupa por função ou por artigo. `ordem` dá
// a posição de cada chave de artigo no código. A contagem por função ignora
// o filtro de função, para os botões mostrarem o que cada um traria.
export function organizarGrifos(
  itens,
  { agrupar = "funcao", funcao = "todas", sigla = "todos" } = {},
  ordem = new Map(),
) {
  const doDiploma = itens.filter(
    (item) => sigla === "todos" || item.d.sigla === sigla,
  );
  const porFuncao = new Map(funcoes.map((f) => [f, 0]));
  for (const item of doDiploma)
    porFuncao.set(
      funcaoDoGrifo(item.grifo),
      porFuncao.get(funcaoDoGrifo(item.grifo)) + 1,
    );
  const visiveis = doDiploma
    .filter(
      (item) => funcao === "todas" || funcaoDoGrifo(item.grifo) === funcao,
    )
    .sort(
      (a, b) =>
        (ordem.get(a.chave) ?? Infinity) - (ordem.get(b.chave) ?? Infinity) ||
        a.grifo.inicio - b.grifo.inicio,
    );
  const chaves =
    agrupar === "artigo"
      ? [...new Set(visiveis.map((item) => item.chave))]
      : funcoes.filter((f) =>
          visiveis.some((i) => funcaoDoGrifo(i.grifo) === f),
        );
  const grupos = chaves.map((chave) => ({
    chave,
    itens: visiveis.filter(
      (item) =>
        (agrupar === "artigo" ? item.chave : funcaoDoGrifo(item.grifo)) ===
        chave,
    ),
  }));
  return {
    total: visiveis.length,
    totalDoDiploma: doDiploma.length,
    porFuncao,
    siglas: [...new Set(itens.map((item) => item.d.sigla))].sort(),
    grupos,
  };
}
