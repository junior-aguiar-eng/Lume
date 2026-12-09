import { ordemDoArtigo } from "../dominio/artigos.js";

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
function fontesDoMapa(mapa) {
  const deEtapa = (etapa) => {
    const grupos = etapa.camadas
      ? Object.values(etapa.camadas)
      : [etapa.cc ?? [], etapa.cpc ?? []];
    return grupos
      .flat()
      .filter((r) => r.id)
      .map((r) => r.id);
  };
  return new Set([
    ...mapa.etapas.flatMap(deEtapa),
    ...(mapa.conceitos ?? []).flatMap((c) => c.dispositivos ?? []),
    ...(mapa.contrastes ?? []).flatMap((c) =>
      c.hipoteses.flatMap((h) => h.fontes),
    ),
  ]);
}

// Dispositivos que sustentam as premissas e as regras do laboratório.
function fontesDoLaboratorio(laboratorio) {
  return new Set([
    ...laboratorio.premissas.flatMap((p) => p.fontes),
    ...laboratorio.regras.flatMap((r) => r.fontes),
  ]);
}

function definicoesDePerguntas(unidades) {
  const definicoes = new Map();
  for (const unidade of unidades)
    for (const pergunta of unidade.perguntas)
      if (!Object.hasOwn(pergunta, "perguntaId"))
        definicoes.set(pergunta.id, pergunta);
  return definicoes;
}

