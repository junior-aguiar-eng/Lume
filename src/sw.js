// Service Worker do Lume (D15, A37). O build (vite.config.js) troca os dois
// marcadores abaixo pela versão e pela lista de ativos compilados: interface,
// fontes locais e o texto integral de cada código. O cache vale só para esses
// arquivos estáticos; o IndexedDB com o progresso nunca passa por aqui.
const sw = globalThis;
const VERSAO = "__VERSAO__";
const ATIVOS = "__ATIVOS__";
const CACHE = "lume-" + VERSAO;

sw.addEventListener("install", (evento) => {
  // Sem skipWaiting: uma versão nova só assume quando as abas da anterior
  // fecharem, para que uma aba aberta não perca os módulos que ainda carrega.
  evento.waitUntil(
    sw.caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(ATIVOS.map((a) => new sw.URL(a, sw.registration.scope))),
      ),
  );
});

sw.addEventListener("activate", (evento) => {
  evento.waitUntil(
    sw.caches
      .keys()
      .then((nomes) =>
        Promise.all(
          nomes
            .filter((n) => n.startsWith("lume-") && n !== CACHE)
            .map((n) => sw.caches.delete(n)),
        ),
      )
      .then(() => sw.clients.claim()),
  );
});

async function responder(pedido) {
  const cache = await sw.caches.open(CACHE);
  const guardado = await cache.match(pedido, {
    ignoreSearch: true,
    ignoreVary: true,
  });
  if (guardado) return guardado;
  // A navegação sempre abre o aplicativo; a rota fica no hash do endereço.
  if (pedido.mode === "navigate") {
    const abertura = await cache.match(
      new sw.URL("./index.html", sw.registration.scope),
    );
    if (abertura) return abertura;
  }
  return sw.fetch(pedido).catch(() => sw.Response.error());
}

sw.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (
    request.method !== "GET" ||
    new sw.URL(request.url).origin !== sw.location.origin
  )
    return;
  evento.respondWith(responder(request));
});
