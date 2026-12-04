import { carregar, salvar } from "./dados/progresso.js";
import unidade from "./dados/unidade.js";
import { agir } from "./dominio/sessao.js";
import { tela } from "./interface/telas.js";
const main = document.querySelector("main");
let db,
  view = "Hoje",
  busy = false;
function render() {
  main.innerHTML = tela(db, view);
}
function falha(e) {
  console.error(e);
  main.textContent =
    "Não foi possível abrir ou salvar esta etapa. Recarregue a página e confira o último registro.";
}
try {
  db = await carregar();
  render();
  document.addEventListener("click", async (e) => {
    const a = e.target.closest("button")?.dataset.a;
    if (!a || busy) return;
    busy = true;
    try {
      view = (await agir(db, a, unidade.perguntas)) ?? "sessão";
      await salvar(db);
      render();
      busy = false;
    } catch (err) {
      falha(err);
    }
  });
  setInterval(() => {
    if (!busy && view === "Hoje") render();
  }, 60000);
} catch (e) {
  falha(e);
}