function definicoesDeCasos(unidades) {
  return new Map(
    unidades.flatMap((u) =>
      u.casos.filter((c) => !c.casoId).map((c) => [c.id, c]),
    ),
  );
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
  {
    demonstracao = false,
    data = dataBrasilia(),
    mapas = [],
    institutos = [],
    laboratorios = [],
  } = {},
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
    const casos = definicoesDeCasos(disponiveis);
    const completas = disponiveis.filter(
      (u) =>
        u.perguntas.every(
          (p) => !p.perguntaId || definicoes.has(p.perguntaId),
        ) && u.casos.every((c) => !c.casoId || casos.has(c.casoId)),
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
  // O laboratório segue o mesmo ciclo do mapa e exige todas as fontes vigentes.
  const laboratoriosDisponiveis = laboratorios.filter(
    (l) =>
      ((l.situacao === "conferido" && l.conferencia.data <= data) ||
        (demonstracao && l.situacao === "amostra")) &&
      vigente(l, data) &&
      [...fontesDoLaboratorio(l)].every((id) => vigentes.has(id)),
  );
  laboratoriosDisponiveis.sort(
    (a, b) => a.ordem - b.ordem || comparar(a.id, b.id),
  );
  const fontes = new Set([
    ...disponiveis.flatMap((u) => [...fontesDaUnidade(u)]),
    ...mapasDisponiveis.flatMap((m) => [...fontesDoMapa(m)]),
    ...laboratoriosDisponiveis.flatMap((l) => [...fontesDoLaboratorio(l)]),
  ]);
  disponiveis.sort(
    (a, b) =>
      Number(Boolean(a.pilotoTematico)) - Number(Boolean(b.pilotoTematico)) ||
      (a.ordem ?? Infinity) - (b.ordem ?? Infinity) ||
      comparar(a.titulo, b.titulo) ||
      comparar(a.id, b.id),
  );
  return {
    unidades: disponiveis,
    dispositivos: [...fontes].map((id) => vigentes.get(id)),
    mapas: mapasDisponiveis,
    // O instituto só organiza a entrada pelo código; não tem ciclo editorial.
    institutos,
    laboratorios: laboratoriosDisponiveis,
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

// Na leitura da lei, cada artigo aparece uma vez: a transcrição integral
// prevalece sobre o recorte, e este sobre a síntese editorial.
const prioridade = { literal: 0, recorte: 1, sintese: 2 };

function chaveDoCapitulo(d) {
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
  institutos = [],
  laboratorios = [],
}) {
  const definicoes = definicoesDePerguntas(recebidas);
  const casos = definicoesDeCasos(recebidas);
  const casosProprios = new Map(
    recebidas.map((u) => [u.id, u.casos.filter((c) => !c.casoId)]),
  );
  const unidades = recebidas.map((u) => ({
    ...u,
    perguntas: u.perguntas.map((p) =>
      p.perguntaId
        ? { ...definicoes.get(p.perguntaId), secaoId: p.secaoId }
        : p,
    ),
    casos: u.casos.map((c) => (c.casoId ? casos.get(c.casoId) : c)),
  }));
  const normas = new Map();
  const siglas = new Set();
  const diplomas = new Map();
  let nomes = [];
  // Sigla, número e subdivisão devem pertencer ao mesmo dispositivo.
  const termoDeReferencia = (t) =>
    siglas.has(t) ||
    /^(?:[0-9]+[a-z]?|paragrafo|caput)$/.test(t) ||
    /^(?=[ivxlcdm]+$)m{0,3}(?:cm|cd|d?c{0,3})(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})$/.test(
      t,
    );
  // Os termos de cada dispositivo são calculados na primeira busca que os
  // exige, para que o código inteiro carregue sem custo de indexação. Números
  // citados no corpo do artigo ("art. 1.814") não identificam o próprio
  // dispositivo; só as palavras do texto entram no índice.
  const metas = new Map();
  const todosTermos = new Map();
  const termosMeta = (d) => {
    let t = metas.get(d.id);
    if (!t) {
      t = [...new Set(termos([d.diploma, d.sigla, d.artigo, d.ref].join(" ")))];
      metas.set(d.id, t);
    }
    return t;
  };
  const termosDaNorma = (d) => {
    let t = todosTermos.get(d.id);
    if (!t) {
      t = [
        ...new Set([
          ...termosMeta(d),
          ...termos(d.contexto || d.texto).filter((x) => !termoDeReferencia(x)),
        ]),
      ];
      todosTermos.set(d.id, t);
    }
    return t;
  };
  const canonicos = new Map();
  const artigos = [];
  const capitulos = new Map();
  // Cresce a cada incorporação, para que índices derivados do catálogo saibam
  // quando ficaram para trás.
  let versao = 0;
  // Registra dispositivos novos e refaz a leitura por artigo e capítulo. Um
  // dispositivo com ID já existente não substitui o anterior: o curado prevalece
  // sobre o importado (seção 5.4).
  function incorporar(novos) {
    let mudou = false;
    for (const d of novos) {
      if (normas.has(d.id)) continue;
      mudou = true;
      normas.set(d.id, d);
      for (const t of termos(d.sigla)) siglas.add(t);
      diplomas.set(termos(d.diploma).join(" "), termos(d.sigla).join(" "));
      const chave = d.sigla + "|" + d.artigo;
      const atual = canonicos.get(chave);
      if (!atual || prioridade[d.tipo] < prioridade[atual.tipo])
        canonicos.set(chave, d);
    }
    if (!mudou) return;
    versao++;
    nomes = [...diplomas.keys()].sort((a, b) => b.length - a.length);
    const ordens = new Map();
    const ordem = (d) => {
      if (!ordens.has(d)) ordens.set(d, ordemDoArtigo(d.artigo));
      return ordens.get(d);
    };
    const ordenados = [...canonicos.values()].sort(
      (a, b) => comparar(a.diploma, b.diploma) || ordem(a) - ordem(b),
    );
    // Os mesmos objetos de lista e mapa seguem válidos para quem já os leu.
    artigos.length = 0;
    for (const d of ordenados) artigos.push(d);
    capitulos.clear();
    for (const [chave, lista] of Map.groupBy(artigos, chaveDoCapitulo))
      capitulos.set(chave, lista);
  }
  incorporar(dispositivos);
  const indice = unidades.map((u) => {
    const tema = termos(
      [u.ramo, u.instituto, u.titulo, u.objetivo].join(" "),
    ).filter((t) => !termoDeReferencia(t));
    return [...fontesDaUnidade(u)].map((id) => [
      ...new Set([...tema, ...termosDaNorma(normas.get(id))]),
    ]);
  });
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
    for (const caso of casosProprios.get(unidade.id))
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
    casosDaUnidade: (unidade) => casosProprios.get(unidade.id) ?? [],
    mapas,
    institutos,
    laboratorios,
    // Laboratórios disponíveis do instituto, na ordem do acervo.
    laboratoriosDoInstituto: (institutoId) =>
      laboratorios.filter((l) => l.institutoId === institutoId),
    // O mapa do instituto a que a unidade pertence, quando houver.
    mapaDaUnidade: (unidade) =>
      mapas.find(
        (m) => m.ramo === unidade?.ramo && m.instituto === unidade?.instituto,
      ),
    // Perfis de prova citados pelas unidades (D17). A lei seca não tem perfil.
    perfis: [...new Set(unidades.flatMap((u) => u.perfis ?? []))].sort(),
    // Unidade sem tag serve a todos; com tags, só aos perfis listados.
    doPerfil: (lista, perfil) =>
      perfil
        ? lista.filter((u) => !u.perfis || u.perfis.includes(perfil))
        : lista,
    dispositivos: normas,
    incorporar,
    versao: () => versao,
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
        const meta = termosMeta(d);
        const numero = termos(d.artigo);
        const todos = termosDaNorma(d);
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
        .filter((d) => atende(palavras, termosDaNorma(d)))
        .map((d) => [d, pontuacao(d)])
        .sort((a, b) => b[1] - a[1])
        .map(([d]) => d);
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
