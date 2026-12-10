import { chaveDoArtigo, notasDoArtigo } from "../dominio/revisao-artigos.js";
import { chaveDoCaso, notasDoCaso } from "../dominio/revisao-casos.js";
import {
  chaveDoContraste,
  notasDoContraste,
} from "../dominio/revisao-contrastes.js";
import { validarGrifos, validarNotasMarginais } from "../dominio/grifos.js";
import { motivoValido } from "../dominio/progresso.js";
import { esquemasFsrs } from "../dominio/revisao.js";

// Identidades da única unidade distribuída antes do catálogo da F02.
// O reconhecimento do legado independe de a unidade continuar disponível.
const amostra = "civil.sucessoes.credores";
const secaoDaAmostra = amostra + ".poderes";
const casoDaAmostra = amostra + ".daniel";

function exigir(condicao, campo) {
  if (!condicao) throw new Error("Progresso inválido em " + campo + ".");
}

function objeto(valor, campo) {
  exigir(
    valor !== null &&
      typeof valor === "object" &&
      [Object.prototype, null].includes(Object.getPrototypeOf(valor)),
    campo,
  );
}

function id(valor, campo) {
  exigir(typeof valor === "string" && valor.trim().length > 0, campo);
}

const chavesReservadas = new Set([
  "__proto__",
  ...Object.getOwnPropertyNames(Object.prototype),
]);

function chaveSegura(valor, campo) {
  id(valor, campo);
  exigir(!chavesReservadas.has(valor), campo);
}

function lista(valor, campo) {
  exigir(Array.isArray(valor), campo);
  return valor;
}

// Só instantes absolutos são portáveis entre os navegadores. Date.parse pode
// aceitar e normalizar dias inexistentes, como 30 de fevereiro.
function instante(registro, chave, campo, migrar) {
  let valor = registro[chave];
  const local = campo + "." + chave;
  if (migrar && typeof valor === "string") {
    exigir(
      /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(
        valor,
      ),
      local,
    );
    const dia = valor.slice(0, 10);
    const dataCivil = new Date(dia);
    exigir(
      Number.isFinite(+dataCivil) && dataCivil.toISOString().startsWith(dia),
      local,
    );
    valor = new Date(valor);
    registro[chave] = valor;
  }
  exigir(valor instanceof Date && Number.isFinite(valor.getTime()), local);
}

function datasFsrs(registro, campo, migrar) {
  instante(registro, "dueAt", campo, migrar);
  if (registro.lastReviewAt !== undefined && registro.lastReviewAt !== null)
    instante(registro, "lastReviewAt", campo, migrar);
}

