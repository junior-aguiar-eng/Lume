const rotas = new Map([
  ["Hoje", "hoje"],
  ["Lei", "lei"],
  ["Revisar", "revisar"],
  ["Progresso", "progresso"],
  ["sessão", "sessao"],
]);

export const areas = ["Hoje", "Lei", "Revisar", "Progresso"];

const baseUrl = () => import.meta.env?.BASE_URL ?? "/";

export function endereco(view, selecao, artigo) {
  const rota = rotas.get(view);
  const unidade =
    view === "Lei" && selecao ? "/" + encodeURIComponent(selecao) : "";
  const busca =
    view === "Lei" && artigo ? "?artigo=" + encodeURIComponent(artigo) : "";
  return baseUrl() + "#/" + rota + unidade + busca;
}

// As rotas do Acervo (até a versão 1.x) continuam válidas e abrem a Lei.
// `antiga` avisa que o endereço deve ser trocado pelo atual.
export function lerEndereco(local, unidades) {
  const base = baseUrl();
  if (![base, base + "index.html"].includes(local.pathname))
    return { view: "indisponível" };
  if (!local.hash) return { view: "Hoje" };
  const sep = local.hash.indexOf("?");
  const caminho = sep < 0 ? local.hash : local.hash.slice(0, sep);
  const consulta = sep < 0 ? undefined : local.hash.slice(sep + 1);
  for (const [view, rota] of rotas)
    if (local.hash === "#/" + rota) return { view };
  if (caminho === "#/acervo" && consulta === undefined)
    return { view: "Lei", antiga: true };
  const [, rota, id] =
    caminho.match(/^#\/(lei|acervo)(?:\/([a-z0-9.-]+))?$/) ?? [];
  if (rota) {
    if (id && !unidades.some((u) => u.id === id))
      return { view: "indisponível" };
    let artigo;
    if (consulta !== undefined) {
      const params = new globalThis.URLSearchParams(consulta);
      const extra = [...params.keys()].some((k) => k !== "artigo");
      const valores = params.getAll("artigo");
      artigo = valores[0] || undefined;
      if (
        extra ||
        valores.length !== 1 ||
        !artigo ||
        !/^[a-z0-9.-]+$/i.test(artigo) ||
        rota !== "lei"
      )
        return { view: "indisponível" };
    }
    if (!id && !artigo && rota === "lei") return { view: "Lei" };
    if (id || artigo)
      return {
        view: "Lei",
        ...(id ? { id } : {}),
        ...(artigo ? { artigo } : {}),
        ...(rota === "acervo" ? { antiga: true } : {}),
      };
  }
  return { view: "indisponível" };
}
