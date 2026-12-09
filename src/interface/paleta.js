import { alternarFonte, alternarTema } from "./ajustes.js";
import { conterFocoNoDialogo, html } from "./elementos.js";

const { document } = globalThis;

// Paleta de comandos (Ctrl/Cmd+K, F16): um campo e uma lista de botões que
// repetem o que já existe na navegação. Cada comando é um botão `data-a`,
// tratado pelo mesmo ouvinte de cliques do resto do site; os comandos de tema
// e de tamanho do texto usam os Ajustes. A lista é montada ao abrir, com o acervo e a
// fila daquele instante.

const normalizar = (texto) =>
  texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function comandos(catalogo, aRevisar) {
  const itens = [
    ...["Hoje", "Lei", "Revisar", "Progresso"].map((area) => ({
      rotulo: "Ir para " + area,
      acao: area,
    })),
  ];
  if (aRevisar)
    itens.push({
      rotulo:
        "Iniciar revisões · " +
        aRevisar +
        (aRevisar === 1 ? " item" : " itens"),
      acao: "revisar",
    });
  for (const u of catalogo.unidades)
    itens.push({
      rotulo: "Abrir unidade · " + u.titulo,
      acao: "selecionar/" + u.id,
    });
  const vistos = new Set();
  for (const a of catalogo.artigos) {
    if (vistos.has(a.sigla)) continue;
    vistos.add(a.sigla);
    itens.push({
      rotulo: "Abrir diploma · " + a.diploma + " (" + a.sigla + ")",
      acao: "artigo/" + a.id,
    });
  }
  itens.push({ rotulo: "Alternar tema claro e escuro", comando: "tema" });
  itens.push({ rotulo: "Alterar o tamanho do texto da lei", comando: "fonte" });
  return itens;
}

export function filtrar(itens, consulta) {
  const termos = normalizar(consulta).split(/\s+/).filter(Boolean);
  return itens.filter((item) => {
    const alvo = normalizar(item.rotulo);
    return termos.every((t) => alvo.includes(t));
  });
}

function lista(itens) {
  if (!itens.length)
    return '<li class="paleta-vazia">Nenhum comando encontrado. Use a busca no alto para procurar na lei.</li>';
  return itens
    .map((item) => {
      const atributo = item.comando
        ? `data-comando="${html(item.comando)}"`
        : `data-a="${html(item.acao)}"`;
      return `<li><button type="button" ${atributo}>${html(item.rotulo)}</button></li>`;
    })
    .join("");
}

export function criarPaleta(obter) {
  const dialogo = document.createElement("dialog");
  dialogo.className = "paleta";
  dialogo.setAttribute("aria-label", "Paleta de comandos");
  dialogo.innerHTML = `<form method="dialog" class="paleta-form">
    <label for="paleta-campo" class="oculto">Digite um comando</label>
    <input id="paleta-campo" type="search" autocomplete="off" placeholder="Digite um comando ou um assunto" aria-controls="paleta-lista">
    <ul id="paleta-lista" class="paleta-lista"></ul>
    <p class="paleta-ajuda"><kbd>↑</kbd> <kbd>↓</kbd> escolhem, <kbd>Enter</kbd> abre, <kbd>Esc</kbd> fecha.</p></form>`;
  document.body.append(dialogo);
  conterFocoNoDialogo(dialogo);
  const campo = dialogo.querySelector("input");
  const ul = dialogo.querySelector("ul");
  let todos = [];
  let origem;
  let executou = false;
  const redesenhar = () => {
    ul.innerHTML = lista(filtrar(todos, campo.value));
  };
  const botoes = () => [...ul.querySelectorAll("button")];
  campo.addEventListener("input", redesenhar);
  dialogo.addEventListener("close", () => {
    if (!executou && origem?.isConnected) origem.focus({ preventScroll: true });
    executou = false;
  });
  dialogo.addEventListener("keydown", (e) => {
    const itens = botoes();
    const i = itens.indexOf(document.activeElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      itens[Math.min(i + 1, itens.length - 1)]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (i <= 0) campo.focus();
      else itens[i - 1].focus();
    } else if (e.key === "Enter" && document.activeElement === campo) {
      e.preventDefault();
      itens[0]?.click();
    }
  });
  dialogo.addEventListener("click", (e) => {
    const botao = e.target.closest("button");
    if (e.target === dialogo) dialogo.close();
    if (!botao) return;
    const comando = botao.dataset.comando;
    executou = true;
    dialogo.close();
    if (comando === "tema") {
      alternarTema();
      if (origem?.isConnected) origem.focus({ preventScroll: true });
    }
    if (comando === "fonte") {
      alternarFonte();
      if (origem?.isConnected) origem.focus({ preventScroll: true });
    }
  });
  return {
    aberta: () => dialogo.open,
    abrir() {
      origem = document.activeElement;
      executou = false;
      todos = obter();
      campo.value = "";
      redesenhar();
      if (!dialogo.open) dialogo.showModal();
      campo.focus();
    },
  };
}
