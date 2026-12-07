// Range e textarea medem offsets UTF-16 no texto apresentado pelo HTML.
// A impressão da versão, em contraste, usa a redação original do acervo.
export function textoDoLeitor(texto) {
  return texto.replace(/\r\n?/g, "\n");
}

// Funções do marca-texto (seção 6.3). Grifos gravados antes da F13 não têm
// função e valem como regra.
export const funcoes = ["regra", "excecao", "prazo", "quem"];
export const funcaoDoGrifo = (g) => g.funcao ?? "regra";
export const LIMITE_NOTA_MARGINAL = 280;

const chavesReservadas = new Set([
  "__proto__",
  ...Object.getOwnPropertyNames(Object.prototype),
]);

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
    (g.funcao === undefined || funcoes.includes(g.funcao)) &&
    (g.escopo === undefined || g.escopo === "contexto")
  );
}

export function validarGrifos(grifos) {
  if (!Array.isArray(grifos)) throw new Error("Progresso inválido em grifos.");
  for (const [i, g] of grifos.entries()) {
    if (!registroValido(g))
      throw new Error("Progresso inválido em grifos[" + i + "].");
  }
}

function textoBaseDoGrifo(dispositivo, escopo) {
  if (escopo === "contexto") {
    if (!dispositivo?.contexto) return null;
    return textoDoLeitor(dispositivo.contexto);
  }
  return textoDoLeitor(dispositivo.texto);
}

function corresponde(g, dispositivo, texto) {
  return (
    registroValido(g) &&
    g.referenciaId === dispositivo.id &&
    g.versaoNormativa === dispositivo.versaoNormativa &&
    g.versaoTexto === dispositivo.versaoTexto &&
    texto !== null &&
    g.fim <= texto.length &&
    texto.slice(g.inicio, g.fim) === g.trecho
  );
}

export function grifosDoTexto(grifos = [], dispositivo, { escopo } = {}) {
  if (escopo === "contexto") {
    const contexto = textoBaseDoGrifo(dispositivo, "contexto");
    if (contexto === null) return [];
    return grifos
      .filter(
        (g) => g.escopo === "contexto" && corresponde(g, dispositivo, contexto),
      )
      .sort((a, b) => a.inicio - b.inicio);
  }
  const texto = textoDoLeitor(dispositivo.texto);
  return grifos
    .filter((g) => !g.escopo && corresponde(g, dispositivo, texto))
    .sort((a, b) => a.inicio - b.inicio);
}

// Todos os grifos válidos de um dispositivo (tanto do texto quanto do contexto
// integral na Lei, quando houver recorte).
export function grifosDoDispositivo(grifos = [], dispositivo) {
  return [
    ...grifosDoTexto(grifos, dispositivo),
    ...grifosDoTexto(grifos, dispositivo, { escopo: "contexto" }),
  ];
}

export function alterarGrifos(db, acao, catalogo) {
  if (!acao) return false;
  const naLei = acao.origem === "lei";
  if (!naLei) {
    const s = db.sessao;
    if (
      s?.etapa !== "leitura" ||
      s.id !== acao.sessaoId ||
      s.secaoId !== acao.secaoId
    )
      return false;
    const unidade = catalogo.unidades.find((u) => u.id === s.unidadeId);
    const secao = unidade?.secoes.find((item) => item.id === s.secaoId);
    if (!secao?.referencias.some((ref) => ref.id === acao.referenciaId))
      return false;
  }
  const dispositivo = catalogo.dispositivos.get(acao.referenciaId);
  if (!dispositivo) return false;
  const escopo =
    naLei && dispositivo.contexto && dispositivo.contexto !== dispositivo.texto
      ? "contexto"
      : undefined;
  const texto = textoBaseDoGrifo(dispositivo, escopo);
  if (
    !corresponde({ ...acao, ...(escopo ? { escopo } : {}) }, dispositivo, texto)
  )
    return false;
  const grifos = db.grifos ?? [];
  const atuais = grifosDoTexto(grifos, dispositivo, { escopo });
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
    ...(escopo ? { escopo } : {}),
  });
  return true;
}

