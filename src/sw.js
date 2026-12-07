// Service Worker do Lume (D15, A37). O build (vite.config.js) troca os dois
// marcadores abaixo pela versão e pela lista de ativos compilados: interface,
// fontes locais e o texto integral de cada código. O cache vale só para esses
// arquivos estáticos; o IndexedDB com o progresso nunca passa por aqui.
const sw = globalThis;
const VERSAO = "__VERSAO__";
const ATIVOS = "__ATIVOS__";
const escopo = new sw.URL(sw.registration.scope);
const abertura = new sw.URL("./index.html", escopo);
// Os workers antigos apagam caches com o prefixo "lume-".
const PREFIXO = "lume:" + encodeURIComponent(escopo.pathname) + ":";
const CACHE = PREFIXO + VERSAO;

sw.addEventListener("install", (evento) => {
  // Sem skipWaiting: uma versão nova só assume quando as abas da anterior
  // fecharem, para que uma aba aberta não perca os módulos que ainda carrega.
  // Enquanto isso, a abertura já vem da rede (ver `responder`).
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
            .filter((n) => n.startsWith(PREFIXO) && n !== CACHE)
            .map((n) => sw.caches.delete(n)),
        ),
      )
      .then(() => sw.clients.claim()),
  );
});

async function buscarNosCaches(cacheAtual, pedido) {
  const opcoes = { ignoreSearch: true, ignoreVary: true };
  const guardado = await cacheAtual.match(pedido, opcoes);
  if (guardado) return guardado;
  // Se uma versão nova já instalou em waiting enquanto o navigate veio da rede,
  // seus chunks com hash já estão no cache da nova versão do mesmo escopo.
  const nomes = await sw.caches.keys();
  for (const nome of nomes) {
    if (!nome.startsWith(PREFIXO) || nome === CACHE) continue;
    const outro = await sw.caches.open(nome);
    const achado = await outro.match(pedido, opcoes);
    if (achado) return achado;
  }
  return undefined;
}

async function responder(pedido) {
  const cache = await sw.caches.open(CACHE);
  // A abertura do aplicativo vem da rede quando há conexão, para que uma
  // versão publicada apareça já no recarregamento; sem rede, vale a guardada.
  // A rota fica no hash do endereço, então toda navegação abre o mesmo arquivo.
  if (pedido.mode === "navigate") {
    const resposta = await sw.fetch(pedido).catch(() => undefined);
    if (resposta?.ok) return resposta;
    return (await cache.match(abertura)) ?? resposta ?? sw.Response.error();
  }
  // Os demais ativos têm o hash no nome: o guardado nunca fica velho.
  const guardado = await buscarNosCaches(cache, pedido);
  if (guardado) return guardado;
  return sw.fetch(pedido).catch(() => sw.Response.error());
}

sw.addEventListener("fetch", (evento) => {
  const { request } = evento;
  const url = new sw.URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== escopo.origin ||
    !url.pathname.startsWith(escopo.pathname)
  )
    return;
  // O worker da raiz tem escopo sobre /demo/, mas só sua própria entrada
  // pode receber o HTML de estudo em uma navegação sem rede.
  if (
    request.mode === "navigate" &&
    url.pathname !== escopo.pathname &&
    url.pathname !== abertura.pathname
  )
    return;
  evento.respondWith(responder(request));
});
