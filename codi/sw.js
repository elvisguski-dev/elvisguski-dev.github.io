const V = 'codi-3';
const ARQ = ['./', 'index.html', 'estilo.css', 'icone.svg', 'manifest.webmanifest', ...['app', 'util', 'db', 'parse', 'xlsx', 'charts', 'ui', 'contagem', 'exportar', 'analise', 'sigen', 'ed25519', 'license', 'licstate', 'pubkey', 'trava', 'licenca', 'pdf', 'regras'].map((n) => `js/${n}.js`)];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(ARQ)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request))); });