// Notas marginais curtas por dispositivo (E08, V10): 1 nota opcional por
// artigo, ancorada a versaoTexto e salva em lume.progresso.2.
export function validarNotasMarginais(notas, migrar = false) {
  if (
    notas === null ||
    typeof notas !== "object" ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(notas))
  )
    throw new Error("Progresso inválido em notasMarginais.");
  for (const [chave, nota] of Object.entries(notas)) {
    const campo = "notasMarginais." + chave;
    if (
      typeof chave !== "string" ||
      chave.trim() === "" ||
      chavesReservadas.has(chave)
    )
      throw new Error("Progresso inválido em " + campo + ".");
    if (
      nota === null ||
      typeof nota !== "object" ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(nota))
    )
      throw new Error("Progresso inválido em " + campo + ".");
    if (
      typeof nota.texto !== "string" ||
      nota.texto.trim() === "" ||
      nota.texto.length > LIMITE_NOTA_MARGINAL
    )
      throw new Error("Progresso inválido em " + campo + ".texto.");
    if (
      typeof nota.versaoNormativa !== "string" ||
      nota.versaoNormativa.trim() === ""
    )
      throw new Error("Progresso inválido em " + campo + ".versaoNormativa.");
    if (
      typeof nota.versaoTexto !== "string" ||
      !/^[a-f0-9]{64}$/.test(nota.versaoTexto)
    )
      throw new Error("Progresso inválido em " + campo + ".versaoTexto.");
    if (migrar && typeof nota.atualizadaEm === "string") {
      const data = new Date(nota.atualizadaEm);
      if (
        !Number.isFinite(data.getTime()) ||
        data.toISOString() !== nota.atualizadaEm
      )
        throw new Error("Progresso inválido em " + campo + ".atualizadaEm.");
      nota.atualizadaEm = data;
    }
    if (
      !(nota.atualizadaEm instanceof Date) ||
      !Number.isFinite(nota.atualizadaEm.getTime())
    )
      throw new Error("Progresso inválido em " + campo + ".atualizadaEm.");
  }
}

export function notaMarginalDoDispositivo(db, dispositivo) {
  if (!dispositivo?.id) return null;
  const nota = db?.notasMarginais?.[dispositivo.id];
  if (!nota) return null;
  if (nota.versaoTexto !== dispositivo.versaoTexto) return null;
  return nota;
}

export function salvarNotaMarginal(db, dispositivo, texto, now = new Date()) {
  if (
    !dispositivo?.id ||
    typeof dispositivo.versaoNormativa !== "string" ||
    !/^[a-f0-9]{64}$/.test(dispositivo.versaoTexto ?? "") ||
    typeof texto !== "string" ||
    !(now instanceof Date) ||
    !Number.isFinite(now.getTime())
  )
    return false;
  const limpo = texto.trim();
  if (!limpo) {
    if (!db.notasMarginais?.[dispositivo.id]) return false;
    delete db.notasMarginais[dispositivo.id];
    return true;
  }
  if (limpo.length > LIMITE_NOTA_MARGINAL) return false;
  const atual = db.notasMarginais?.[dispositivo.id];
  if (
    atual &&
    atual.texto === limpo &&
    atual.versaoTexto === dispositivo.versaoTexto
  )
    return false;
  (db.notasMarginais ??= {})[dispositivo.id] = {
    texto: limpo,
    versaoNormativa: dispositivo.versaoNormativa,
    versaoTexto: dispositivo.versaoTexto,
    atualizadaEm: now,
  };
  return true;
}

