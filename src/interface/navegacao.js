const rotas = new Map([
  ["Hoje", "hoje"],
  ["Lei", "lei"],
  ["Revisar", "revisar"],
  ["Progresso", "progresso"],
  ["sessão", "sessao"],
]);

export const areas = ["Hoje", "Lei", "Revisar", "Progresso"];

export function endereco(view, selecao) {
  const rota = rotas.get(view);
  const unidade =
    view === "Lei" && selecao ? "/" + encodeURIComponent(selecao) : "";
  return import.meta.env.BASE_URL + "#/" + rota + unidade;
}

// As rotas do Acervo (até a versão 1.x) continuam válidas e abrem a Lei.
// `antiga` avisa que o endereço deve ser trocado pelo atual.
export function lerEndereco(local, unidades) {
  const base = import.meta.env.BASE_URL;
  if (![base, base + "index.html"].includes(local.pathname))
    return { view: "indisponível" };
  if (!local.hash) return { view: "Hoje" };
  for (const [view, rota] of rotas)
    if (local.hash === "#/" + rota) return { view };
  if (local.hash === "#/acervo") return { view: "Lei", antiga: true };
  const [, rota, id] =
    local.hash.match(/^#\/(lei|acervo)\/([a-z0-9.-]+)$/) ?? [];
  if (id && unidades.some((u) => u.id === id))
    return rota === "acervo"
      ? { view: "Lei", id, antiga: true }
      : { view: "Lei", id };
  return { view: "indisponível" };
}
