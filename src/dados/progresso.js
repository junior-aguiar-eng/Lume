import { createStore, update } from "idb-keyval";
import { migrarLegado, validarEstado } from "./migracao.js";
import { reancorarTextos } from "./reancoragem.js";

const demonstracao = import.meta.env?.MODE === "demonstracao";
const usarStore = createStore(
  demonstracao ? "lume-demonstracao" : "keyval-store",
  "keyval",
);
const chaveAnterior = "lume.amostra.1";
const chaveAtual = "lume.progresso.2";
export const chaveVisita = demonstracao ? "lume.demo.visitou" : "lume.visitou";
export const chaveRetencao = demonstracao
  ? "lume.demo.retencao"
  : "lume.retencao";
export const chaveDataAlvo = demonstracao
  ? "lume.demo.dataAlvo"
  : "lume.dataAlvo";

export class ConflitoDeGravacao extends Error {
  constructor() {
    super(
      "O progresso mudou desde a última leitura. Recarregue para continuar.",
    );
    this.name = "ConflitoDeGravacao";
  }
}

function validarRegistro(registro, opcoes) {
  if (registro?.versao !== 2)
    throw new Error("Versão de armazenamento desconhecida.");
  if (!Number.isSafeInteger(registro.revisao) || registro.revisao < 0)
    throw new Error("Revisão de armazenamento inválida.");
  validarEstado(registro.estado, opcoes);
}

// Ler o legado, validar e criar a nova chave na mesma transação também
// serializa a primeira abertura simultânea por duas abas.
export function carregar() {
  return usarStore(
    "readwrite",
    (store) =>
      new Promise((resolve, reject) => {
        const tx = store.transaction;
        let registro;
        let causa;
        tx.onabort = () =>
          reject(
            causa ??
              tx.error ??
              new Error("Transação de leitura interrompida."),
          );
        tx.oncomplete = () =>
          resolve({ estado: registro.estado, revisao: registro.revisao });

        function ler(chave, receber) {
          const consulta = store.openCursor(chave);
          consulta.onsuccess = () => {
            try {
              receber(consulta.result);
            } catch (erro) {
              causa = erro;
              tx.abort();
            }
          };
        }

        ler(chaveAtual, (cursor) => {
          if (cursor) {
            registro = cursor.value;
            validarRegistro(registro, { conferirFsrs: true });
            // E15: leva o que ficou ancorado ao texto antigo de sete artigos
            // para a versão corrigida, na mesma transação, e avisa as outras abas.
            if (reancorarTextos(registro.estado)) {
              registro.revisao += 1;
              validarRegistro(registro);
              store.put(registro, chaveAtual);
            }
            return;
          }
          ler(chaveAnterior, (anterior) => {
            if (anterior && anterior.value === undefined)
              throw new Error("Registro legado sem conteúdo.");
            const estado = migrarLegado(anterior?.value);
            registro = { versao: 2, revisao: 0, estado };
            validarRegistro(registro);
            store.put(registro, chaveAtual);
          });
        });
      }),
  );
}

export async function salvar(estado, revisaoEsperada) {
  if (
    !Number.isSafeInteger(revisaoEsperada) ||
    revisaoEsperada < 0 ||
    !Number.isSafeInteger(revisaoEsperada + 1)
  )
    throw new Error("Revisão esperada inválida.");
  const copia = globalThis.structuredClone(estado);
  validarEstado(copia);
  const revisao = revisaoEsperada + 1;
  await update(
    chaveAtual,
    (atual) => {
      if (atual === undefined) throw new ConflitoDeGravacao();
      validarRegistro(atual);
      if (atual.revisao !== revisaoEsperada) throw new ConflitoDeGravacao();
      return { versao: 2, revisao, estado: copia };
    },
    usarStore,
  );
  return revisao;
}

// A guarda persistente e a data da última cópia pertencem ao navegador, não
// ao histórico: uma cópia restaurada em outro aparelho não as transporta.
const chaveUltimaCopia = demonstracao
  ? "lume.demo.copia.exportadaEm"
  : "lume.copia.exportadaEm";

export async function persistencia() {
  const armazenamento = globalThis.navigator?.storage;
  if (typeof armazenamento?.persisted !== "function") return "indisponivel";
  try {
    return (await armazenamento.persisted()) ? "concedida" : "pendente";
  } catch {
    return "indisponivel";
  }
}

export async function pedirPersistencia() {
  const armazenamento = globalThis.navigator?.storage;
  if (typeof armazenamento?.persist !== "function") return "indisponivel";
  try {
    return (await armazenamento.persist()) ? "concedida" : "pendente";
  } catch {
    return "pendente";
  }
}

export function ultimaCopia() {
  try {
    const valor = globalThis.localStorage.getItem(chaveUltimaCopia);
    const instante = valor ? new Date(valor) : null;
    return instante && Number.isFinite(instante.getTime()) ? instante : null;
  } catch {
    return null;
  }
}

export function registrarCopia(instante) {
  try {
    globalThis.localStorage.setItem(chaveUltimaCopia, instante.toISOString());
  } catch {
    // Sem preferências locais, o aviso de cópia continua visível.
  }
}
