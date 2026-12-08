const { document } = globalThis;
const raiz = document.documentElement;
const botao = document.querySelector("#alternar-tema");
const sistema = globalThis.matchMedia("(prefers-color-scheme: dark)");
let preferencia = raiz.dataset.tema;

function aplicarTema() {
  const tema = preferencia ?? (sistema.matches ? "escuro" : "claro");
  raiz.dataset.tema = tema;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", tema === "escuro" ? "#191d23" : "#ffffff");
  const rotulo = tema === "escuro" ? "Ativar tema claro" : "Ativar tema escuro";
  botao.setAttribute("aria-label", rotulo);
  botao.title = rotulo;
}

botao.addEventListener("click", () => {
  preferencia = raiz.dataset.tema === "escuro" ? "claro" : "escuro";
  aplicarTema();
  const aviso = document.querySelector("#aviso-tema");
  try {
    globalThis.localStorage.setItem("lume.tema", preferencia);
    aviso.textContent = "";
  } catch {
    aviso.textContent =
      "Tema aplicado nesta aba. Não foi possível salvar a preferência.";
  }
});

// Tamanho do texto da lei (F16): pequeno, médio ou grande, em um só botão.
const fontes = [
  ["p", "pequeno"],
  ["m", "médio"],
  ["g", "grande"],
];
const botaoFonte = document.querySelector("#alternar-fonte");
function aplicarFonte(codigo) {
  const atual = fontes.find(([c]) => c === codigo) ?? fontes[1];
  if (atual[0] === "m") delete raiz.dataset.fonte;
  else raiz.dataset.fonte = atual[0];
  botaoFonte.querySelector(".fonte-letra").textContent = atual[0].toUpperCase();
  const rotulo = `Tamanho do texto da lei: ${atual[1]}. Alterar`;
  botaoFonte.setAttribute("aria-label", rotulo);
  botaoFonte.title = rotulo;
}
botaoFonte.addEventListener("click", () => {
  const i = fontes.findIndex(([c]) => c === (raiz.dataset.fonte ?? "m"));
  const proxima = fontes[(i + 1) % fontes.length][0];
  aplicarFonte(proxima);
  const aviso = document.querySelector("#aviso-tema");
  try {
    globalThis.localStorage.setItem("lume.fonte", proxima);
    aviso.textContent = "";
  } catch {
    aviso.textContent =
      "Tamanho aplicado nesta aba. Não foi possível salvar a preferência.";
  }
});
globalThis.addEventListener("storage", ({ key, newValue }) => {
  if (key === "lume.fonte" || key === null) aplicarFonte(newValue);
});

sistema.addEventListener("change", aplicarTema);
globalThis.addEventListener("storage", ({ key, newValue }) => {
  if (key !== "lume.tema" && key !== null) return;
  preferencia = ["claro", "escuro"].includes(newValue) ? newValue : undefined;
  aplicarTema();
});

document
  .querySelector(".pular-conteudo")
  .addEventListener("click", (evento) => {
    evento.preventDefault();
    document.querySelector("main").focus();
  });

aplicarTema();
botao.hidden = false;
aplicarFonte(raiz.dataset.fonte);
botaoFonte.hidden = false;
