const rotas = new Map([
  ["Hoje", "hoje"],
  ["Acervo", "acervo"],
  ["Progresso", "progresso"],
  ["sessão", "sessao"],
]);

export function endereco(view, selecao) {
  const rota = rotas.get(view);
  const unidade =
    view === "Acervo" && selecao ? "/" + encodeURIComponent(selecao) : "";
  return import.meta.env.BASE_URL + "#/" + rota + unidade;
}

export function lerEndereco(local, unidades) {
  const base = import.meta.env.BASE_URL;
  if (![base, base + "index.html"].includes(local.pathname))
    return { view: "indisponível" };
  if (!local.hash) return { view: "Hoje" };
  for (const [view, rota] of rotas)
    if (local.hash === "#/" + rota) return { view };
  const id = local.hash.match(/^#\/acervo\/([a-z0-9.-]+)$/)?.[1];
  if (id && unidades.some((u) => u.id === id)) return { view: "Acervo", id };
  return { view: "indisponível" };
}
