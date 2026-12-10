import {
  estadoInicialDoLaboratorio,
  laboratorioHtml,
} from "../interface/laboratorio.js";
import { atualizarPorPartes } from "./regioes.js";

// Estado e eventos do laboratório (E18). Nada daqui chega ao banco: o que o
// estudante digita vale só enquanto a página está aberta.
export function criarLaboratorio({ main, catalogo, render }) {
  const estado = { id: undefined, estados: new Map() };

  const regiao = () => main.querySelector("[data-laboratorio]");
  const labDaRegiao = () =>
    catalogo.laboratorios.find((l) => l.id === regiao()?.dataset.laboratorio);
  const estadoDe = (lab) => {
    if (!estado.estados.has(lab.id))
      estado.estados.set(lab.id, estadoInicialDoLaboratorio(lab));
    return estado.estados.get(lab.id);
  };

  // Redesenha só o que mudou e devolve o foco ao campo em que o estudante
  // estava, mesmo quando a hipótese esconde ou mostra outros campos.
  function atualizar() {
    const lab = labDaRegiao();
    if (!lab) return;
    const bloco = regiao();
    const ativo = main.ownerDocument.activeElement;
    const id = bloco.contains(ativo) ? ativo.id : "";
    const marca =
      ativo?.type === "text" ? [ativo.selectionStart, ativo.selectionEnd] : [];
    const modelo = main.ownerDocument.createElement("template");
    modelo.innerHTML = laboratorioHtml(
      catalogo,
      catalogo.laboratoriosDoInstituto(lab.institutoId),
      lab.id,
      estado.estados,
    );
    // O "Por quê?" aberto continua aberto quando o resultado muda.
    const aberto = Boolean(bloco.querySelector("[data-lab-porque][open]"));
    const novoBloco = modelo.content.firstElementChild;
    const porque = novoBloco.querySelector("[data-lab-porque]");
    if (porque) porque.open = aberto;
    atualizarPorPartes(bloco, novoBloco.innerHTML, 8);
    if (!id) return;
    const campo = main.ownerDocument.getElementById(id);
    if (!campo || campo === main.ownerDocument.activeElement) return;
    campo.focus({ preventScroll: true });
    if (marca.length && campo.type === "text")
      campo.setSelectionRange(marca[0], marca[1]);
  }

  return {
    estado,
    // Digitar num campo ou trocar uma opção.
    aoDigitar(alvo) {
      const lab = labDaRegiao();
      if (!lab || !alvo.hasAttribute("data-lab-campo")) return false;
      estadoDe(lab).valores[alvo.dataset.labCampo] = alvo.value;
      atualizar();
      return true;
    },
    // Ações `data-a`; devolve verdadeiro quando a ação era do laboratório.
    agir(nome) {
      const escolha = /^lab-escolher\/(.+)$/.exec(nome);
      if (escolha) {
        if (!catalogo.laboratorios.some((l) => l.id === escolha[1]))
          return true;
        estado.id = escolha[1];
        render();
        main
          .querySelector(`[data-a="lab-escolher/${escolha[1]}"]`)
          ?.focus({ preventScroll: true });
        return true;
      }
      const lab = labDaRegiao();
      if (!lab) return false;
      // Contador − e + (R07): um passo, dentro do intervalo do campo.
      const passo = /^lab-(menos|mais)\/(.+)$/.exec(nome);
      if (passo) {
        const entrada = lab.entradas.find(
          (e) => e.id === passo[2] && e.tipo === "inteiro",
        );
        if (!entrada) return true;
        const e = estadoDe(lab);
        const atual = Number(e.valores[entrada.id]);
        const base = Number.isInteger(atual) ? atual : entrada.min;
        const novo = Math.min(
          entrada.max,
          Math.max(entrada.min, base + (passo[1] === "mais" ? 1 : -1)),
        );
        e.valores[entrada.id] = String(novo);
        atualizar();
        // No limite, o botão usado fica desativado: o foco vai ao número.
        const botao = main.querySelector(`[data-a="${nome}"]`);
        (botao && !botao.disabled
          ? botao
          : main.querySelector("#lab-" + entrada.id)
        )?.focus({ preventScroll: true });
        return true;
      }
      if (nome === "lab-ocultar") {
        const e = estadoDe(lab);
        e.ocultar = !e.ocultar;
        atualizar();
        main
          .querySelector('[data-a="lab-ocultar"]')
          ?.focus({ preventScroll: true });
        return true;
      }
      if (nome !== "lab-restaurar") return false;
      estado.estados.delete(lab.id);
      atualizar();
      return true;
    },
  };
}
