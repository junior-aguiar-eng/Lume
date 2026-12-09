import { iniciarAjustes } from "./ajustes.js";

const { document } = globalThis;

document
  .querySelector(".pular-conteudo")
  .addEventListener("click", (evento) => {
    evento.preventDefault();
    document.querySelector("main").focus();
  });

iniciarAjustes();
