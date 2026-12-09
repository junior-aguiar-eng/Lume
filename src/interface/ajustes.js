// Ajustes (R01): tamanho do texto da lei e tema claro ou escuro, numa só
// entrada do cabeçalho. As preferências ficam em `lume.fonte` e `lume.tema`,
// as mesmas chaves de antes; o script do <head> as aplica antes da pintura.
import { conterFocoNoDialogo } from "./elementos.js";

// Nada é lido do documento na importação: a paleta (que importa este módulo)
// também é carregada nos testes sem navegador.
const fontes = ["p", "m", "g"];
const raiz = () => globalThis.document.documentElement;
const sistema = () => globalThis.matchMedia("(prefers-color-scheme: dark)");
let preferencia;

function avisar(texto) {
  const aviso = globalThis.document.querySelector("#aviso-tema");
  if (aviso) aviso.textContent = texto;
}

function guardar(chave, valor, falha) {
  try {
    if (valor === undefined) globalThis.localStorage.removeItem(chave);
    else globalThis.localStorage.setItem(chave, valor);
    avisar("");
  } catch {
    avisar(falha);
  }
}

function marcar(nome, valor) {
  const opcao = globalThis.document.querySelector(
    `#ajustes input[name="${nome}"][value="${valor}"]`,
  );
  if (opcao) opcao.checked = true;
}

function aplicarTema() {
  const tema = preferencia ?? (sistema().matches ? "escuro" : "claro");
  if (preferencia) raiz().dataset.tema = preferencia;
  else delete raiz().dataset.tema;
  globalThis.document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", tema === "escuro" ? "#1b1c1b" : "#ffffff");
  marcar("tema", preferencia ?? "sistema");
}

function aplicarFonte(codigo) {
  const atual = fontes.includes(codigo) ? codigo : "m";
  if (atual === "m") delete raiz().dataset.fonte;
  else raiz().dataset.fonte = atual;
  marcar("fonte", atual);
}

export function escolherTema(valor) {
  preferencia = ["claro", "escuro"].includes(valor) ? valor : undefined;
  aplicarTema();
  guardar(
    "lume.tema",
    preferencia,
    "Tema aplicado nesta aba. Não foi possível salvar a preferência.",
  );
}

export function escolherFonte(valor) {
  aplicarFonte(valor);
  guardar(
    "lume.fonte",
    raiz().dataset.fonte ?? "m",
    "Tamanho aplicado nesta aba. Não foi possível salvar a preferência.",
  );
}

// Atalhos da paleta de comandos.
export function alternarTema() {
  const atual = raiz().dataset.tema ?? (sistema().matches ? "escuro" : "claro");
  escolherTema(atual === "escuro" ? "claro" : "escuro");
}

export function alternarFonte() {
  const i = fontes.indexOf(raiz().dataset.fonte ?? "m");
  escolherFonte(fontes[(i + 1) % fontes.length]);
}

export function iniciarAjustes() {
  preferencia = raiz().dataset.tema;
  const dialogo = globalThis.document.querySelector("#ajustes");
  const abrir = globalThis.document.querySelector("[data-abrir-ajustes]");
  dialogo.addEventListener("change", ({ target }) => {
    if (target.name === "tema") escolherTema(target.value);
    if (target.name === "fonte") escolherFonte(target.value);
  });
  dialogo.addEventListener("click", (e) => {
    if (e.target === dialogo) dialogo.close();
  });
  conterFocoNoDialogo(dialogo);
  dialogo.addEventListener("close", () => abrir.focus({ preventScroll: true }));
  abrir.addEventListener("click", () => dialogo.showModal());
  sistema().addEventListener("change", aplicarTema);
  globalThis.addEventListener("storage", ({ key, newValue }) => {
    if (key === "lume.tema" || key === null) {
      preferencia = ["claro", "escuro"].includes(newValue)
        ? newValue
        : undefined;
      aplicarTema();
    }
    if (key === "lume.fonte" || key === null) aplicarFonte(newValue);
  });
  aplicarTema();
  aplicarFonte(raiz().dataset.fonte);
  abrir.hidden = false;
}
