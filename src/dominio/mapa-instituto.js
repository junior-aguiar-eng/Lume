import { limiteDeDominio, situacaoDoArtigo } from "./lei.js";
import { estadoDoCaso } from "./revisao-casos.js";
import { estadoDoContrasteSalvo } from "./revisao-contrastes.js";

// Mapa do instituto (F15 / E04): etapas do problema integrando 2 ou mais
// camadas/diplomas. Mantém leitura automática do formato v1 (`cc`/`cpc`).
// Tudo aqui é derivado do mapa do acervo e do histórico; nada é gravado aqui.

const camadasPadrao = [
  { id: "cc", rotulo: "CC", sigla: "CC" },
  { id: "cpc", rotulo: "CPC", sigla: "CPC" },
];

export function camadasDoMapa(mapa) {
  return mapa?.camadas?.length ? mapa.camadas : camadasPadrao;
}

export function referenciasDaCamada(etapa, camadaId) {
  if (!etapa) return [];
  if (etapa.camadas) return etapa.camadas[camadaId] ?? [];
  return etapa[camadaId] ?? [];
}

export const rotulosDeFuncao = new Map([
  ["foro", "Foro"],
  ["prazo", "Prazo"],
  ["quem-age", "Quem age"],
  ["legitimidade", "Legitimidade"],
  ["momento", "Momento"],
  ["procedimento", "Procedimento"],
  ["via", "Via"],
  ["excecao", "Exceção"],
  ["consequencia", "Consequência"],
]);

export const rotulosDeNota = new Map([
  ["interpretacao", "Interpretação"],
  ["jurisprudencia", "Jurisprudência"],
  ["regulamento", "Regulamento"],
]);

export const rotulosDeRelacao = new Map([
  ["fundamenta", "Fundamenta"],
  ["procedimento", "Procedimento"],
  ["excecao", "Exceção"],
  ["superado-por", "Superado na prática"],
  ["complementa", "Complementa"],
]);

function ladoDaEtapa(db, catalogo, referencias, now) {
  const itens = referencias.map((ref) => {
    if (!ref.id)
      return {
        ref: ref.ref,
        pendente: true,
        ...(ref.relacao ? { relacao: ref.relacao } : {}),
        ...(ref.alvo ? { alvo: ref.alvo } : {}),
        ...(ref.tensao ? { tensao: ref.tensao } : {}),
      };
    const d = catalogo.dispositivos.get(ref.id);
    if (!d) return { ref: ref.id, pendente: true };
    const canonico = catalogo.artigo(d.sigla, d.artigo) ?? d;
    const situacao = situacaoDoArtigo(
      db,
      catalogo.perguntasDoArtigo(canonico),
      canonico,
      now,
    );
    return {
      ref: d.ref,
      d,
      canonico,
      papel: ref.papel,
      ...(ref.relacao ? { relacao: ref.relacao } : {}),
      ...(ref.alvo ? { alvo: ref.alvo } : {}),
      ...(ref.tensao ? { tensao: ref.tensao } : {}),
      ...situacao,
    };
  });
  const valores = itens.map((i) => i.dominio).filter((v) => v !== undefined);
  const dominio = valores.length
    ? valores.reduce((soma, v) => soma + v, 0) / valores.length
    : undefined;
  return {
    itens,
    dominio,
    pendentes: itens.filter((i) => i.pendente).length,
    cadastrados: itens.filter((i) => !i.pendente).length,
    estudado: itens.some((i) => i.estudado),
  };
}

