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
    ?.setAttribute("content", tema === "escuro" ? "#11141a" : "#f7f6f2");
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
