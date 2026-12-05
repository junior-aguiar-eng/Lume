import { perguntasDaSecao } from "./sessao.js";
function contempla(itens, ids) {
  return itens.every(({ id }) => ids.has(id));
}

function sessaoCompativel(db, s, unidade) {
  if (
    !unidade ||
    s.revisao ||
    s.etapa !== "conclusão" ||
    s.percursoAlterado ||
    s.unidadeId !== unidade.id ||
    !Number.isSafeInteger(s.revisaoEditorial) ||
    s.revisaoEditorial !== unidade.revisaoEditorial ||
    (s.percurso !== "secao" && (!s.ids || s.i !== s.ids.length))
  )
    return false;
  const casos = db.casos.filter(
    (e) =>
      e.sessaoId === s.id &&
      e.unidadeId === unidade.id &&
      e.revisaoEditorial === s.revisaoEditorial,
  );
  return (
    contempla(unidade.secoes, new Set(s.secoesConcluidas)) &&
    // No percurso por seção, cada seção com perguntas teve a sua rodada.
    (s.percurso === "secao"
      ? contempla(
          unidade.secoes.filter(
            (secao) => perguntasDaSecao(unidade, secao.id).length,
          ),
          new Set(s.secoesRespondidas),
        )
      : contempla(unidade.perguntas, new Set(s.ids))) &&
    unidade.perguntas.every((p) => Object.hasOwn(db.cards, p.id)) &&
    contempla(unidade.casos, new Set(casos.map((c) => c.casoId)))
  );
}

export function registrarConclusao(db, s, unidade) {
  if (s.revisao || s.etapa !== "conclusão" || !s.unidadeId) return;
  const conclusoes = (db.conclusoes ??= []);
  if (conclusoes.some((c) => c.sessaoId === s.id)) return;
  // Em uma sessão antiga a data da conclusão pode ser desconhecida. O instante
  // de abrir ou fechar o resumo não corresponde ao instante de concluir.
  conclusoes.push({
    sessaoId: s.id,
    unidadeId: s.unidadeId,
    revisaoEditorial: sessaoCompativel(db, s, unidade)
      ? s.revisaoEditorial
      : null,
    ...(s.atualizadaEm && { data: s.atualizadaEm }),
  });
}

export function unidadesConcluidas(db, unidades) {
  const concluidas = new Set();
  const disponiveis = new Map(unidades.map((u) => [u.id, u]));
  const conhecidas = new Set();
  for (const c of db.conclusoes ?? []) {
    conhecidas.add(c.sessaoId);
    if (
      Number.isSafeInteger(c.revisaoEditorial) &&
      disponiveis.get(c.unidadeId)?.revisaoEditorial === c.revisaoEditorial
    )
      concluidas.add(c.unidadeId);
  }
  for (const s of [db.sessao, db.pausa, ...(db.sessoesGuardadas ?? [])]) {
    if (!s || conhecidas.has(s.id)) continue;
    conhecidas.add(s.id);
    if (sessaoCompativel(db, s, disponiveis.get(s.unidadeId)))
      concluidas.add(s.unidadeId);
  }
  // A F07 descartava a sessão ao fechar o resumo. Nessas versões, chegar à
  // aplicação exigia atravessar a leitura e a recuperação. Só reconstruímos um
  // ciclo fechado quando todos os itens têm eventos próprios da mesma sessão.
  if (concluidas.size === disponiveis.size) return concluidas;
  const antigas = new Map();
  function registrarAntigo(e, grupo, id) {
    if (!e.sessaoId || conhecidas.has(e.sessaoId)) return;
    const u = disponiveis.get(e.unidadeId);
    let percurso = antigas.get(e.sessaoId);
    if (percurso === null) return;
    if (
      !u ||
      !e.idEvento ||
      e.revisao !== false ||
      e.revisaoEditorial !== u.revisaoEditorial ||
      (percurso && percurso.unidade !== u)
    ) {
      antigas.set(e.sessaoId, null);
      return;
    }
    if (!percurso) {
      percurso = { unidade: u, perguntas: new Set(), casos: new Set() };
      antigas.set(e.sessaoId, percurso);
    }
    percurso[grupo].add(id);
  }
  for (const e of db.historico) {
    if (
      [1, 2, 3, 4].includes(e.registro?.rating) &&
      e.registro.lastReviewAt === null
    )
      registrarAntigo(e, "perguntas", e.perguntaId);
  }
  for (const e of db.casos) {
    if (typeof e.acerto === "boolean") registrarAntigo(e, "casos", e.casoId);
  }
  for (const p of antigas.values()) {
    if (
      p &&
      contempla(p.unidade.perguntas, p.perguntas) &&
      contempla(p.unidade.casos, p.casos)
    )
      concluidas.add(p.unidade.id);
  }
  return concluidas;
}