// Uma etapa fica integrada quando há domínio medido em todas as camadas
// presentes na etapa (ou ao menos 2 camadas em mapas multi-camada).
export function etapasDoMapa(db, catalogo, mapa, now = new Date()) {
  const camadasMapa = camadasDoMapa(mapa);
  return mapa.etapas.map((etapa, i) => {
    const camadas = camadasMapa
      .map((camada) => {
        const refs = referenciasDaCamada(etapa, camada.id);
        if (etapa.camadas && !refs.length) return null;
        return {
          ...camada,
          ...ladoDaEtapa(db, catalogo, refs, now),
        };
      })
      .filter(Boolean);
    const porId = Object.fromEntries(camadas.map((c) => [c.id, c]));
    const cc = porId.cc ?? ladoDaEtapa(db, catalogo, [], now);
    const cpc = porId.cpc ?? ladoDaEtapa(db, catalogo, [], now);
    const medidos = camadas.filter((l) => l.dominio !== undefined).length;
    const necessario = Math.min(2, camadas.length);
    return {
      etapa,
      n: i + 1,
      camadas,
      cc,
      cpc,
      situacao:
        necessario > 0 && medidos >= necessario
          ? "integrada"
          : medidos
            ? "parcial"
            : "nova",
      notas: etapa.notas ?? [],
    };
  });
}

export const rotulosDeSituacaoDaEtapa = new Map([
  ["nova", "Não iniciada"],
  ["parcial", "Um lado estudado"],
  ["integrada", "Integrada"],
]);

// Etapa a reforçar: a de menor domínio entre as que já têm alguma camada
// medida. Uma camada sem medida pesa como zero, porque é o que falta integrar.
export function etapaFraca(etapas) {
  let melhor;
  for (const e of etapas) {
    if (e.situacao === "nova") continue;
    const listaCamadas = e.camadas?.length
      ? e.camadas
      : [
          { id: "cc", rotulo: "CC", ...e.cc },
          { id: "cpc", rotulo: "CPC", ...e.cpc },
        ];
    let maisFraca = listaCamadas[0];
    for (const c of listaCamadas.slice(1)) {
      if ((c.dominio ?? 0) < (maisFraca.dominio ?? 0)) maisFraca = c;
    }
    const pontos = maisFraca.dominio ?? 0;
    if (!melhor || pontos < melhor.pontos)
      melhor = { e, pontos, camada: maisFraca };
  }
  if (!melhor) return;
  return {
    etapa: melhor.e,
    lado: melhor.camada.sigla ?? melhor.camada.rotulo,
    camadaId: melhor.camada.id,
    dominio: melhor.pontos,
  };
}

export function integracao(etapas) {
  return {
    integradas: etapas.filter((e) => e.situacao === "integrada").length,
    total: etapas.length,
  };
}

// Equilíbrio do microecossistema por camada normativa (E06): agrega o domínio
// real sobre dispositivos únicos de cada camada (CC, CPC, CF, leis especiais),
// devolvendo `dominio: undefined` quando ainda não há medida real.
export function equilibrioPorCamada(etapas, mapa) {
  return camadasDoMapa(mapa).map((camada) => {
    const porArtigo = new Map();
    for (const e of etapas) {
      const lado =
        e.camadas?.find((c) => c.id === camada.id) ??
        (camada.id === "cc" ? e.cc : camada.id === "cpc" ? e.cpc : undefined);
      for (const item of lado?.itens ?? []) {
        if (item.pendente || !item.canonico) continue;
        if (!porArtigo.has(item.canonico.id))
          porArtigo.set(item.canonico.id, item.dominio);
      }
    }
    const valores = [...porArtigo.values()].filter((v) => v !== undefined);
    const dominio = valores.length
      ? valores.reduce((soma, v) => soma + v, 0) / valores.length
      : undefined;
    return {
      id: camada.id,
      rotulo: camada.rotulo,
      sigla: camada.sigla ?? camada.rotulo,
      cadastrados: porArtigo.size,
      medidos: valores.length,
      dominio,
    };
  });
}

// Etapa sugerida no modo Consulta livre (D19): prioriza a etapa já iniciada
// com menor domínio; sem medidas ainda, aponta a primeira não integrada com
// dispositivos cadastrados (ou a primeira pendente). Nunca bloqueia as demais.
export function etapaSugerida(etapas) {
  const fraca = etapaFraca(etapas);
  if (fraca) return fraca.etapa;
  const cadastrados = (e) =>
    e.camadas?.length
      ? e.camadas.reduce((soma, c) => soma + c.cadastrados, 0)
      : e.cc.cadastrados + e.cpc.cadastrados;
  return (
    etapas.find((e) => e.situacao !== "integrada" && cadastrados(e)) ??
    etapas.find((e) => e.situacao !== "integrada")
  );
}

