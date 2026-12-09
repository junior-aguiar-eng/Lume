// Modelo `linha-do-tempo`: marcos de data declarados no acervo (`marcos`),
// cada um a partir de uma entrada de data ou de outro marco, somando meses e
// dias. As `verificacoes` comparam duas datas e acendem avisos. Datas são
// textos AAAA-MM-DD, em UTC, sem hora.

const reData = /^(\d{4})-(\d{2})-(\d{2})$/;

export function dataValida(texto) {
  const m = reData.exec(String(texto ?? ""));
  if (!m) return false;
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const data = new Date(Date.UTC(a, mes - 1, d));
  return (
    a >= 1900 &&
    a <= 2200 &&
    data.getUTCFullYear() === a &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === d
  );
}

const paraTexto = (data) => data.toISOString().slice(0, 10);

// Prazo em meses expira no dia de igual número do de início, ou no imediato,
// se faltar exata correspondência (CC, art. 132, § 3º). Prazo em dias exclui
// o dia do começo e inclui o do vencimento (CC, art. 132, caput).
export function somarPrazo(texto, { meses = 0, dias = 0 } = {}) {
  const [a, m, d] = texto.split("-").map(Number);
  const alvoMes = m - 1 + meses;
  const ultimoDia = new Date(Date.UTC(a, alvoMes + 1, 0)).getUTCDate();
  const base =
    d <= ultimoDia
      ? new Date(Date.UTC(a, alvoMes, d))
      : new Date(Date.UTC(a, alvoMes + 1, 1));
  base.setUTCDate(base.getUTCDate() + dias);
  return paraTexto(base);
}

export function linhaDoTempo(entradas, lab) {
  const datas = new Map();
  const linhas = [];
  const regras = [];
  const avisos = [];
  const juntar = (destino, ids) => {
    for (const id of ids ?? []) if (!destino.includes(id)) destino.push(id);
  };
  const ler = (id) =>
    datas.get(id) ?? (dataValida(entradas[id]) ? entradas[id] : undefined);
  for (const marco of lab.marcos) {
    // `de` pode listar alternativas: vale a primeira data disponível.
    const origens = [marco.de].flat();
    const origem = origens.find((id) => ler(id) !== undefined);
    if (origem === undefined) continue;
    const data = somarPrazo(ler(origem), marco);
    datas.set(marco.id, data);
    const usadas = [...(marco.regras ?? [])];
    if (marco.regrasPorOrigem?.[origem])
      juntar(usadas, marco.regrasPorOrigem[origem]);
    linhas.push({ id: marco.id, data, regras: usadas });
    juntar(regras, usadas);
  }
  for (const v of lab.verificacoes ?? []) {
    const antes = ler(v.data);
    const limite = ler(v.ate);
    if (antes === undefined || limite === undefined) continue;
    juntar(avisos, [antes <= limite ? v.dentro : v.fora].filter(Boolean));
  }
  const bloqueio = (lab.verificacoes ?? []).find(
    (v) => v.bloqueia && avisos.includes(v.fora),
  );
  if (bloqueio)
    return {
      calculavel: false,
      linhas: [],
      regras: [],
      avisos: [bloqueio.fora],
    };
  return { calculavel: linhas.length > 0, linhas, regras, avisos };
}
