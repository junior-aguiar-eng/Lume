// Por diploma agrupa os capítulos por Parte ou Livro, e só o grupo do artigo
// aberto começa aberto. Este gesto abre o grupo que contém o capítulo pedido.
export async function abrirLivroDe(estrutura, nomeDoCapitulo) {
  const livro = estrutura.locator("details").filter({
    // O seletor interno é relativo ao <details>, por isso parte da página.
    has: estrutura.page().getByRole("button", {
      name: nomeDoCapitulo,
      includeHidden: true,
    }),
  });
  if ((await livro.getAttribute("open")) === null)
    await livro.locator("summary").click();
}
