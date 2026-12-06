import { limiteDeDominio, situacaoDoArtigo } from "./lei.js";
import { estadoDoCaso } from "./revisao-casos.js";

// Mapa do instituto (F15): etapas do problema com o direito material de um
// lado e o processual do outro. Tudo aqui é derivado do mapa do acervo e do
// histórico do estudante; nada é gravado.

const lados = [
  ["cc", "CC"],
  ["cpc", "CPC"],
];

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
]);

function ladoDaEtapa(db, catalogo, referencias, now) {
  const itens = referencias.map((ref) => {
    if (!ref.id) return { ref: ref.ref, pendente: true };
    const d = catalogo.dispositivos.get(ref.id);
    if (!d) return { ref: ref.id, pendente: true };
    const canonico = catalogo.artigo(d.sigla, d.artigo) ?? d;
    const situacao = situacaoDoArtigo(
      db,
      catalogo.perguntasDoArtigo(canonico),
      canonico,
      now,
    );
    return { ref: d.ref, d, canonico, papel: ref.papel, ...situacao };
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

// Uma etapa fica integrada quando há domínio medido nos dois lados.
export function etapasDoMapa(db, catalogo, mapa, now = new Date()) {
  return mapa.etapas.map((etapa, i) => {
    const cc = ladoDaEtapa(db, catalogo, etapa.cc, now);
    const cpc = ladoDaEtapa(db, catalogo, etapa.cpc, now);
    const medidos = [cc, cpc].filter((l) => l.dominio !== undefined).length;
    return {
      etapa,
      n: i + 1,
      cc,
      cpc,
      situacao: medidos === 2 ? "integrada" : medidos ? "parcial" : "nova",
      notas: etapa.notas ?? [],
    };
  });
}

export const rotulosDeSituacaoDaEtapa = new Map([
  ["nova", "Não iniciada"],
  ["parcial", "Um lado estudado"],
  ["integrada", "Integrada"],
]);

// Etapa a reforçar: a de menor domínio entre as que já têm algum lado medido.
// Um lado sem medida pesa como zero, porque é o que falta integrar.
export function etapaFraca(etapas) {
  let melhor;
  for (const e of etapas) {
    if (e.situacao === "nova") continue;
    const pontos = Math.min(e.cc.dominio ?? 0, e.cpc.dominio ?? 0);
    if (!melhor || pontos < melhor.pontos) melhor = { e, pontos };
  }
  if (!melhor) return;
  const { e } = melhor;
  const fraco =
    (e.cc.dominio ?? 0) <= (e.cpc.dominio ?? 0) ? lados[0] : lados[1];
  return { etapa: e, lado: fraco[1], dominio: melhor.pontos };
}

export function integracao(etapas) {
  return {
    integradas: etapas.filter((e) => e.situacao === "integrada").length,
    total: etapas.length,
  };
}

// Etapa sugerida no modo Consulta livre (D19): prioriza a etapa já iniciada
// com menor domínio; sem medidas ainda, aponta a primeira não integrada com
// dispositivos cadastrados (ou a primeira pendente). Nunca bloqueia as demais.
export function etapaSugerida(etapas) {
  const fraca = etapaFraca(etapas);
  if (fraca) return fraca.etapa;
  return (
    etapas.find(
      (e) => e.situacao !== "integrada" && e.cc.cadastrados + e.cpc.cadastrados,
    ) ?? etapas.find((e) => e.situacao !== "integrada")
  );
}

// Vínculo explícito por ID canônico (D21): resolve exatamente a unidade ligada
// à etapa, nunca a unidade em foco por acaso.
export function unidadeLigadaDaEtapa(etapa, catalogo) {
  if (!etapa?.unidadeLigadaId) return undefined;
  return catalogo.unidades.find((u) => u.id === etapa.unidadeLigadaId);
}

// Estado de um exercício de Contraste (D22), isolado por contrasteId e
// hipoteseId. Abrir ou alternar hipóteses nunca conclui nada silenciosamente.
export function estadoDoContraste(estado = {}, contraste) {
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
    jaConcluido: Boolean(salvo?.jaConcluido) || todasConferidas,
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
// revisoesCasos (preservado após revisão) e cada contraste por contrasteId.
export function praticasDoMapa(db, mapa, contrastesEstado = {}) {
  const casosConcluidos = mapa.casos.filter((c) =>
    Boolean(estadoDoCaso(db, c)),
  ).length;
  const contrastes = mapa.contrastes ?? [];
  const contrastesConcluidos = contrastes.filter(
    (c) => estadoDoContraste(contrastesEstado, c).jaConcluido,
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

// Pontes de um artigo: etapas em que ele aparece e os artigos do outro
// diploma que a etapa liga a ele. Serve à marca na margem e ao painel.
export function pontesDoArtigo(catalogo, d) {
  const pontes = [];
  for (const mapa of catalogo.mapas ?? []) {
    for (const etapa of mapa.etapas) {
      for (const [chave, sigla] of lados) {
        const proprio = etapa[chave].some((ref) => {
          const x = ref.id && catalogo.dispositivos.get(ref.id);
          return x && x.sigla === d.sigla && x.artigo === d.artigo;
        });
        if (!proprio) continue;
        const outro = etapa[chave === "cc" ? "cpc" : "cc"];
        const artigos = outro
          .map((ref) => ref.id && catalogo.dispositivos.get(ref.id))
          .filter(Boolean)
          .map((x) => catalogo.artigo(x.sigla, x.artigo) ?? x);
        pontes.push({
          mapa,
          etapa,
          sigla,
          artigos,
          pendentes: outro.filter((ref) => ref.pendente).map((ref) => ref.ref),
        });
      }
    }
  }
  return pontes;
}

export { limiteDeDominio };
