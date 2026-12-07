import {
  persistencia,
  pedirPersistencia,
  ultimaCopia,
  registrarCopia,
  chaveVisita,
} from "../dados/progresso.js";
import {
  CopiaInvalida,
  exportarCopia,
  lerCopia,
  nomeDaCopia,
  resumirProgresso,
} from "../dados/copia.js";
import { migrarPercursos } from "../dominio/sessao.js";
import { ajustarAgenda } from "../dominio/revisao.js";
import { dependeDaLeiIntegral } from "./leis.js";
import { data } from "../interface/elementos.js";

function visitou() {
  try {
    return Boolean(globalThis.localStorage.getItem(chaveVisita));
  } catch {
    return false;
  }
}

function baixar(nome, texto) {
  const url = globalThis.URL.createObjectURL(
    new globalThis.Blob([texto], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  globalThis.setTimeout(() => globalThis.URL.revokeObjectURL(url), 1000);
}

export function criarCopia({
  main,
  catalogo,
  render,
  confirmar,
  pedirTextoIntegral,
}) {
  let estado = {
    pendente: null,
    mensagem: null,
    persistencia: "indisponivel",
  };

  function mostrarCopia(focar) {
    render();
    const alvo = main.querySelector(focar);
    if (!alvo) return;
    alvo.tabIndex = -1;
    alvo.focus();
  }

  return {
    dados: () => ({ ...estado, ultima: ultimaCopia() }),
    limparMensagem() {
      estado = { ...estado, pendente: null, mensagem: null };
    },
    async atualizarPersistencia() {
      // Depois de recarregar, a comparação mostrada antes da importação ficou velha.
      estado = {
        ...estado,
        pendente: null,
        persistencia: await persistencia(),
      };
    },
    async selecionarArquivo(arquivo, db) {
      try {
        const lida = lerCopia(await arquivo.text());
        estado = {
          ...estado,
          mensagem: null,
          pendente: {
            ...lida,
            resumo: resumirProgresso(lida.estado),
            atual: resumirProgresso(db),
          },
        };
        mostrarCopia("#copia-confirmar-titulo");
      } catch (erro) {
        estado = {
          ...estado,
          pendente: null,
          mensagem: {
            texto:
              erro instanceof CopiaInvalida
                ? erro.message + " Nada foi alterado."
                : "Não foi possível ler o arquivo. Nada foi alterado.",
            erro: true,
          },
        };
        mostrarCopia("[data-status-copia]");
      }
    },
    async executar(nome, db) {
      if (nome === "exportar-copia") {
        const agora = new Date();
        const nomeArquivo = nomeDaCopia(agora);
        baixar(nomeArquivo, exportarCopia(db, { agora, visitou: visitou() }));
        registrarCopia(agora);
        estado = {
          ...estado,
          pendente: null,
          mensagem: { texto: "Cópia exportada: " + nomeArquivo + "." },
        };
        return mostrarCopia("[data-status-copia]");
      }
      if (nome === "pedir-persistencia") {
        estado.persistencia = await pedirPersistencia();
        estado.mensagem =
          estado.persistencia === "concedida"
            ? { texto: "O navegador passou a manter os dados deste site." }
            : {
                texto:
                  "O navegador não atendeu ao pedido. Continue exportando cópias.",
                erro: true,
              };
        return mostrarCopia("[data-status-copia]");
      }
      if (nome === "cancelar-importacao") {
        estado = { ...estado, pendente: null, mensagem: null };
        return mostrarCopia("[name=importar-copia]");
      }
      // confirmar-importacao
      const lida = estado.pendente;
      if (!lida) return;
      const restaurado = globalThis.structuredClone(lida.estado);
      migrarPercursos(restaurado, catalogo.unidades);
      ajustarAgenda(restaurado);
      await confirmar(restaurado);
      if (dependeDaLeiIntegral(restaurado, catalogo.dispositivos))
        pedirTextoIntegral?.();
      if (lida.visitou)
        try {
          globalThis.localStorage.setItem(chaveVisita, "1");
        } catch {
          // A marca só evita repetir a apresentação do primeiro acesso.
        }
      estado = {
        ...estado,
        pendente: null,
        mensagem: {
          texto:
            "Progresso restaurado da cópia de " + data(lida.exportadaEm) + ".",
        },
      };
      mostrarCopia("[data-status-copia]");
    },
  };
}
