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
    // Identifique a linha para manter o fundamento aberto quando a lista muda.
    const abertos = new Set(
      [...bloco.querySelectorAll("[data-lab-fundamento][open]")].map(
        (detalhe) => detalhe.dataset.labFundamento,
      ),
    );
    const novoBloco = modelo.content.firstElementChild;
    for (const detalhe of novoBloco.querySelectorAll("[data-lab-fundamento]"))
      detalhe.open = abertos.has(detalhe.dataset.labFundamento);
    atualizarPorPartes(bloco, novoBloco.innerHTML, 8);
    if (!id) return;
    const campo = main.ownerDocument.getElementById(id);
    if (!campo || campo === main.ownerDocument.activeElement) return;
    campo.focus({ preventScroll: true });
    if (marca.length && campo.type === "text")
      campo.setSelectionRange(marca[0], marca[1]);
  }

  // Uma hipótese nova invalida o palpite e esconde o resultado de novo.
  function hipoteseNova(e) {
    if (e.arriscar) {
      e.revelado = false;
      e.palpite = "";
    }
  }

  return {
    estado,
    // Digitar num campo ou trocar uma opção.
    aoDigitar(alvo) {
      const lab = labDaRegiao();
      if (!lab) return false;
      if (alvo.hasAttribute("data-lab-palpite")) {
        estadoDe(lab).palpite = alvo.value;
        return true;
      }
      if (!alvo.hasAttribute("data-lab-campo")) return false;
      const e = estadoDe(lab);
      e.valores[alvo.dataset.labCampo] = alvo.value;
      hipoteseNova(e);
      atualizar();
      return true;
    },
    aoMudar(alvo) {
      const lab = labDaRegiao();
      if (!lab || !alvo.hasAttribute("data-lab-arriscar")) return false;
      const e = estadoDe(lab);
      e.arriscar = alvo.checked;
      e.revelado = false;
      e.palpite = "";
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
      if (!lab || !["lab-ver", "lab-restaurar"].includes(nome)) return false;
      if (nome === "lab-ver") {
        estadoDe(lab).revelado = true;
        atualizar();
        main
          .querySelector("#lab-titulo-resultado")
          ?.focus({ preventScroll: true });
      } else {
        estado.estados.delete(lab.id);
        atualizar();
      }
      return true;
    },
  };
}
