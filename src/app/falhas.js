import { ConflitoDeGravacao } from "../dados/progresso.js";

function botao(acao, texto) {
  const elemento = document.createElement("button");
  elemento.dataset.a = acao;
  elemento.textContent = texto;
  return elemento;
}

export function criarFalhas({ main, temBanco, temPendente }) {
  const aviso = document.createElement("aside");
  aviso.setAttribute("role", "alert");
  aviso.hidden = true;
  main.before(aviso);

  let erroAtual = null;
  let acaoParaRepetir;

  function statusRascunho(texto) {
    const status = main.querySelector("[data-status-rascunho]");
    if (status) status.textContent = texto;
  }

  return {
    ativa: () => Boolean(erroAtual),
    oculto: () => aviso.hidden,
    acao: () => acaoParaRepetir,
    statusRascunho,
    mostrar(erro, acao) {
      erroAtual = erro ?? new Error("Transação interrompida.");
      acaoParaRepetir = acao;
      const conflito = erro instanceof ConflitoDeGravacao;
      const mensagem = document.createElement("p");
      mensagem.textContent = conflito
        ? "Outra aba alterou o progresso. Carregue a versão salva para continuar. O rascunho digitado nesta aba ficará disponível para copiar."
        : acao?.nome === "carregar-versao"
          ? "Não foi possível carregar a versão salva. Seu texto continua nesta aba. Tente novamente."
          : temBanco()
            ? "Não foi possível salvar. A última posição confirmada permanece salva. Tente novamente para concluir a gravação."
            : "Não foi possível abrir o armazenamento do navegador. O estudo precisa de acesso aos dados locais. Tente novamente.";
      aviso.replaceChildren(
        mensagem,
        conflito
          ? botao("carregar-versao", "Carregar versão salva")
          : botao("tentar", "Tentar novamente"),
      );
      aviso.hidden = false;
      // O aviso precisa ficar ao alcance: um diálogo aberto (Ajustes, onde
      // fica a cópia desde a R09) tornaria o resto da página inerte.
      document.querySelector("dialog#ajustes[open]")?.close();
      if (temPendente()) statusRascunho("Rascunho pendente de gravação.");
    },
    limpar() {
      erroAtual = null;
      acaoParaRepetir = undefined;
      aviso.hidden = true;
      aviso.replaceChildren();
    },
    preservarCopia(texto) {
      const copia = document.createElement("aside");
      copia.dataset.copiaPendente = "";
      const label = document.createElement("label");
      label.textContent = "Rascunho desta aba";
      const campo = document.createElement("textarea");
      campo.readOnly = true;
      campo.value = texto;
      label.append(campo);
      const fechar = document.createElement("button");
      fechar.textContent = "Fechar cópia";
      fechar.addEventListener("click", () => copia.remove());
      copia.append(label, fechar);
      aviso.before(copia);
    },
  };
}