function verificarSessao(s, campo, migrar) {
  objeto(s, campo);
  if (migrar && s.id === undefined) s.id = "legado." + campo;
  id(s.id, campo + ".id");
  exigir(
    ["leitura", "recuperação", "aplicação", "conclusão"].includes(s.etapa),
    campo + ".etapa",
  );
  if (s.versaoFormato !== undefined)
    exigir(s.versaoFormato === 2, campo + ".versaoFormato");
  if (s.revisao !== undefined)
    exigir(typeof s.revisao === "boolean", campo + ".revisao");
  if (s.aberta !== undefined)
    exigir(typeof s.aberta === "boolean", campo + ".aberta");
  if (s.percursoAlterado !== undefined)
    exigir(
      typeof s.percursoAlterado === "boolean",
      campo + ".percursoAlterado",
    );
  if (migrar && s.unidadeId === undefined && s.versaoFormato === undefined)
    s.unidadeId = amostra;
  if (!s.revisao || s.unidadeId !== undefined)
    id(s.unidadeId, campo + ".unidadeId");
  if (migrar && s.unidadeId === amostra) {
    if (s.etapa === "leitura" && s.secaoId === undefined)
      s.secaoId = secaoDaAmostra;
    if (s.etapa === "aplicação" && s.casoId === undefined)
      s.casoId = casoDaAmostra;
  }
  for (const chave of ["secaoId", "casoId"]) {
    if (s[chave] !== undefined) id(s[chave], campo + "." + chave);
  }
  if (s.revisao)
    exigir(["recuperação", "conclusão"].includes(s.etapa), campo + ".etapa");
  if (s.ids !== undefined) {
    lista(s.ids, campo + ".ids").forEach((valor, i) =>
      id(valor, campo + ".ids[" + i + "]"),
    );
    exigir(new Set(s.ids).size === s.ids.length, campo + ".ids");
    // Desde a F14/F16/E04, a rodada de Revisar inclui artigos (ID@versão),
    // casos (caso:ID:versão) e contrastes (contraste:ID:versão).
    s.ids.forEach((valor, i) => {
      if (valor.includes("@")) {
        exigir(s.revisao && chaveDeArtigo(valor), campo + ".ids[" + i + "]");
        return;
      }
      if (valor.includes(":"))
        exigir(
          s.revisao && (chaveDeCaso(valor) || chaveDeContraste(valor)),
          campo + ".ids[" + i + "]",
        );
    });
  }
  if (s.revisao) exigir(s.ids?.length, campo + ".ids");
  if (s.etapa === "recuperação") {
    exigir(s.ids?.length, campo + ".ids");
    if (migrar && s.perguntaId !== undefined) s.i = s.ids.indexOf(s.perguntaId);
    exigir(
      Number.isSafeInteger(s.i) && s.i >= 0 && s.i < s.ids.length,
      campo + ".i",
    );
    if (migrar) s.perguntaId = s.ids[s.i];
    exigir(s.perguntaId === s.ids[s.i], campo + ".perguntaId");
  }
  for (const chave of ["iniciadaEm", "atualizadaEm"]) {
    if (s[chave] !== undefined) instante(s, chave, campo, migrar);
  }
  if (s.rascunhos !== undefined) {
    objeto(s.rascunhos, campo + ".rascunhos");
    for (const [chave, valor] of Object.entries(s.rascunhos)) {
      chaveSegura(chave, campo + ".rascunhos." + chave);
      exigir(typeof valor === "string", campo + ".rascunhos." + chave);
    }
  }
  for (const chave of ["secoesConcluidas", "secoesRespondidas"])
    if (s[chave] !== undefined)
      lista(s[chave], campo + "." + chave).forEach((valor, i) =>
        id(valor, campo + "." + chave + "[" + i + "]"),
      );
  // Percurso por seção (F13): leitura e perguntas alternadas.
  if (s.percurso !== undefined)
    exigir(s.percurso === "secao" && !s.revisao, campo + ".percurso");
}

// Artigos, casos integrados e contrastes têm o mesmo formato de cartão com duas escolhas.
const chaveDeArtigo = (chave) => {
  const [idArtigo, versaoTexto] = chave.split("@");
  return chaveDoArtigo({ id: idArtigo, versaoTexto }) === chave;
};
const chaveDeCaso = (chave) => {
  const [prefixo, idCaso, versao] = chave.split(":");
  return prefixo === "caso" && chaveDoCaso({ id: idCaso, versao }) === chave;
};
const chaveDeContraste = (chave) => {
  const [prefixo, idContraste, versao] = chave.split(":");
  return (
    prefixo === "contraste" &&
    chaveDoContraste({ id: idContraste, versao }) === chave
  );
};

