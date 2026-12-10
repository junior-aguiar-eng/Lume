import { estadoDoArtigo } from "./revisao-artigos.js";
import { retencao } from "./revisao.js";

// Medidas do Progresso da revisão 3.0 (R09). Tudo é derivado do histórico e do
// acervo; nada é gravado. Sem dado, o campo vem vazio e a tela diz isso.

// Motivos do erro num quesito de caso (R09): a chave é o que fica no evento.
export const motivosDoErro = ["norma", "artigo", "aplicacao"];
export const motivoValido = (m) => motivosDoErro.includes(m);

// Artigos lidos: os do acervo em estudo, com o texto importado que ainda não
// entrou em estudo fora do total (D12), como no mapa do vade-mécum.
export function artigosLidos(db, catalogo) {
  const porDiploma = new Map();
  let n = 0;
  let total = 0;
  for (const d of catalogo.artigos) {
    const lido = Boolean(estadoDoArtigo(db, d));
    if (d.situacao === "importado" && !lido) continue;
    total++;
    if (!lido) continue;
    n++;
    porDiploma.set(d.sigla, (porDiploma.get(d.sigla) ?? 0) + 1);
  }
  return {
    n,
    total,
    porDiploma: [...porDiploma].map(([sigla, lidos]) => ({ sigla, lidos })),
  };
}

// Domínio por artigo: quanto o FSRS estima que o estudante ainda lembra de
// cada artigo lido, agrupado por diploma na ordem do acervo. Sem revisão
// medida, o domínio fica indefinido (a tela diz "novo").
export function dominioPorArtigo(db, catalogo, now) {
  const grupos = new Map();
  for (const d of catalogo.artigos) {
    const registro = estadoDoArtigo(db, d);
    if (!registro) continue;
    const grupo = grupos.get(d.sigla) ?? {
      sigla: d.sigla,
      diploma: d.diploma,
      artigos: [],
    };
    grupos.set(d.sigla, grupo);
    grupo.artigos.push({
      d,
      dominio: retencao(registro.card, now),
      lapsos: registro.card.lapses ?? 0,
    });
  }
  return [...grupos.values()];
}

// Reler agora: os artigos de menor domínio, no máximo `limite`. Em empate,
// vale quem esqueceu mais vezes.
export function relerAgora(grupos, limite = 2) {
  return grupos
    .flatMap((g) => g.artigos.map((a) => ({ ...a, diploma: g.diploma })))
    .filter((a) => a.dominio !== undefined)
    .sort((a, b) => a.dominio - b.dominio || b.lapsos - a.lapsos)
    .slice(0, limite);
}

// Por que você erra: quantas vezes cada motivo foi escolhido nos casos.
export function motivosDosCasos(db, now) {
  const contagem = new Map(motivosDoErro.map((m) => [m, 0]));
  for (const c of db.casos) {
    if (c.data > now) continue;
    for (const m of c.motivos ?? [])
      if (contagem.has(m)) contagem.set(m, contagem.get(m) + 1);
  }
  return [...contagem].map(([motivo, vezes]) => ({ motivo, vezes }));
}
