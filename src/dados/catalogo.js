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
  // O contrato exige que as fontes de cada pergunta e caso estejam nas seções.
  return new Set(
    unidade.secoes.flatMap((s) => s.referencias.map((ref) => ref.id)),
  );
}

// Referências cadastradas do mapa; as pendentes ainda não têm ID.
export function fontesDoMapa(mapa) {
  return new Set(
    mapa.etapas.flatMap((etapa) =>
      [...etapa.cc, ...etapa.cpc].filter((r) => r.id).map((r) => r.id),
    ),
  );
}

function definicoesDePerguntas(unidades) {
  const definicoes = new Map();
  for (const unidade of unidades)
    for (const pergunta of unidade.perguntas)
      if (!Object.hasOwn(pergunta, "perguntaId"))
        definicoes.set(pergunta.id, pergunta);
  return definicoes;
}

// Uma publicação pode incluir rascunhos, definições históricas e futuras.
function conferirSubstituicoes(ativas, unidades) {
  let todas;
  for (const pergunta of ativas.values()) {
    if (!pergunta.substituiPerguntaId) continue;
    todas ??= definicoesDePerguntas(unidades);
    const anteriores = new Set();
    let id = pergunta.substituiPerguntaId;
    while (id) {
      const campo = pergunta.id + ".substituiPerguntaId";
      if (ativas.has(id))
        throw new Error(campo + ": pergunta substituída ainda ativa: " + id);
      if (anteriores.has(id))
        throw new Error(campo + ": ciclo na sucessão de perguntas: " + id);
      anteriores.add(id);
      id = todas.get(id)?.substituiPerguntaId;
    }
  }
}

// O mesmo recorte protege a distribuição no build e a abertura de uma cópia antiga.
export function recortarAcervo(
  unidades,
  dispositivos,
  { demonstracao = false, data = dataBrasilia(), mapas = [] } = {},
) {
  const vigentes = new Map(
    dispositivos.filter((d) => vigente(d, data)).map((d) => [d.id, d]),
  );
  let disponiveis = [];
  for (const unidade of unidades) {
    const liberada =
      (unidade.situacao === "conferido" && unidade.conferencia.data <= data) ||
      (demonstracao && unidade.situacao === "amostra");
    if (!liberada || !vigente(unidade, data)) continue;
    const referencias = fontesDaUnidade(unidade);
    if (![...referencias].every((id) => vigentes.has(id))) continue;
    // Itens redigidos e ainda não conferidos só aparecem na demonstração.
    disponiveis.push(
      demonstracao
        ? unidade
        : {
            ...unidade,
            perguntas: unidade.perguntas.filter(
              (p) => p.situacao !== "pendente",
            ),
          },
    );
  }
  // Remissões conservam seu ID no bundle. Uma origem vencida na reabertura
  // retira também as unidades dependentes, inclusive dependências indiretas.
  while (true) {
    const definicoes = definicoesDePerguntas(disponiveis);
    const completas = disponiveis.filter((u) =>
      u.perguntas.every((p) => !p.perguntaId || definicoes.has(p.perguntaId)),
    );
    if (completas.length === disponiveis.length) {
      conferirSubstituicoes(definicoes, unidades);
      break;
    }
    disponiveis = completas;
  }
  // Um mapa segue o ciclo das unidades: só o conferido chega ao estudo, e a
  // amostra só aparece na demonstração. Ele exige todas as referências.
  const mapasDisponiveis = mapas.filter(
    (m) =>
      ((m.situacao === "conferido" && m.conferencia.data <= data) ||
        (demonstracao && m.situacao === "amostra")) &&
      vigente(m, data) &&
      [...fontesDoMapa(m)].every((id) => vigentes.has(id)),
  );
  const fontes = new Set([
    ...disponiveis.flatMap((u) => [...fontesDaUnidade(u)]),
    ...mapasDisponiveis.flatMap((m) => [...fontesDoMapa(m)]),
  ]);
  disponiveis.sort(
    (a, b) =>
      (a.ordem ?? Infinity) - (b.ordem ?? Infinity) ||
      comparar(a.titulo, b.titulo) ||
      comparar(a.id, b.id),
  );
  return {
    unidades: disponiveis,
    dispositivos: [...fontes].map((id) => vigentes.get(id)),
    mapas: mapasDisponiveis,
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
      .replace(/[º°ª]/g, "")
      .replace(/(?<=\d)-(?=[a-z]\b)/g, "")
      .replace(/\b(?:arts?|artigos?|incs?|incisos?|alineas?|d[aeo]s?)\b/g, " ")
      .replace(/\b(?:pars?|paragrafos?)\b/g, "paragrafo")
      .match(/[a-z0-9]+/g) ?? []
  );
}