function verificarRevisoesArtigos(
  artigos,
  migrar,
  conferirFsrs,
  raiz = "revisoesArtigos",
  chaveValida = chaveDeArtigo,
  escolhas = notasDoArtigo,
) {
  objeto(artigos, raiz);
  const cartoes = new Set();
  for (const [chave, item] of Object.entries(artigos)) {
    chaveSegura(chave, raiz);
    const campo = raiz + "." + chave;
    exigir(chaveValida(chave), campo);
    objeto(item, campo);
    exigir(escolhas.has(item.escolha), campo + ".escolha");
    const historico = lista(item.historico, campo + ".historico");
    exigir(historico.length > 0, campo + ".historico");
    for (const nome of ["base", "card"]) {
      const card = item[nome],
        local = campo + "." + nome;
      objeto(card, local);
      id(card.cardId, local + ".cardId");
      datasFsrs(card, local, migrar);
      if (conferirFsrs)
        exigir(esquemasFsrs.card.safeParse(card).success, local);
    }
    const { base, card } = item;
    exigir(
      !cartoes.has(card.cardId) && base.cardId === card.cardId,
      campo + ".card.cardId",
    );
    cartoes.add(card.cardId);
    exigir(
      card.reps === historico.length && base.reps === card.reps - 1,
      campo + ".card.reps",
    );
    let anterior = null;
    for (const [i, evento] of historico.entries()) {
      const local = campo + ".historico[" + i + "]";
      objeto(evento, local);
      const r = evento.registro;
      objeto(r, local + ".registro");
      datasFsrs(r, local + ".registro", migrar);
      instante(r, "reviewTime", local + ".registro", migrar);
      exigir(
        r.cardId === card.cardId && [1, 3].includes(r.rating),
        local + ".registro",
      );
      exigir(
        (r.lastReviewAt?.getTime() ?? null) === (anterior?.getTime() ?? null),
        local + ".registro.lastReviewAt",
      );
      exigir(
        !anterior || r.reviewTime >= anterior,
        local + ".registro.reviewTime",
      );
      if (conferirFsrs)
        exigir(esquemasFsrs.revlog.safeParse(r).success, local + ".registro");
      objeto(evento.motor, local + ".motor");
      exigir(
        evento.motor.biblioteca === "ts-fsrs",
        local + ".motor.biblioteca",
      );
      id(evento.motor.modelo, local + ".motor.modelo");
      id(evento.motor.versao, local + ".motor.versao");
      objeto(evento.motor.parametros, local + ".motor.parametros");
      anterior = r.reviewTime;
    }
    const ultimo = historico.at(-1).registro;
    exigir(
      ultimo.reviewTime.getTime() === card.lastReviewAt?.getTime() &&
        ultimo.rating === escolhas.get(item.escolha),
      campo + ".card",
    );
    exigir(
      +ultimo.dueAt === +base.dueAt &&
        ultimo.lastReviewAt?.getTime() === base.lastReviewAt?.getTime(),
      campo + ".base",
    );
  }
}

