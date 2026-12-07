// Atualização granular: só o que mudou no HTML novo substitui o que está na
// página. Região igual não é tocada, o que preserva foco, rolagem e seleção do
// que a busca não alterou (estrutura, painel, cabeçalho).
export function atualizarPorPartes(alvo, htmlNovo, profundidade = 2) {
  const modelo = alvo.ownerDocument.createElement("template");
  modelo.innerHTML = htmlNovo;
  sincronizar(alvo, modelo.content, profundidade);
}

function sincronizarAtributos(atual, novo) {
  for (const { name } of [...atual.attributes])
    if (!novo.hasAttribute(name)) atual.removeAttribute(name);
  for (const { name, value } of [...novo.attributes])
    if (atual.getAttribute(name) !== value) atual.setAttribute(name, value);
}

function sincronizar(atual, novo, profundidade) {
  const a = [...atual.children];
  const b = [...novo.children];
  // Texto solto entre os elementos também conta como parte da forma.
  const soltos = (no) =>
    [...no.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join("");
  const mesmaForma =
    a.length > 0 &&
    soltos(atual) === soltos(novo) &&
    atual.childNodes.length === novo.childNodes.length &&
    a.length === b.length &&
    a.every(
      (item, i) =>
        item.tagName === b[i].tagName &&
        item.id === b[i].id &&
        item.className === b[i].className,
    );
  if (!mesmaForma) {
    atual.replaceChildren(...novo.childNodes);
    return;
  }
  for (const [i, item] of a.entries()) {
    if (item.outerHTML === b[i].outerHTML) continue;
    if (profundidade > 0) {
      sincronizarAtributos(item, b[i]);
      sincronizar(item, b[i], profundidade - 1);
    } else item.replaceWith(b[i]);
  }
}
