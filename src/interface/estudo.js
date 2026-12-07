import { conterFocoNoDialogo } from "./elementos.js";

// O artigo abre sobre a seção corrente. A leitura mantém o mesmo DOM e a
// mesma posição enquanto se consulta um contexto com rolagem própria.
export function instalarContexto(main, podeAbrir) {
  let consulta;

  function abrir(origem, posicao) {
    if (consulta && !consulta.dialogo.isConnected) consulta = undefined;
    const id = origem.dataset.dispositivo;
    const dialogo = [...main.querySelectorAll("dialog[data-contexto]")].find(
      (d) => d.dataset.dispositivo === id,
    );
    if (!dialogo || consulta) return false;
    if (!dialogo.dataset.focoContido) {
      dialogo.dataset.focoContido = "1";
      conterFocoNoDialogo(dialogo);
    }
    consulta = {
      dialogo,
      origem,
      x: posicao?.x ?? globalThis.scrollX,
      y: posicao?.y ?? globalThis.scrollY,
    };
    dialogo.showModal();
    dialogo.querySelector("h2")?.focus({ preventScroll: true });
    return true;
  }

  function fechar() {
    if (!consulta) return;
    const { dialogo, origem, x, y } = consulta;
    consulta = undefined;
    dialogo.close();
    if (origem.isConnected) {
      origem.focus({ preventScroll: true });
      globalThis.scrollTo(x, y);
    }
  }

  function voltar() {
    if (!consulta || consulta.fechando) return;
    if (globalThis.history.state?.artigo) {
      consulta.fechando = true;
      globalThis.history.back();
    } else fechar();
  }

  main.addEventListener("click", (e) => {
    if (e.target.closest("[data-contexto-fechar]")) {
      voltar();
      return;
    }
    const origem = e.target.closest("[data-contexto-abrir]");
    if (origem && podeAbrir() && abrir(origem)) {
      globalThis.history.pushState(
        {
          ...globalThis.history.state,
          artigo: {
            id: origem.dataset.dispositivo,
            secao: main.dataset.secao,
            x: consulta.x,
            y: consulta.y,
          },
        },
        "",
      );
    }
  });
  main.addEventListener(
    "cancel",
    (e) => {
      if (e.target === consulta?.dialogo) {
        e.preventDefault();
        voltar();
      }
    },
    true,
  );

  return function sincronizar(artigo, mesmaSessao) {
    const estavaAberto = Boolean(consulta);
    const id =
      mesmaSessao && artigo?.secao === main.dataset.secao
        ? artigo?.id
        : undefined;
    if (
      consulta &&
      (!mesmaSessao || consulta.origem.dataset.dispositivo !== id)
    )
      fechar();
    if (!mesmaSessao) return false;
    if (id) {
      const origem = [...main.querySelectorAll("[data-contexto-abrir]")].find(
        (b) => b.dataset.dispositivo === id,
      );
      if (origem) return Boolean(consulta) || abrir(origem, artigo);
    }
    return estavaAberto;
  };
}

export function usarAtalhoDeNota(e, main) {
  if (
    e.defaultPrevented ||
    e.isComposing ||
    e.repeat ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    !/^[1-4]$/.test(e.key) ||
    e.target.isContentEditable ||
    e.target.closest?.("input, textarea, select, [role=textbox], dialog")
  )
    return;
  const nota = main.querySelector(`.avaliacoes button[data-a="${e.key}"]`);
  if (nota && !nota.disabled) {
    e.preventDefault();
    nota.click();
  }
}