// Vínculo explícito por ID canônico (D21): resolve exatamente a unidade ligada
// à etapa, nunca a unidade em foco por acaso.
export function unidadeLigadaDaEtapa(etapa, catalogo) {
  if (!etapa?.unidadeLigadaId) return undefined;
  return catalogo.unidades.find((u) => u.id === etapa.unidadeLigadaId);
}

// Estado de um exercício de Contraste (D22 / E04), isolado por contrasteId e
// hipoteseId. Abrir ou alternar hipóteses nunca conclui nada silenciosamente.
// `registroSalvo` traz a persistência em `db.revisoesContrastes` após reload.
export function estadoDoContraste(estado = {}, contraste, registroSalvo) {
  const salvo = estado?.[contraste.id];
  const ids = new Set(contraste.hipoteses.map((h) => h.id));
  const ativa = ids.has(salvo?.ativa) ? salvo.ativa : contraste.hipoteses[0].id;
  const hipoteses = {};
  for (const h of contraste.hipoteses) {
    const atual = salvo?.hipoteses?.[h.id];
    hipoteses[h.id] = {
      escolha: atual?.escolha ?? "",
      frase: atual?.frase ?? "",
      conferido: Boolean(atual?.conferido),
      aviso: atual?.aviso ?? "",
    };
  }
  const conferidas = contraste.hipoteses.filter(
    (h) => hipoteses[h.id].conferido,
  ).length;
  const todasConferidas = conferidas === contraste.hipoteses.length;
  return {
    ativa,
    jaConcluido:
      Boolean(salvo?.jaConcluido) || Boolean(registroSalvo) || todasConferidas,
    conferidas,
    todasConferidas,
    hipoteses,
  };
}

export function agirNoContraste(estado = {}, contraste, acao) {
  if (!contraste || !acao) return estado;
  const atual = estadoDoContraste(estado, contraste);
  const hid = acao.hipoteseId ?? atual.ativa;
  if (!Object.hasOwn(atual.hipoteses, hid)) return estado;
  const proximo = {
    ativa: atual.ativa,
    jaConcluido: atual.jaConcluido,
    hipoteses: Object.fromEntries(
      Object.entries(atual.hipoteses).map(([k, v]) => [k, { ...v }]),
    ),
  };
  if (acao.tipo === "hipotese") {
    proximo.ativa = hid;
  } else if (acao.tipo === "escolher") {
    if (!contraste.opcoes.some((op) => op.id === acao.opcaoId)) return estado;
    proximo.hipoteses[hid].escolha = acao.opcaoId;
    proximo.hipoteses[hid].aviso = "";
  } else if (acao.tipo === "frase") {
    proximo.hipoteses[hid].frase = String(acao.texto ?? "");
  } else if (acao.tipo === "conferir") {
    if (!proximo.hipoteses[hid].escolha) {
      proximo.hipoteses[hid].aviso = "Escolha uma previsão antes de conferir.";
    } else {
      proximo.hipoteses[hid].conferido = true;
      proximo.hipoteses[hid].aviso = "";
      if (contraste.hipoteses.every((h) => proximo.hipoteses[h.id].conferido))
        proximo.jaConcluido = true;
    }
  } else if (acao.tipo === "refazer") {
    // Refazer limpa a tentativa atual da hipótese sem apagar jaConcluido.
    proximo.hipoteses[hid].escolha = "";
    proximo.hipoteses[hid].conferido = false;
    proximo.hipoteses[hid].aviso = "";
  } else {
    return estado;
  }
  return { ...estado, [contraste.id]: proximo };
}

