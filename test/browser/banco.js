const chaveLegada = "lume.amostra.1";
export const chaveAtual = "lume.progresso.2";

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
    ({ chave, estado }) =>
      new Promise((resolve, reject) => {
        const abrir = globalThis.indexedDB.open("keyval-store", 1);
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
    { chave, estado },
  );
}

export async function lerBanco(page, chave = chaveAtual) {
  return page.evaluate(
    (chave) =>
      new Promise((resolve, reject) => {
        const abrir = globalThis.indexedDB.open("keyval-store");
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
    chave,
  );
}