function verificar(estado, migrar, conferirFsrs) {
  objeto(estado, "raiz");
  if (estado.revisoesArtigos !== undefined)
    verificarRevisoesArtigos(estado.revisoesArtigos, migrar, conferirFsrs);
  if (estado.revisoesCasos !== undefined)
    verificarRevisoesArtigos(
      estado.revisoesCasos,
      migrar,
      conferirFsrs,
      "revisoesCasos",
      chaveDeCaso,
      notasDoCaso,
    );
  if (estado.revisoesContrastes !== undefined)
    verificarRevisoesArtigos(
      estado.revisoesContrastes,
      migrar,
      conferirFsrs,
      "revisoesContrastes",
      chaveDeContraste,
      notasDoContraste,
    );
  if (estado.grifos !== undefined) validarGrifos(estado.grifos);
  if (estado.notasMarginais !== undefined)
    validarNotasMarginais(estado.notasMarginais, migrar);
  if (estado.conclusoes !== undefined) {
    const sessoes = new Set();
    for (const [i, c] of lista(estado.conclusoes, "conclusoes").entries()) {
      const campo = "conclusoes[" + i + "]";
      objeto(c, campo);
      id(c.sessaoId, campo + ".sessaoId");
      exigir(!sessoes.has(c.sessaoId), campo + ".sessaoId");
      sessoes.add(c.sessaoId);
      id(c.unidadeId, campo + ".unidadeId");
      exigir(
        c.revisaoEditorial === null ||
          (Number.isSafeInteger(c.revisaoEditorial) && c.revisaoEditorial >= 1),
        campo + ".revisaoEditorial",
      );
      if (c.data !== undefined) instante(c, "data", campo, migrar);
    }
  }
  objeto(estado.cards, "cards");
  const perguntasPorCartao = new Map();
  for (const [pergunta, cartao] of Object.entries(estado.cards)) {
    const campo = "cards." + pergunta;
    chaveSegura(pergunta, "cards");
    objeto(cartao, campo);
    datasFsrs(cartao, campo, migrar);
    if (conferirFsrs)
      exigir(esquemasFsrs.card.safeParse(cartao).success, campo);
    if (cartao.cardId !== undefined) {
      id(cartao.cardId, campo + ".cardId");
      exigir(!perguntasPorCartao.has(cartao.cardId), campo + ".cardId");
      perguntasPorCartao.set(cartao.cardId, pergunta);
    }
  }
  const eventos = new Set();
  function verificarEvento(item, campo) {
    objeto(item, campo);
    if (item.data !== undefined) instante(item, "data", campo, migrar);
    if (item.idEvento === undefined) return;
    id(item.idEvento, campo + ".idEvento");
    exigir(!eventos.has(item.idEvento), campo + ".idEvento");
    eventos.add(item.idEvento);
  }
  for (const [i, item] of lista(estado.historico, "historico").entries()) {
    const campo = "historico[" + i + "]";
    verificarEvento(item, campo);
    const r = item.registro;
    objeto(r, campo + ".registro");
    datasFsrs(r, campo + ".registro", migrar);
    instante(r, "reviewTime", campo + ".registro", migrar);
    exigir([1, 2, 3, 4].includes(r.rating), campo + ".registro.rating");
    if (conferirFsrs)
      exigir(esquemasFsrs.revlog.safeParse(r).success, campo + ".registro");
    const pergunta = perguntasPorCartao.get(r.cardId);
    if (migrar && item.id === undefined) {
      if (pergunta !== undefined) item.id = pergunta;
      else item.legadoAmbiguo = true;
    }
    if (item.id !== undefined || !item.legadoAmbiguo)
      id(item.id, campo + ".id");
    if (item.revisao !== undefined)
      exigir(typeof item.revisao === "boolean", campo + ".revisao");
    if (pergunta !== undefined && item.id !== undefined)
      exigir(pergunta === item.id, campo + ".registro.cardId");
  }
  for (const [i, item] of lista(estado.casos, "casos").entries()) {
    const campo = "casos[" + i + "]";
    verificarEvento(item, campo);
    exigir(typeof item.acerto === "boolean", campo + ".acerto");
    // Motivos dos quesitos errados (R09): opcionais, sempre chaves conhecidas.
    if (item.motivos !== undefined)
      exigir(
        Array.isArray(item.motivos) && item.motivos.every(motivoValido),
        campo + ".motivos",
      );
    // A versão anterior à F02 era a única que gravava somente acerto e data.
    // A F02 sempre gravou também unidadeId e casoId.
    if (
      migrar &&
      item.unidadeId === undefined &&
      item.casoId === undefined &&
      Object.keys(item).every((chave) => ["acerto", "data"].includes(chave)) &&
      item.data !== undefined
    ) {
      item.unidadeId = amostra;
      item.casoId = casoDaAmostra;
    }
    if (migrar && (item.unidadeId === undefined || item.casoId === undefined))
      item.legadoAmbiguo = true;
    for (const chave of ["unidadeId", "casoId"])
      if (item[chave] !== undefined || !item.legadoAmbiguo)
        id(item[chave], campo + "." + chave);
  }
  const sessoes = new Set();
  function sessao(s, campo) {
    verificarSessao(s, campo, migrar);
    exigir(!sessoes.has(s.id), campo + ".id");
    sessoes.add(s.id);
  }
  for (const campo of ["sessao", "pausa"]) {
    if (estado[campo] !== null) sessao(estado[campo], campo);
  }
  for (const [i, s] of lista(
    estado.sessoesGuardadas,
    "sessoesGuardadas",
  ).entries())
    sessao(s, "sessoesGuardadas[" + i + "]");
}

export function validarEstado(estado, { conferirFsrs = false } = {}) {
  verificar(estado, false, conferirFsrs);
}

export function migrarLegado(legado) {
  const novo =
    legado === undefined
      ? { cards: {}, historico: [], casos: [] }
      : globalThis.structuredClone(legado);
  objeto(novo, "raiz");
  if (novo.sessao === undefined) novo.sessao = null;
  if (novo.pausa === undefined) novo.pausa = null;
  if (novo.sessoesGuardadas === undefined) novo.sessoesGuardadas = [];
  verificar(novo, true, true);
  return novo;
}
