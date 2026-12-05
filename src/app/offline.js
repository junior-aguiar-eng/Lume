// Registra o Service Worker publicado no build. No servidor de
// desenvolvimento não há worker, para que a edição apareça sem cache.
export function registrarOffline() {
  if (!import.meta.env?.PROD || !("serviceWorker" in globalThis.navigator))
    return;
  const registrar = () =>
    globalThis.navigator.serviceWorker
      .register(import.meta.env.BASE_URL + "sw.js")
      .catch(() => {
        // Sem worker, o app segue funcionando com a rede.
      });
  // O módulo pode rodar antes ou depois do evento load.
  if (globalThis.document.readyState === "complete") registrar();
  else globalThis.addEventListener("load", registrar, { once: true });
}
