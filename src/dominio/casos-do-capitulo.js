import { estadoDoArtigo } from "./revisao-artigos.js";
import { avaliarCaso, estadoDoCaso } from "./revisao-casos.js";
import { registrarCasoAvulso } from "./sessao.js";

// Fixar o capítulo (E17, D34): o caso pertence aos artigos que seus quesitos
// citam. Os casos de unidade e os integrados do mapa que tocam o capítulo se
// dividem em "deste capítulo" (todas as fontes nele) e "cruzam" (alguma fonte
// fora). Nada trava: o caso que cruza traz as fontes de fora, com a marca das
// que o estudante ainda não estudou, e continua aberto.

const chave = (d) => d.sigla + ":" + d.artigo;

// Artigos que os quesitos do caso citam, sem repetição e na ordem em que
// aparecem. Uma fonte é um dispositivo do acervo (que pode ser um trecho do
// artigo); vale o artigo inteiro, na versão do código quando ele está carregado.
function artigosDoCaso(catalogo, caso) {
  const vistos = new Map();
  for (const quesito of caso.quesitos)
    for (const id of quesito.fontes) {
      const fonte = catalogo.dispositivos.get(id);
      if (!fonte) continue;
      const artigo = catalogo.artigo(fonte.sigla, fonte.artigo) ?? fonte;
      if (!vistos.has(chave(artigo))) vistos.set(chave(artigo), artigo);
    }
  return [...vistos.values()];
}

// Todos os casos do catálogo: os das unidades e os integrados dos mapas.
function todosOsCasos(catalogo) {
  return [
    ...catalogo.unidades.flatMap((unidade) =>
      (catalogo.casosDaUnidade?.(unidade) ?? unidade.casos).map((caso) => ({
        origem: "unidade",
        container: unidade,
        caso,
      })),
    ),
    ...(catalogo.mapas ?? []).flatMap((mapa) =>
      mapa.casos.map((caso) => ({ origem: "mapa", container: mapa, caso })),
    ),
  ];
}

export function casoPelaChave(catalogo, unidadeId, casoId) {
  return todosOsCasos(catalogo).find(
    (item) => item.container.id === unidadeId && item.caso.id === casoId,
  );
}

export function casosDoCapitulo(db, catalogo, capitulo) {
  const doCapitulo = new Set(capitulo.artigos.map(chave));
  const proprios = [];
  const cruzam = [];
  for (const item of todosOsCasos(catalogo)) {
    const artigos = artigosDoCaso(catalogo, item.caso);
    if (!artigos.some((a) => doCapitulo.has(chave(a)))) continue;
    const fora = artigos
      .filter((a) => !doCapitulo.has(chave(a)))
      .map((a) => ({
        id: a.id,
        // O artigo, não o trecho conferido que o acervo cita.
        ref: a.sigla + ", art. " + a.artigo,
        sigla: a.sigla,
        artigo: a.artigo,
        estudado: Boolean(estadoDoArtigo(db, a)),
        dispositivo: a,
      }));
    (fora.length ? cruzam : proprios).push({ ...item, fora });
  }
  return { proprios, cruzam };
}

// Resultado mais recente do estudante neste caso, ou nada se nunca o fez.
export function ultimoResultado(db, item) {
  const eventos = db.casos.filter(
    (e) => e.unidadeId === item.container.id && e.casoId === item.caso.id,
  );
  const ultimo = eventos.reduce(
    (a, e) => (!a || e.data >= a.data ? e : a),
    undefined,
  );
  return ultimo && { acerto: ultimo.acerto, data: ultimo.data };
}

// O caso integrado tem cartão de revisão: só se avalia o novo ou o vencido.
// O caso de unidade não tem agenda e pode ser resolvido quantas vezes se quiser.
export function casoPodeSerAvaliado(db, item, now) {
  if (item.origem !== "mapa") return true;
  const registro = estadoDoCaso(db, item.caso);
  return !registro || registro.card.dueAt <= now;
}

// Registra o resultado pelo caminho do próprio tipo de caso. Devolve falso se o
// caso integrado ainda não venceu.
export async function registrarCasoDoCapitulo(db, item, acerto, now) {
  if (!casoPodeSerAvaliado(db, item, now)) return false;
  if (item.origem === "mapa")
    return avaliarCaso(
      db,
      { mapa: item.container, caso: item.caso },
      acerto ? "acertei" : "errei",
      now,
    );
  registrarCasoAvulso(db, item.container, item.caso, acerto, now);
  return true;
}