// Visão do estudante sobre todos os seus grifos (F14a, E08): só entram as marcas
// que ainda correspondem à redação publicada de um dispositivo. Cada item
// leva a chave do artigo (diploma e número) para agrupar e ordenar.
export function meusGrifos(grifos = [], dispositivos) {
  return [...dispositivos].flatMap((d) =>
    grifosDoDispositivo(grifos, d).map((grifo) => ({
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

// Quadro automático de Prazos, Exceções e Legitimados (E08): reúne os grifos
// funcionais do estudante (`prazo`, `excecao`, `quem`) e os metadados do
// acervo (etapas do mapa com função prazo/excecao/quem-age/legitimidade),
// distinguindo claramente a origem ("Seu grifo" vs "Acervo").
const categoriasDoQuadro = ["prazo", "excecao", "quem"];
const mapaFuncaoEtapa = new Map([
  ["prazo", "prazo"],
  ["excecao", "excecao"],
  ["quem-age", "quem"],
  ["legitimidade", "quem"],
]);

export function quadroDeMarcacoes(
  db,
  catalogo,
  { agrupar = "diploma", categoria = "todas", sigla = "todos" } = {},
) {
  const ordem = new Map(
    catalogo.artigos.map((d, i) => [d.sigla + "|" + d.artigo, i]),
  );
  const unidadeDoArtigo = (d) =>
    catalogo.referenciasDoArtigo(d)?.[0]?.unidade ?? null;

  const linhas = [];
  const vistos = new Set();

  // 1. Grifos funcionais do estudante (Prazo, Exceção, Quem age).
  for (const item of meusGrifos(db.grifos, catalogo.dispositivos.values())) {
    const cat = funcaoDoGrifo(item.grifo);
    if (!categoriasDoQuadro.includes(cat)) continue;
    const canonico = catalogo.artigo(item.d.sigla, item.d.artigo) ?? item.d;
    const unidade = unidadeDoArtigo(canonico);
    const chaveUnica = `grifo|${cat}|${canonico.id}|${item.grifo.inicio}`;
    if (vistos.has(chaveUnica)) continue;
    vistos.add(chaveUnica);
    linhas.push({
      categoria: cat,
      trecho: item.grifo.trecho,
      dispositivo: canonico,
      sigla: canonico.sigla,
      diploma: canonico.diploma,
      unidadeId: unidade?.id ?? "fora-unidade",
      unidadeTitulo: unidade?.titulo ?? "Lei integral / fora de unidade",
      origem: "grifo",
      ponto: item.ponto,
      ordemArtigo:
        ordem.get(canonico.sigla + "|" + canonico.artigo) ?? Infinity,
    });
  }

  // 2. Metadados do acervo (etapas do mapa nas funções prazo/excecao/quem-age/legitimidade).
  for (const mapa of catalogo.mapas ?? []) {
    for (const etapa of mapa.etapas ?? []) {
      const cat = mapaFuncaoEtapa.get(etapa.funcao);
      if (!cat) continue;
      const refs = etapa.camadas
        ? Object.values(etapa.camadas).flat()
        : [...(etapa.cc ?? []), ...(etapa.cpc ?? [])];
      for (const ref of refs) {
        if (!ref.id || !ref.papel) continue;
        const d = catalogo.dispositivos.get(ref.id);
        if (!d) continue;
        const canonico = catalogo.artigo(d.sigla, d.artigo) ?? d;
        const unidade = unidadeDoArtigo(canonico);
        const chaveUnica = `acervo|${cat}|${canonico.id}|${ref.papel}`;
        if (vistos.has(chaveUnica)) continue;
        vistos.add(chaveUnica);
        linhas.push({
          categoria: cat,
          trecho: ref.papel,
          dispositivo: canonico,
          sigla: canonico.sigla,
          diploma: canonico.diploma,
          unidadeId: unidade?.id ?? "mapa:" + mapa.id,
          unidadeTitulo: unidade?.titulo ?? mapa.titulo,
          origem: mapa.situacao === "conferido" ? "conferido" : "amostra",
          ordemArtigo:
            ordem.get(canonico.sigla + "|" + canonico.artigo) ?? Infinity,
        });
      }
    }
  }

  const doDiploma = linhas.filter(
    (l) => sigla === "todos" || l.sigla === sigla,
  );
  const porCategoria = new Map(categoriasDoQuadro.map((c) => [c, 0]));
  for (const l of doDiploma)
    porCategoria.set(l.categoria, porCategoria.get(l.categoria) + 1);

  const visiveis = doDiploma
    .filter((l) => categoria === "todas" || l.categoria === categoria)
    .sort(
      (a, b) =>
        (a.origem === "grifo" ? 0 : 1) - (b.origem === "grifo" ? 0 : 1) ||
        a.ordemArtigo - b.ordemArtigo ||
        a.dispositivo.id.localeCompare(b.dispositivo.id),
    );

  const chaveGrupo = (l) => (agrupar === "unidade" ? l.unidadeId : l.sigla);
  const rotuloGrupo = (l) =>
    agrupar === "unidade" ? l.unidadeTitulo : `${l.diploma} (${l.sigla})`;
  const gruposMap = new Map();
  for (const l of visiveis) {
    const k = chaveGrupo(l);
    if (!gruposMap.has(k))
      gruposMap.set(k, { chave: k, rotulo: rotuloGrupo(l), itens: [] });
    gruposMap.get(k).itens.push(l);
  }

  return {
    total: visiveis.length,
    totalGeral: linhas.length,
    totalDoDiploma: doDiploma.length,
    porCategoria,
    siglas: [...new Set(linhas.map((l) => l.sigla))].sort(),
    grupos: [...gruposMap.values()],
  };
}