// Contadores de prática do mapa: cada caso integrado é isolado por casoId via
// revisoesCasos e cada contraste via revisoesContrastes (preservado após reload)
// ou estado transitório da sessão atual.
export function praticasDoMapa(db, mapa, contrastesEstado = {}) {
  const casosConcluidos = mapa.casos.filter((c) =>
    Boolean(estadoDoCaso(db, c)),
  ).length;
  const contrastes = mapa.contrastes ?? [];
  const contrastesConcluidos = contrastes.filter(
    (c) =>
      estadoDoContraste(contrastesEstado, c, estadoDoContrasteSalvo(db, c))
        .jaConcluido,
  ).length;
  return {
    casosConcluidos,
    totalCasos: mapa.casos.length,
    contrastesConcluidos,
    totalContrastes: contrastes.length,
    concluidas: casosConcluidos + contrastesConcluidos,
    total: mapa.casos.length + contrastes.length,
  };
}

// Pontes de um artigo: etapas em que ele aparece e os artigos das demais
// camadas/diplomas que a etapa liga a ele. Propaga relação tipada e tensão.
export function pontesDoArtigo(catalogo, d) {
  const pontes = [];
  for (const mapa of catalogo.mapas ?? []) {
    const camadas = camadasDoMapa(mapa);
    for (const etapa of mapa.etapas) {
      for (const camada of camadas) {
        const proprias = referenciasDaCamada(etapa, camada.id);
        const refPropria = proprias.find((ref) => {
          const x = ref.id && catalogo.dispositivos.get(ref.id);
          return x && x.sigla === d.sigla && x.artigo === d.artigo;
        });
        if (!refPropria) continue;
        const outrasRefs = camadas
          .filter((outra) => outra.id !== camada.id)
          .flatMap((outra) => referenciasDaCamada(etapa, outra.id));
        const artigos = [];
        const vistos = new Set();
        for (const ref of outrasRefs) {
          const x = ref.id && catalogo.dispositivos.get(ref.id);
          if (!x) continue;
          const canonico = catalogo.artigo(x.sigla, x.artigo) ?? x;
          if (vistos.has(canonico.id)) continue;
          vistos.add(canonico.id);
          artigos.push(canonico);
        }
        pontes.push({
          mapa,
          etapa,
          sigla: camada.sigla ?? camada.rotulo,
          camadaId: camada.id,
          relacao: refPropria.relacao,
          alvo: refPropria.alvo,
          tensao: refPropria.tensao,
          artigos,
          pendentes: outrasRefs
            .filter((ref) => ref.pendente)
            .map((ref) => ref.ref),
        });
      }
    }
  }
  return pontes;
}

// Tensões normativas registradas para um artigo (ex.: `superado-por` em
// CC, art. 1.796 → CPC, art. 611), para exibição sóbria na margem da Lei.
export function tensoesDoArtigo(catalogo, d) {
  const resultado = [];
  for (const ponte of pontesDoArtigo(catalogo, d)) {
    if (!ponte.tensao && ponte.relacao !== "superado-por") continue;
    const alvo = ponte.alvo && catalogo.dispositivos.get(ponte.alvo);
    const rotulo =
      ponte.tensao ??
      rotulosDeRelacao.get(ponte.relacao) +
        (alvo ? " · " + alvo.sigla + " " + alvo.artigo : "");
    resultado.push({
      mapa: ponte.mapa,
      etapa: ponte.etapa,
      relacao: ponte.relacao ?? "superado-por",
      alvo,
      rotulo,
    });
  }
  return resultado;
}

// Notas editoriais das etapas do mapa em que o artigo aparece (R05), sem
// repetição: entram no "O que mexe neste artigo" com o selo "nota".
export function notasEditoriaisDoArtigo(catalogo, d) {
  const vistas = new Set();
  const notas = [];
  for (const { etapa } of pontesDoArtigo(catalogo, d)) {
    if (vistas.has(etapa.id)) continue;
    vistas.add(etapa.id);
    for (const nota of etapa.notas ?? [])
      notas.push({ ...nota, rotulo: rotulosDeNota.get(nota.natureza) });
  }
  return notas;
}

function referenciaDoDispositivoNoMapa(mapa, etapaPreferida, dispositivoId) {
  const camadas = camadasDoMapa(mapa);
  const buscarEm = (etapa) => {
    if (!etapa) return undefined;
    for (const camada of camadas) {
      const ref = referenciasDaCamada(etapa, camada.id).find(
        (r) => r.id === dispositivoId,
      );
      if (ref) return ref;
    }
    return undefined;
  };
  const naPreferida = buscarEm(etapaPreferida);
  if (naPreferida) return naPreferida;
  for (const etapa of mapa.etapas) {
    const achada = buscarEm(etapa);
    if (achada) return achada;
  }
  return undefined;
}