// "1.815-A" ordena depois de "1.815" e antes de "1.816".
function ordemDoArtigo(artigo) {
  const [, numero = "0", letra = ""] =
    /^([\d.]+)(?:-([A-Z]))?/.exec(artigo) ?? [];
  return (
    Number(numero.replaceAll(".", "")) * 100 +
    (letra ? letra.charCodeAt(0) - 64 : 0)
  );
}

// Na leitura da lei, cada artigo aparece uma vez: a transcrição integral
// prevalece sobre o recorte, e este sobre a síntese editorial.
const prioridade = { literal: 0, recorte: 1, sintese: 2 };

export function chaveDoCapitulo(d) {
  return (
    d.sigla +
    "|" +
    d.localizacao.map((n) => n.nivel + " " + (n.numero ?? n.titulo)).join("|")
  );
}

export function criarCatalogo({
  unidades: recebidas,
  dispositivos,
  mapas = [],
}) {
  const definicoes = definicoesDePerguntas(recebidas);
  const unidades = recebidas.map((u) => ({
    ...u,
    perguntas: u.perguntas.map((p) =>
      p.perguntaId
        ? { ...definicoes.get(p.perguntaId), secaoId: p.secaoId }
        : p,
    ),
  }));
  const normas = new Map(dispositivos.map((d) => [d.id, d]));
  const siglas = new Set(dispositivos.flatMap((d) => termos(d.sigla)));
  // Sigla, número e subdivisão devem pertencer ao mesmo dispositivo.
  const termoDeReferencia = (t) =>
    siglas.has(t) ||
    /^(?:[0-9]+[a-z]?|paragrafo|caput)$/.test(t) ||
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
  // Números citados no corpo do artigo ("art. 1.814") não identificam o
  // próprio dispositivo; só as palavras do texto entram no índice.
  const termosMeta = new Map(
    dispositivos.map((d) => [
      d.id,
      [...new Set(termos([d.diploma, d.sigla, d.artigo, d.ref].join(" ")))],
    ]),
  );
  const termosDaNorma = new Map(
    dispositivos.map((d) => [
      d.id,
      [
        ...new Set([
          ...termosMeta.get(d.id),
          ...termos(d.contexto || d.texto).filter((t) => !termoDeReferencia(t)),
        ]),
      ],
    ]),
  );
  const indice = unidades.map((u) => {
    const tema = termos(
      [u.ramo, u.instituto, u.titulo, u.objetivo].join(" "),
    ).filter((t) => !termoDeReferencia(t));
    return [...fontesDaUnidade(u)].map((id) => [
      ...new Set([...tema, ...termosDaNorma.get(id)]),
    ]);
  });
  const canonicos = new Map();
  for (const d of dispositivos) {
    const chave = d.sigla + "|" + d.artigo;
    const atual = canonicos.get(chave);
    if (!atual || prioridade[d.tipo] < prioridade[atual.tipo])
      canonicos.set(chave, d);
  }
  const artigos = [...canonicos.values()].sort(
    (a, b) =>
      comparar(a.diploma, b.diploma) ||
      ordemDoArtigo(a.artigo) - ordemDoArtigo(b.artigo),
  );
  const capitulos = Map.groupBy(artigos, chaveDoCapitulo);
  // Perguntas, referências e casos de cada artigo, por diploma e número:
  // a síntese de uma amostra conta para o mesmo artigo da lei.
  const doArtigo = {
    perguntas: new Map(),
    referencias: new Map(),
    casos: new Map(),
  };
  function anexar(mapa, id, valor, igual) {
    const d = normas.get(id);
    if (!d) return;
    const chave = d.sigla + "|" + d.artigo;
    const lista = mapa.get(chave) ?? [];
    if (!lista.some((item) => igual(item, valor))) lista.push(valor);
    mapa.set(chave, lista);
  }
  for (const unidade of unidades) {
    for (const secao of unidade.secoes)
      for (const referencia of secao.referencias)
        anexar(
          doArtigo.referencias,
          referencia.id,
          { unidade, secao, referencia },
          (a, b) => a.secao === b.secao,
        );
    for (const pergunta of unidade.perguntas)
      for (const id of pergunta.fontes)
        anexar(doArtigo.perguntas, id, pergunta, (a, b) => a.id === b.id);
    for (const caso of unidade.casos)
      for (const quesito of caso.quesitos)
        for (const id of quesito.fontes)
          anexar(
            doArtigo.casos,
            id,
            { unidade, caso },
            (a, b) => a.caso.id === b.caso.id,
          );
  }
  const ligados = (tipo, d) =>
    doArtigo[tipo].get(d.sigla + "|" + d.artigo) ?? [];
  function consultar(consulta) {
    let busca = " " + termos(consulta).join(" ") + " ";
    for (const nome of nomes) {
      busca = busca.replaceAll(
        " " + nome + " ",
        " " + diplomas.get(nome) + " ",
      );
    }
    return busca.trim().split(" ").filter(Boolean);
  }
  const atende = (palavras, campos) =>
    palavras.every((t) =>
      termoDeReferencia(t) || t.length < 3
        ? campos.includes(t)
        : campos.some((campo) => campo.startsWith(t)),
    );
  return {
    unidades,
    mapas,
    // O mapa do instituto a que a unidade pertence, quando houver.
    mapaDaUnidade: (unidade) =>
      mapas.find(
        (m) => m.ramo === unidade?.ramo && m.instituto === unidade?.instituto,
      ),
    dispositivos: normas,
    perguntas: [...definicoes.values()],
    // Um artigo por número e diploma, na ordem do código.
    artigos,
    buscar(consulta) {
      if (!consulta.trim()) return unidades;
      const palavras = consultar(consulta);
      if (!palavras.length) return [];
      return unidades.filter((_, i) =>
        indice[i].some((campos) => atende(palavras, campos)),
      );
    },
    buscarArtigos(consulta) {
      const palavras = consultar(consulta);
      if (!palavras.length) return [];
      const pontuacao = (d) => {
        const meta = termosMeta.get(d.id);
        const numero = termos(d.artigo);
        const todos = termosDaNorma.get(d.id);
        let pontos = 0;
        for (const p of palavras) {
          if (numero.includes(p)) pontos += 4;
          else if (meta.includes(p)) pontos += 3;
          else if (atende([p], meta)) pontos += 2;
          if (todos.includes(p)) pontos += 1;
        }
        return pontos;
      };
      return artigos
        .filter((d) => atende(palavras, termosDaNorma.get(d.id)))
        .sort((a, b) => pontuacao(b) - pontuacao(a));
    },
    artigo(sigla, numero) {
      return canonicos.get(sigla + "|" + numero);
    },
    // Capítulos na ordem dos diplomas e dos artigos.
    capitulos,
    capitulo(d) {
      return capitulos.get(chaveDoCapitulo(d)) ?? [];
    },
    perguntasDoArtigo: (d) => ligados("perguntas", d),
    referenciasDoArtigo: (d) => ligados("referencias", d),
    casosDoArtigo: (d) => ligados("casos", d),
    // Anterior e seguinte entre os artigos disponíveis do mesmo capítulo.
    vizinhos(d) {
      const lista = capitulos.get(chaveDoCapitulo(d)) ?? [];
      const i = lista.findIndex(
        (item) => item.sigla === d.sigla && item.artigo === d.artigo,
      );
      return { anterior: lista[i - 1], seguinte: lista[i + 1] };
    },
  };
}
