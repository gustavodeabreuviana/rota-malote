// Service worker da Rota do Malote. A casca inteira é guardada de uma vez no install (se um arquivo falhar, nada muda)
// e servida sempre da mesma versão: nunca mistura arquivo velho com novo. VERSAO = impressão digital dos arquivos
// (ferramentas/carimbar.py): mudou um arquivo, muda o sw.js, o navegador baixa a versão nova inteira e ela vale
// na próxima abertura. O mapa de fundo e o Google não passam por aqui.
const VERSAO = "f9593d7ebf2a1da2";
const CACHE = "malote-" + VERSAO;
const CASCA = [
  "./", "index.html", "css/app.css", "lugares.json", "manifest.webmanifest",
  "js/app.js", "js/dados.js", "js/ordem.js", "js/links.js", "js/guardado.js", "js/mapa.js",
  "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css",
  "icones/icone-192.png", "icones/icone-512.png", "icones/apple-touch-icon.png",
];

self.addEventListener("install", ev => {
  ev.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(CASCA.map(u => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", ev => {
  ev.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith("malote-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", ev => {
  const req = ev.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  ev.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const guardada = await cache.match(req, { ignoreSearch: true })
      || (req.mode === "navigate" ? await cache.match("index.html") : undefined);
    return guardada || fetch(req);
  })());
});