// Nós conceituais do mapa (Cérebro Conceitual, E05): resolve dispositivos
// reais, papéis, tensões, domínio FSRS e unidade vinculada. Em mapas v1 sem
// `conceitos`, deriva nós diretamente das etapas que têm dispositivos.
export function conceitosDoMapa(db, catalogo, mapa, now) {
  const camadas = camadasDoMapa(mapa);
  const fonte = mapa.conceitos?.length
    ? mapa.conceitos
    : mapa.etapas
        .map((etapa, i) => {
          const dispositivos = camadas
            .flatMap((c) => referenciasDaCamada(etapa, c.id))
            .map((r) => r.id)
            .filter(Boolean);
          const proxima = mapa.etapas[i + 1];
          return {
            id: etapa.id,
            titulo: etapa.titulo,
            resumo: etapa.orientacao,
            dispositivos,
            etapaId: etapa.id,
            ...(etapa.unidadeLigadaId
              ? { unidadeLigadaId: etapa.unidadeLigadaId }
              : {}),
            conexoes: proxima
              ? [
                  {
                    para: proxima.id,
                    rotulo: "segue para",
                    tipo: "procedimento",
                  },
                ]
              : [],
          };
        })
        .filter((c) => c.dispositivos.length);

  return fonte.map((conceito) => {
    const etapa = conceito.etapaId
      ? mapa.etapas.find((e) => e.id === conceito.etapaId)
      : undefined;
    const unidadeId = conceito.unidadeLigadaId ?? etapa?.unidadeLigadaId;
    const unidade = unidadeId
      ? catalogo.unidades.find((u) => u.id === unidadeId)
      : undefined;
    const itens = [];
    for (const id of conceito.dispositivos) {
      const d = catalogo.dispositivos.get(id);
      if (!d) continue;
      const canonico = catalogo.artigo(d.sigla, d.artigo) ?? d;
      const situacao = situacaoDoArtigo(
        db,
        catalogo.perguntasDoArtigo(canonico),
        canonico,
        now,
      );
      const ref = referenciaDoDispositivoNoMapa(mapa, etapa, id);
      const papelUnidade =
        !ref?.papel && unidade
          ? unidade.secoes
              .flatMap((s) => s.referencias)
              .find((r) => r.id === id)?.papel
          : undefined;
      itens.push({
        id,
        d,
        canonico,
        papel: ref?.papel ?? papelUnidade ?? "",
        ...(ref?.relacao ? { relacao: ref.relacao } : {}),
        ...(ref?.alvo ? { alvo: ref.alvo } : {}),
        ...(ref?.tensao ? { tensao: ref.tensao } : {}),
        ...situacao,
      });
    }
    const valores = itens.map((i) => i.dominio).filter((v) => v !== undefined);
    const dominio = valores.length
      ? valores.reduce((soma, v) => soma + v, 0) / valores.length
      : undefined;
    const diplomas = [...new Set(itens.map((i) => i.d.sigla))];
    return {
      conceito,
      etapa,
      unidade,
      itens,
      notas: etapa?.notas ?? [],
      dominio,
      diplomas,
      conexoes: conceito.conexoes ?? [],
    };
  });
}

// Conceitos do mapa em que um artigo aparece, para o painel do artigo e popover.
export function conceitosDoArtigo(catalogo, d) {
  const resultado = [];
  for (const mapa of catalogo.mapas ?? []) {
    for (const conceito of mapa.conceitos ?? []) {
      const contem = conceito.dispositivos.some((id) => {
        const x = catalogo.dispositivos.get(id);
        return x && x.sigla === d.sigla && x.artigo === d.artigo;
      });
      if (contem) resultado.push({ mapa, conceito });
    }
  }
  return resultado;
}

export { limiteDeDominio };
