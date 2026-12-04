import { carregar, salvar } from "./dados/progresso.js";
import { catalogo, demonstracao } from "./dados/unidade.js";
import { agir, reconhecerLegado, unidadeDaSessao } from "./dominio/sessao.js";
import { tela, resultadosAcervo } from "./interface/telas.js";

const main = document.querySelector("main");
let db,
  view = "Hoje",
  busy = false,
  consulta = "",
  selecao;

function render() {
  const unidades = catalogo.unidades;
  main.innerHTML = tela(db, view, {
    catalogo,
    demonstracao,
    selecao,
    consulta,
    unidade: unidadeDaSessao(db.sessao, unidades),
    perguntas: unidades.flatMap((u) => u.perguntas),
  });
}

function atualizarBusca() {
  main.querySelector("#resultados").innerHTML = resultadosAcervo(
    db,
    catalogo,
    consulta,
    selecao,
  );
}

function falha(e) {
  console.error(e);
  main.textContent =
    "Não foi possível abrir ou salvar esta etapa. Recarregue a página e confira o último registro.";
}

try {
  db = await carregar();
  if (demonstracao) reconhecerLegado(db, "civil.sucessoes.credores");
  selecao = db.sessao?.unidadeId;
  render();
  main.addEventListener("submit", (e) => e.preventDefault());
  main.addEventListener("input", (e) => {
    if (e.target.name !== "busca") return;
    consulta = e.target.value;
    atualizarBusca();
  });
  document.addEventListener("click", async (e) => {
    const a = e.target.closest("button")?.dataset.a;
    if (!a || busy) return;
    if (a === "limpar-busca") {
      consulta = "";
      const campo = main.querySelector('[name="busca"]');
      campo.value = "";
      atualizarBusca();
      campo.focus();
      return;
    }
    if (a.startsWith("selecionar/")) {
      selecao = a.slice("selecionar/".length);
      atualizarBusca();
      return;
    }
    if (["Hoje", "Acervo", "Progresso"].includes(a)) {
      view = a;
      render();
      return;
    }
    busy = true;
    try {
      const unidades = catalogo.unidades;
      const id = e.target.closest("[data-unidade]")?.dataset.unidade;
      let unidade = unidadeDaSessao(db.sessao, unidades);
      if (a === "ler") {
        unidade = unidades.find((u) => u.id === id);
        selecao = id;
      }
      view =
        (await agir(
          db,
          a,
          unidade,
          unidades.flatMap((u) => u.perguntas),
        )) ?? "sessão";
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
