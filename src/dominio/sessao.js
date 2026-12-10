import { avaliar, desfazerAvaliacao, vencidas } from "./revisao.js";
import { registrarConclusao } from "./conclusao.js";
import {
  avaliarCaso,
  casoDaChave,
  casosIntegrados,
  chaveDoCaso,
  ehCaso,
  estadoDoCaso,
} from "./revisao-casos.js";
import {
  avaliarArtigo,
  chaveDoArtigo,
  estadoDoArtigo,
} from "./revisao-artigos.js";
import {
  avaliarContraste,
  chaveDoContraste,
  contrasteDaChave,
  contrastesDoAcervo,
  ehContraste,
  estadoDoContrasteSalvo,
} from "./revisao-contrastes.js";

export const fila = (db, perguntas, now = new Date()) => {
  const ids = new Set(perguntas.map((p) => p.id));
  return vencidas(db.cards, now).filter((id) => ids.has(id));
};

// Na rodada de Revisar, um artigo entra pela chave do seu cartão
// (ID@versão do texto); uma pergunta, pelo seu ID, que não tem "@".
export const ehArtigo = (id) => id.includes("@");
export { ehCaso, ehContraste };

// Pergunta nova do capítulo lido (R04): ainda sem cartão e com todas as
// fontes num artigo já avaliado pela leitura (Entendi ou Preciso revisar).
// A primeira avaliação dela acontece em Revisar, depois dos itens vencidos;
// antes, acontecia no Recordar do capítulo. Fonte fora do acervo carregado
// deixa a pergunta de fora.
export function perguntasNovas(db, perguntas, dispositivos = []) {
  const lista = [...dispositivos];
  const porId = new Map(lista.map((d) => [d.id, d]));
  const artigo = (d) => d.sigla + "|" + d.artigo;
  const lidos = new Set(
    lista.filter((d) => estadoDoArtigo(db, d)).map((d) => artigo(d)),
  );
  return perguntas
    .filter(
      (p) =>
        !Object.hasOwn(db.cards, p.id) &&
        p.fontes?.length &&
        p.fontes.every(
          (id) => porId.has(id) && lidos.has(artigo(porId.get(id))),
        ),
    )
    .map((p) => p.id)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

// Fila do dia: perguntas, artigos, casos integrados e contrastes vencidos,
// pelo vencimento e depois pelo ID; em seguida, as perguntas novas do
// capítulo lido, pelo ID.
export function filaDeRevisao(
  db,
  perguntas,
  dispositivos = [],
  now = new Date(),
  casos = [],
  contrastes = [],
) {
  dispositivos = [...dispositivos];
  const itens = fila(db, perguntas, now).map((id) => [id, db.cards[id].dueAt]);
  for (const d of dispositivos) {
    const registro = estadoDoArtigo(db, d);
    if (registro && registro.card.dueAt <= now)
      itens.push([chaveDoArtigo(d), registro.card.dueAt]);
  }
  // O caso integrado tem cartão próprio, como o artigo (revisao-casos.js).
  for (const item of casos) {
    const registro = estadoDoCaso(db, item.caso);
    if (registro && registro.card.dueAt <= now)
      itens.push([chaveDoCaso(item.caso), registro.card.dueAt]);
  }
  // O exercício de Contraste também entra na fila FSRS (revisao-contrastes.js).
  for (const item of contrastes) {
    const registro = estadoDoContrasteSalvo(db, item.contraste);
    if (registro && registro.card.dueAt <= now)
      itens.push([chaveDoContraste(item.contraste), registro.card.dueAt]);
  }
  // A lei vem primeiro (R08, protótipo 3.0): os artigos para reler, depois o
  // que testa a leitura, cada grupo pela ordem de vencimento; por fim, as
  // perguntas novas do capítulo lido (R04).
  const grupo = ([id]) => (ehArtigo(id) ? 0 : 1);
  return [
    ...itens
      .sort(
        (a, b) =>
          grupo(a) - grupo(b) ||
          a[1] - b[1] ||
          (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0),
      )
      .map(([id]) => id),
    ...perguntasNovas(db, perguntas, dispositivos),
  ];
}

export function artigoDaChave(chave, dispositivos = []) {
  for (const d of dispositivos) if (chaveDoArtigo(d) === chave) return d;
}

export function posicaoSalva(itens, id) {
  return itens.findIndex((item) => item.id === id);
}

export function perguntaAtual(s) {
  return s.perguntaId ?? s.ids?.[s.i];
}

export function unidadeDaSessao(s, unidades) {
  if (!s) return;
  if (s.revisao && s.etapa === "recuperação" && s.versaoFormato === 2)
    return unidades.find((u) =>
      u.perguntas.some((p) => p.id === perguntaAtual(s)),
    );
  return unidades.find((u) => u.id === s.unidadeId);
}

function novaSessao(now) {
  return {
    id: globalThis.crypto.randomUUID(),
    iniciadaEm: now,
    atualizadaEm: now,
  };
}

// Percurso por seção (F13): cada seção tem a leitura e, em seguida, as
// suas perguntas; os casos vêm depois da última seção. Uma pergunta sem
// seção conhecida acompanha a última seção.
export function perguntasDaSecao(unidade, secaoId) {
  const secoes = new Set(unidade.secoes.map((secao) => secao.id));
  const ultima = unidade.secoes.at(-1)?.id === secaoId;
  return unidade.perguntas
    .filter((p) => p.secaoId === secaoId || (ultima && !secoes.has(p.secaoId)))
    .map((p) => p.id);
}

function perguntasPendentes(s, unidade, secaoId) {
  if (s.secoesRespondidas?.includes(secaoId)) return [];
  return perguntasDaSecao(unidade, secaoId);
}

function secaoCompleta(s, unidade, secao) {
  return (
    s.secoesConcluidas?.includes(secao.id) &&
    !perguntasPendentes(s, unidade, secao.id).length
  );
}

// Próxima seção incompleta: primeiro adiante, depois as que ficaram para trás.
export function secaoSeguinte(s, unidade) {
  const indice = posicaoSalva(unidade.secoes, s.secaoId);
  const incompleta = (secao) =>
    secao.id !== s.secaoId && !secaoCompleta(s, unidade, secao);
  return (
    unidade.secoes.slice(indice + 1).find(incompleta) ??
    unidade.secoes.slice(0, Math.max(indice, 0)).find(incompleta)
  );
}

// O que "continuar" faz na leitura: perguntas da seção, outra seção ou casos.
export function destinoDaLeitura(s, unidade) {
  if (perguntasPendentes(s, unidade, s.secaoId).length) return "perguntas";
  const seguinte = secaoSeguinte(s, unidade);
  if (!seguinte) return "aplicação";
  return posicaoSalva(unidade.secoes, seguinte.id) >
    posicaoSalva(unidade.secoes, s.secaoId)
    ? "seção"
    : "pendente";
}

function iniciarPerguntas(s, ids) {
  Object.assign(s, {
    etapa: "recuperação",
    ids,
    i: 0,
    perguntaId: ids[0],
    aberta: false,
  });
}

function irAplicacao(s, unidade) {
  for (const chave of ["ids", "i", "perguntaId"]) delete s[chave];
  s.aberta = false;
  s.etapa = "aplicação";
  s.casoId = unidade.casos[0].id;
}

// Depois das perguntas de uma seção, segue a primeira seção incompleta. Se
// ela já foi lida, vai direto às suas perguntas.
function seguirSecao(s, unidade) {
  const seguinte = secaoSeguinte(s, unidade);
  if (!seguinte) return irAplicacao(s, unidade);
  s.secaoId = seguinte.id;
  s.aberta = false;
  const pendentes = perguntasPendentes(s, unidade, seguinte.id);
  if (s.secoesConcluidas?.includes(seguinte.id) && pendentes.length)
    return iniciarPerguntas(s, pendentes);
  for (const chave of ["ids", "i", "perguntaId"]) delete s[chave];
  s.etapa = "leitura";
}

function avancarPergunta(s, unidade) {
  s.aberta = false;
  s.i += 1;
  s.perguntaId = s.ids[s.i];
  if (s.perguntaId !== undefined) return;
  delete s.perguntaId;
  if (s.revisao) {
    s.etapa = "conclusão";
    return;
  }
  if (s.percurso !== "secao") {
    s.etapa = "aplicação";
    s.casoId = unidade.casos[0].id;
    return;
  }
  const respondidas = (s.secoesRespondidas ??= []);
  if (!respondidas.includes(s.secaoId)) respondidas.push(s.secaoId);
  seguirSecao(s, unidade);
}

// Sessão aberta no percurso anterior (todas as leituras e depois todas as
// perguntas). Na leitura, basta marcar o percurso. Na recuperação, a rodada
// passa à seção da pergunta atual, na mesma posição; as seções cujas
// perguntas já foram avaliadas ficam respondidas. Cartões e histórico não
// mudam. Sem a pergunta atual na unidade, a sessão segue no percurso antigo.
export function migrarPercurso(s, unidade) {
  if (!s || s.revisao || s.percurso || s.unidadeId !== unidade?.id)
    return false;
  if (s.etapa === "recuperação") {
    const atual = perguntaAtual(s);
    const secaoId = unidade.secoes.find((secao) =>
      perguntasDaSecao(unidade, secao.id).includes(atual),
    )?.id;
    if (!secaoId) return false;
    const avaliadas = new Set(s.ids.slice(0, s.i));
    const daSecao = new Set(perguntasDaSecao(unidade, secaoId));
    const ids = s.ids.filter((id) => daSecao.has(id));
    s.secoesRespondidas = unidade.secoes
      .filter((secao) => {
        const lista = perguntasDaSecao(unidade, secao.id);
        return (
          secao.id !== secaoId &&
          lista.length &&
          lista.every((id) => avaliadas.has(id))
        );
      })
      .map((secao) => secao.id);
    Object.assign(s, { secaoId, ids, i: ids.indexOf(atual) });
  } else if (s.etapa !== "leitura") return false;
  s.percurso = "secao";
  return true;
}

export function migrarPercursos(db, unidades) {
  let mudou = false;
  for (const s of [db.sessao, db.pausa, ...(db.sessoesGuardadas ?? [])]) {
    const unidade = unidades.find((u) => u.id === s?.unidadeId);
    if (migrarPercurso(s, unidade)) mudou = true;
  }
  return mudou;
}

function registrarLeitura(s) {
  const concluidas = (s.secoesConcluidas ??= []);
  if (s.secaoId && !concluidas.includes(s.secaoId)) concluidas.push(s.secaoId);
}

function tentativa(s, unidade, itemId, now) {
  return {
    idEvento: globalThis.crypto.randomUUID(),
    sessaoId: s.id,
    unidadeId: unidade.id,
    revisaoEditorial: unidade.revisaoEditorial,
    data: now,
    revisao: !!s.revisao,
    ...(s.rascunhos && Object.hasOwn(s.rascunhos, itemId)
      ? { rascunho: s.rascunhos[itemId] }
      : {}),
  };
}

function itemDaEtapa(s) {
  if (s.etapa === "recuperação") return perguntaAtual(s);
  if (s.etapa === "leitura") return s.secaoId;
  if (s.etapa === "aplicação") return s.casoId;
}

export function progressoLeitura(s, unidade) {
  const salvas = new Set(s.secoesConcluidas);
  const concluidas = new Set(
    unidade.secoes
      .filter((secao) => salvas.has(secao.id))
      .map((secao) => secao.id),
  );
  return {
    concluidas,
    percentual: Math.floor((100 * concluidas.size) / unidade.secoes.length),
  };
}

function secaoAnteriorPendente(s, unidade) {
  const indice = posicaoSalva(unidade.secoes, s.secaoId);
  return unidade.secoes.find(
    (secao, i) => i < indice && !s.secoesConcluidas?.includes(secao.id),
  );
}

function secaoLiberada(s, unidade, secao) {
  return s.percurso === "secao"
    ? secaoCompleta(s, unidade, secao)
    : Boolean(s.secoesConcluidas?.includes(secao.id));
}

// Trilha guiada (D19): ficam abertas a seção atual, as já concluídas e a
// primeira ainda pendente; as seguintes esperam a ordem. A preferência fica no
// aparelho e vale só para as seções da unidade: `agir` aceita qualquer seção
// (modo livre), e a interface decide quando exibir o aviso de bloqueio.
export function secaoNaTrilha(s, unidade, secaoId) {
  const indice = posicaoSalva(unidade.secoes, secaoId);
  if (indice < 0) return false;
  const alvo = unidade.secoes[indice];
  if (secaoId === s.secaoId || secaoLiberada(s, unidade, alvo)) return true;
  const primeira = unidade.secoes.findIndex(
    (secao) => !secaoLiberada(s, unidade, secao),
  );
  return primeira < 0 || indice <= primeira;
}

// Primeira seção pendente: é para onde a trilha guiada aponta.
export function secaoPendenteDaTrilha(s, unidade) {
  return unidade.secoes.find((secao) => !secaoLiberada(s, unidade, secao));
}

// "Rever seção" (D21): reset explícito da seção atual. Na recuperação, volta à
// leitura da mesma seção; na leitura de seção já respondida, reabre as perguntas
// do início. Cartões, notas e histórico ficam intactos (perguntas já avaliadas
// entram como consulta, preservando o agendamento FSRS).
function reverSecao(s, unidade) {
  if (s.revisao || s.percurso !== "secao" || !s.secaoId || !unidade)
    return false;
  const perguntas = perguntasDaSecao(unidade, s.secaoId);
  if (s.etapa === "leitura") {
    if (!s.secoesRespondidas?.includes(s.secaoId) || !perguntas.length)
      return false;
    s.secoesRespondidas = s.secoesRespondidas.filter((id) => id !== s.secaoId);
    if (s.rascunhos) for (const id of perguntas) delete s.rascunhos[id];
    registrarLeitura(s);
    iniciarPerguntas(s, perguntas);
    return true;
  }
  if (s.etapa === "recuperação") {
    if (s.rascunhos) for (const id of perguntas) delete s.rascunhos[id];
    if (s.secoesRespondidas?.includes(s.secaoId))
      s.secoesRespondidas = s.secoesRespondidas.filter(
        (id) => id !== s.secaoId,
      );
    for (const chave of ["ids", "i", "perguntaId"]) delete s[chave];
    s.aberta = false;
    s.etapa = "leitura";
    return true;
  }
  return false;
}

function leitura(s, a, unidade) {
  const indice = posicaoSalva(unidade.secoes, s.secaoId);
  if (indice < 0) {
    if (a !== "pular-indisponivel") return false;
    s.secaoId = (
      unidade.secoes.find((secao) => !s.secoesConcluidas?.includes(secao.id)) ??
      unidade.secoes[0]
    ).id;
    return true;
  }
  if (a === "rever-secao") return reverSecao(s, unidade);
  if (a.startsWith("ir-secao/")) {
    const id = a.slice("ir-secao/".length);
    if (id === s.secaoId || !unidade.secoes.some((secao) => secao.id === id))
      return false;
    s.secaoId = id;
    return true;
  }
  if (a === "secao-anterior" && indice > 0) {
    s.secaoId = unidade.secoes[indice - 1].id;
    return true;
  }
  if (a !== "proxima-secao" && a !== "perguntas") return false;
  if (s.percurso !== "secao") return leituraAntiga(s, a, unidade, indice);
  registrarLeitura(s);
  const pendentes = perguntasPendentes(s, unidade, s.secaoId);
  if (pendentes.length) iniciarPerguntas(s, pendentes);
  else seguirSecao(s, unidade);
  return true;
}

// Percurso anterior à F13, para a sessão que não pôde ser convertida.
function leituraAntiga(s, a, unidade, indice) {
  const proxima = unidade.secoes[indice + 1];
  if (a === "proxima-secao") {
    const destino = proxima ?? secaoAnteriorPendente(s, unidade);
    if (!destino) return false;
    registrarLeitura(s);
    s.secaoId = destino.id;
    return true;
  }
  if (proxima || secaoAnteriorPendente(s, unidade)) return false;
  registrarLeitura(s);
  iniciarPerguntas(
    s,
    unidade.perguntas.map((p) => p.id),
  );
  return true;
}

function revelar(s) {
  if (s.aberta) return false;
  s.aberta = true;
  return true;
}

async function recuperacao(db, s, a, unidade, perguntasAtivas, itemId, now) {
  if (s.ids?.[s.i] !== itemId || perguntaAtual(s) !== itemId) return false;
  const ativo = perguntasAtivas.some((p) => p.id === itemId);
  const anterior = Object.hasOwn(db.cards, itemId) ? db.cards[itemId] : null;
  if (!ativo || !unidade?.perguntas.some((p) => p.id === itemId)) {
    if (
      a !== "pular-indisponivel" ||
      (!s.revisao && !unidade) ||
      (s.revisao && !s.unidadeId && ativo)
    )
      return false;
    avancarPergunta(s, unidade);
    return true;
  }
  // Sem cartão, a pergunta está na rodada como nova do capítulo lido: a nota
  // cria o cartão. Com cartão ainda não vencido, já foi avaliada em outro lugar.
  if (s.revisao && anterior && anterior.dueAt > now) {
    if (a === "pular-indisponivel") {
      avancarPergunta(s, unidade);
      return true;
    }
    if (a !== "abrir") return false;
  }
  if (a === "abrir") return revelar(s);
  if (!s.aberta) return false;
  if (!s.revisao && anterior) {
    if (a !== "continuar-consulta") return false;
    avancarPergunta(s, unidade);
    return true;
  }
  if (!["1", "2", "3", "4"].includes(a)) return false;
  const resultado = await avaliar(anterior, Number(a), now);
  if (
    db.sessao !== s ||
    !s.aberta ||
    perguntaAtual(s) !== itemId ||
    (db.cards[itemId] ?? null) !== anterior
  )
    return false;
  const evento = {
    ...tentativa(s, unidade, itemId, now),
    id: itemId,
    perguntaId: itemId,
    registro: resultado.revlog,
    motor: resultado.motor,
  };
  db.cards[itemId] = resultado.card;
  db.historico.push(evento);
  avancarPergunta(s, unidade);
  return true;
}

// Artigo na rodada: tentar lembrar, revelar a letra e escolher entre
// "Entendi" e "Preciso revisar". Avaliado em outra tela ou fora do acervo,
// o artigo pode ser pulado sem nova avaliação.
async function revisaoDeArtigo(db, s, a, dispositivos, itemId, now) {
  const chave = perguntaAtual(s);
  if (s.ids?.[s.i] !== itemId || chave !== itemId) return false;
  const d = artigoDaChave(chave, dispositivos);
  const registro = d && estadoDoArtigo(db, d);
  const vencido = registro && registro.card.dueAt <= now;
  if (a === "pular-indisponivel") {
    if (vencido) return false;
    avancarPergunta(s);
    return true;
  }
  if (!vencido) return false;
  if (a === "abrir") return revelar(s);
  const escolha = { entendi: "entendi", "preciso-revisar": "revisar" }[a];
  if (!s.aberta || !escolha) return false;
  if (!(await avaliarArtigo(db, d, escolha, now))) return false;
  if (db.sessao !== s || perguntaAtual(s) !== chave) return false;
  avancarPergunta(s);
  return true;
}

// Caso integrado na rodada: tentar resolver, revelar a solução com o
// fundamento de cada diploma e escolher entre acerto e erro.
async function revisaoDeCaso(db, s, a, casos, itemId, now) {
  const chave = perguntaAtual(s);
  if (s.ids?.[s.i] !== itemId || chave !== itemId) return false;
  const item = casoDaChave(chave, { mapas: casos });
  const registro = item && estadoDoCaso(db, item.caso);
  const vencido = registro && registro.card.dueAt <= now;
  if (a === "pular-indisponivel") {
    if (vencido) return false;
    avancarPergunta(s);
    return true;
  }
  if (!vencido) return false;
  if (a === "abrir") return revelar(s);
  const escolha = { "caso-acerto": "acertei", "caso-erro": "errei" }[a];
  if (!s.aberta || !escolha) return false;
  if (!(await avaliarCaso(db, item, escolha, now, s.id))) return false;
  if (db.sessao !== s || perguntaAtual(s) !== chave) return false;
  avancarPergunta(s);
  return true;
}

// Contraste na rodada: tentar prever a diferença entre as hipóteses, revelar a
// comparação com os fundamentos e escolher entre acerto e erro.
async function revisaoDeContraste(db, s, a, mapas, itemId, now) {
  const chave = perguntaAtual(s);
  if (s.ids?.[s.i] !== itemId || chave !== itemId) return false;
  const item = contrasteDaChave(chave, { mapas });
  const registro = item && estadoDoContrasteSalvo(db, item.contraste);
  const vencido = registro && registro.card.dueAt <= now;
  if (a === "pular-indisponivel") {
    if (vencido) return false;
    avancarPergunta(s);
    return true;
  }
  if (!vencido) return false;
  if (a === "abrir") return revelar(s);
  const escolha = { "contraste-acerto": "acertei", "contraste-erro": "errei" }[
    a
  ];
  if (!s.aberta || !escolha) return false;
  if (!(await avaliarContraste(db, item, escolha, now, s.id))) return false;
  if (db.sessao !== s || perguntaAtual(s) !== chave) return false;
  avancarPergunta(s);
  return true;
}

// A migração identifica assim as sessões que só guardavam o cursor linear.
export function percursoLinearLegado(s) {
  return s.id?.startsWith("legado.") === true;
}

export function casosPendentes(db, s, unidade) {
  const respondidos = new Set(
    db.casos
      .filter((evento) => evento.sessaoId === s.id)
      .map((evento) => evento.casoId),
  );
  const inicio = percursoLinearLegado(s)
    ? posicaoSalva(unidade.casos, s.casoId)
    : 0;
  return unidade.casos.filter(
    (caso, i) => i >= inicio && !respondidos.has(caso.id),
  );
}

// O evento que um caso resolvido deixa em `db.casos`: o da aplicação guiada e o
// do capítulo (E17) só diferem na base, que na sessão traz o `sessaoId`.
function eventoDeCaso(base, caso, acerto) {
  return {
    ...base,
    casoId: caso.id,
    acerto,
    fundamentacaoEsperada: globalThis.structuredClone(caso.quesitos),
  };
}

// Caso de unidade resolvido pelo capítulo (E17): o mesmo evento da aplicação,
// sem sessão. Sem `sessaoId`, não entra nos casos respondidos de nenhuma sessão
// nem conta como conclusão de unidade, e a sessão aberta segue como estava.
export function registrarCasoAvulso(db, unidade, caso, acerto, now) {
  db.casos.push(
    eventoDeCaso(
      {
        idEvento: globalThis.crypto.randomUUID(),
        unidadeId: unidade.id,
        revisaoEditorial: unidade.revisaoEditorial,
        data: now,
        revisao: false,
      },
      caso,
      acerto,
    ),
  );
}

function aplicacao(db, s, a, unidade, now) {
  const pendentes = casosPendentes(db, s, unidade);
  const indice = posicaoSalva(pendentes, s.casoId);
  if (indice < 0) {
    if (a !== "pular-indisponivel") return false;
    s.aberta = false;
    if (pendentes.length) s.casoId = pendentes[0].id;
    else s.etapa = "conclusão";
    return true;
  }
  if (a.startsWith("ir-caso/")) {
    if (percursoLinearLegado(s)) return false;
    const id = a.slice("ir-caso/".length);
    if (id === s.casoId || !pendentes.some((caso) => caso.id === id))
      return false;
    s.casoId = id;
    s.aberta = false;
    return true;
  }
  if (a === "abrir") return revelar(s);
  if (!s.aberta || (a !== "acerto" && a !== "erro")) return false;
  const caso = pendentes[indice];
  db.casos.push(
    eventoDeCaso(tentativa(s, unidade, caso.id, now), caso, a === "acerto"),
  );
  s.aberta = false;
  const proximo =
    pendentes[indice + 1] ?? pendentes.find((c) => c.id !== caso.id);
  if (proximo) s.casoId = proximo.id;
  else {
    s.resultado =
      a === "acerto"
        ? "Último caso resolvido corretamente."
        : "Último caso a rever.";
    s.etapa = "conclusão";
  }
  return true;
}

export async function agir(
  db,
  a,
  unidade,
  perguntasAtivas,
  now = new Date(),
  itemId,
  dispositivos = [],
  mapas = [],
) {
  if (typeof a !== "string") return false;
  if (["Hoje", "Lei", "Revisar", "Progresso"].includes(a)) return a;
  if (a === "voltar") return db.sessao ? undefined : "Hoje";

  if (a === "ler") {
    if (!unidade || db.sessao?.revisao) return "Lei";
    if (db.sessao?.unidadeId === unidade.id) return;
    const guardadas = (db.sessoesGuardadas ??= []);
    if (db.sessao) guardadas.push(db.sessao);
    db.sessao = guardadas.find((s) => s.unidadeId === unidade.id) ?? {
      ...novaSessao(now),
      unidadeId: unidade.id,
      revisaoEditorial: unidade.revisaoEditorial,
      etapa: "leitura",
      percurso: "secao",
      secaoId: unidade.secoes[0].id,
    };
    db.sessoesGuardadas = guardadas.filter((s) => s !== db.sessao);
    return;
  }

  if (a === "revisar" || a.startsWith("iniciar-revisao/")) {
    if (db.sessao?.revisao) return;
    const ids = filaDeRevisao(
      db,
      perguntasAtivas,
      dispositivos,
      now,
      casosIntegrados({ mapas }),
      contrastesDoAcervo({ mapas }),
    );
    if (!ids.length) return "Revisar";
    if (a.startsWith("iniciar-revisao/")) {
      const alvo = a.slice("iniciar-revisao/".length);
      const pos = ids.indexOf(alvo);
      if (pos > 0) {
        ids.splice(pos, 1);
        ids.unshift(alvo);
      }
    }
    db.pausa = db.sessao;
    db.sessao = {
      ...novaSessao(now),
      versaoFormato: 2,
      etapa: "recuperação",
      revisao: true,
      ids,
      i: 0,
      perguntaId: ids[0],
    };
    return;
  }

  const s = db.sessao;
  if (!s) return false;
  if (a === "fim" && s.etapa === "conclusão") {
    registrarConclusao(db, s, unidade);
    db.sessao = s.revisao ? db.pausa : null;
    db.pausa = null;
    return "Hoje";
  }

  // A ação carrega o ID da tela que a originou. Um clique atrasado não
  // deve responder ao novo item, mesmo que as duas telas usem o mesmo botão.
  const esperado = itemDaEtapa(s);
  if (
    !itemId ||
    itemId !== (esperado ?? (a === "pular-indisponivel" ? s.id : undefined))
  )
    return false;
  if (unidade && s.unidadeId && unidade.id !== s.unidadeId) return false;

  let mudou;
  switch (s.etapa) {
    case "leitura":
      mudou = unidade && leitura(s, a, unidade);
      break;
    case "recuperação":
      if (a === "rever-secao") {
        mudou = reverSecao(s, unidade);
        break;
      }
      if (s.revisao && a.startsWith("ir-revisao/")) {
        const destinoId = a.slice("ir-revisao/".length);
        const k = s.ids.indexOf(destinoId);
        if (k > s.i) {
          // Move o item escolhido para s.i mantendo feitos (0..s.i-1) e fila fixa.
          s.ids.splice(k, 1);
          s.ids.splice(s.i, 0, destinoId);
          s.perguntaId = destinoId;
          s.aberta = false;
          mudou = true;
        } else {
          mudou = false;
        }
        break;
      }
      if (s.revisao && ehCaso(itemId)) {
        mudou = await revisaoDeCaso(db, s, a, mapas, itemId, now);
        break;
      }
      if (s.revisao && ehContraste(itemId)) {
        mudou = await revisaoDeContraste(db, s, a, mapas, itemId, now);
        break;
      }
      if (s.revisao && typeof itemId === "string" && ehArtigo(itemId)) {
        mudou = await revisaoDeArtigo(db, s, a, dispositivos, itemId, now);
        break;
      }
      mudou = await recuperacao(
        db,
        s,
        a,
        unidade,
        perguntasAtivas,
        itemId,
        now,
      );
      break;
    case "aplicação":
      mudou = unidade && aplicacao(db, s, a, unidade, now);
      break;
  }
  if (!mudou) return false;
  s.atualizadaEm = now;
  if (
    !s.revisao &&
    (a === "pular-indisponivel" ||
      s.revisaoEditorial !== unidade?.revisaoEditorial)
  )
    s.percursoAlterado = true;
  if (s.etapa === "conclusão") registrarConclusao(db, s, unidade);
}

// Captura os metadados mínimos para desfazer a última avaliação em Revisar
// dentro da janela de 5 segundos usando o rollback nativo do ts-fsrs v6 (E07, V09).
export function prepararDesfazerRevisao(dbAntes, dbDepois, acao, itemId) {
  const sAntes = dbAntes?.sessao;
  const sDepois = dbDepois?.sessao;
  if (
    !sAntes?.revisao ||
    sAntes.etapa !== "recuperação" ||
    !sDepois?.revisao ||
    sDepois.id !== sAntes.id ||
    !itemId
  )
    return null;
  const indiceAnterior = sAntes.i;
  if (
    ["1", "2", "3", "4"].includes(acao) &&
    !ehArtigo(itemId) &&
    !ehCaso(itemId) &&
    !ehContraste(itemId)
  ) {
    const ultimo = dbDepois.historico.at(-1);
    if (
      !ultimo ||
      ultimo.sessaoId !== sAntes.id ||
      (ultimo.perguntaId ?? ultimo.id) !== itemId ||
      dbDepois.historico.length !== dbAntes.historico.length + 1
    )
      return null;
    return {
      tipo: "pergunta",
      sessaoId: sAntes.id,
      itemId,
      indiceAnterior,
      eventoId: ultimo.idEvento,
    };
  }
  if (["entendi", "preciso-revisar"].includes(acao) && ehArtigo(itemId)) {
    const antes = dbAntes.revisoesArtigos?.[itemId];
    const depois = dbDepois.revisoesArtigos?.[itemId];
    if (
      !antes ||
      !depois ||
      depois.historico.length !== antes.historico.length + 1
    )
      return null;
    return {
      tipo: "artigo",
      sessaoId: sAntes.id,
      itemId,
      indiceAnterior,
      anteriorEscolha: antes.escolha,
      anteriorBase: globalThis.structuredClone(antes.base),
      totalHistorico: depois.historico.length,
    };
  }
  if (["caso-acerto", "caso-erro"].includes(acao) && ehCaso(itemId)) {
    const antes = dbAntes.revisoesCasos?.[itemId];
    const depois = dbDepois.revisoesCasos?.[itemId];
    if (
      !antes ||
      !depois ||
      depois.historico.length !== antes.historico.length + 1
    )
      return null;
    const eventoCaso =
      dbDepois.casos.length === dbAntes.casos.length + 1
        ? dbDepois.casos.at(-1)?.idEvento
        : undefined;
    return {
      tipo: "caso",
      sessaoId: sAntes.id,
      itemId,
      indiceAnterior,
      anteriorEscolha: antes.escolha,
      anteriorBase: globalThis.structuredClone(antes.base),
      totalHistorico: depois.historico.length,
      eventoCasoId: eventoCaso,
    };
  }
  if (
    ["contraste-acerto", "contraste-erro"].includes(acao) &&
    ehContraste(itemId)
  ) {
    const antes = dbAntes.revisoesContrastes?.[itemId];
    const depois = dbDepois.revisoesContrastes?.[itemId];
    if (
      !antes ||
      !depois ||
      depois.historico.length !== antes.historico.length + 1
    )
      return null;
    return {
      tipo: "contraste",
      sessaoId: sAntes.id,
      itemId,
      indiceAnterior,
      anteriorEscolha: antes.escolha,
      anteriorBase: globalThis.structuredClone(antes.base),
      totalHistorico: depois.historico.length,
    };
  }
  return null;
}

// Reverte exatamente a última avaliação da rodada de Revisar: cartão via
// motor.rollback, evento removido do histórico e posição restaurada na rodada.
export function desfazerUltimaAvaliacao(db, token, now = new Date()) {
  const s = db?.sessao;
  if (
    !token ||
    !s?.revisao ||
    s.id !== token.sessaoId ||
    typeof token.indiceAnterior !== "number" ||
    s.ids?.[token.indiceAnterior] !== token.itemId
  )
    return false;
  if (token.tipo === "pergunta") {
    const ultimo = db.historico.at(-1);
    const cardAtual = db.cards?.[token.itemId];
    if (
      !ultimo ||
      !cardAtual ||
      ultimo.idEvento !== token.eventoId ||
      (ultimo.perguntaId ?? ultimo.id) !== token.itemId
    )
      return false;
    const anterior = desfazerAvaliacao(cardAtual, ultimo.registro);
    if (!anterior) return false;
    db.cards[token.itemId] = anterior;
    db.historico.pop();
  } else {
    const mapa =
      token.tipo === "artigo"
        ? db.revisoesArtigos
        : token.tipo === "caso"
          ? db.revisoesCasos
          : token.tipo === "contraste"
            ? db.revisoesContrastes
            : null;
    const reg = mapa?.[token.itemId];
    if (!reg || reg.historico?.length !== token.totalHistorico) return false;
    const ultimo = reg.historico.at(-1);
    const anterior = desfazerAvaliacao(reg.card, ultimo?.registro);
    if (!anterior) return false;
    reg.card = anterior;
    reg.escolha = token.anteriorEscolha;
    reg.base = globalThis.structuredClone(token.anteriorBase);
    reg.historico.pop();
    if (
      token.tipo === "caso" &&
      token.eventoCasoId &&
      db.casos.at(-1)?.idEvento === token.eventoCasoId
    )
      db.casos.pop();
  }
  s.etapa = "recuperação";
  s.i = token.indiceAnterior;
  s.perguntaId = s.ids[token.indiceAnterior];
  s.aberta = true;
  s.atualizadaEm = now;
  return true;
}
