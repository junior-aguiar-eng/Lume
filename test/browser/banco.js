import { test } from "@playwright/test";

const chaveLegada = "lume.amostra.1";
export const chaveAtual = "lume.progresso.2";
const bancoDoProjeto = () =>
  test.info().project.name === "demonstração"
    ? "lume-demonstracao"
    : "keyval-store";

// Uma página vazia na origem do teste permite preparar o banco antes de o Lume iniciar.
export function semearLegado(page, estado) {
  return semearBanco(page, chaveLegada, estado);
}

export async function semearBanco(page, chave, estado) {
  await page.route("**/__preparar_banco__", (rota) =>
    rota.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Teste</title>",
    }),
  );
  await page.goto("/__preparar_banco__");
  await page.evaluate(
    ({ chave, estado, nome }) =>
      new Promise((resolve, reject) => {
        const abrir = globalThis.indexedDB.open(nome, 1);
        abrir.onupgradeneeded = () => abrir.result.createObjectStore("keyval");
        abrir.onerror = () => reject(abrir.error);
        abrir.onsuccess = () => {
          const banco = abrir.result;
          const tx = banco.transaction("keyval", "readwrite");
          tx.objectStore("keyval").put(estado, chave);
          tx.onabort = () => {
            banco.close();
            reject(tx.error);
          };
          tx.oncomplete = () => {
            banco.close();
            resolve();
          };
        };
      }),
    { chave, estado, nome: bancoDoProjeto() },
  );
}

export async function lerBanco(
  page,
  chave = chaveAtual,
  nome = bancoDoProjeto(),
) {
  return page.evaluate(
    ({ chave, nome }) =>
      new Promise((resolve, reject) => {
        const abrir = globalThis.indexedDB.open(nome);
        abrir.onerror = () => reject(abrir.error);
        abrir.onsuccess = () => {
          const banco = abrir.result;
          const tx = banco.transaction("keyval");
          const pedido = tx.objectStore("keyval").get(chave);
          tx.onabort = () => {
            banco.close();
            reject(tx.error);
          };
          tx.oncomplete = () => {
            banco.close();
            resolve(pedido.result);
          };
        };
      }),
    { chave, nome },
  );
}
