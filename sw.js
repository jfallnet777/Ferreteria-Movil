// Service worker de Limoncito PDV: guarda la app (no los datos) para que abra sin conexión y se pueda instalar.
// Los datos vienen de la PC (api/...) o de la copia del celular (IndexedDB, local.js); nunca de esta caché.
// Rutas relativas y todos los archivos sueltos (sin carpetas): se suben a GitHub Pages arrastrándolos.
const CACHE = 'limoncito-v11';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'modulos.js', 'admin.js', 'extra.js', 'local.js', 'manifest.webmanifest', 'icon-192.png', 'logo-256.png'];

// El manual de uso (manual.html y manual-*.png, los arma publicar_github.py) también se guarda, para leerlo sin
// conexión. Si no está (al probar desde web/), la app instala igual.
const guardarManual = (c) => fetch('manual-lista.json', { cache: 'no-cache' })
  .then((r) => (r.ok ? r.json() : [])).then((l) => c.addAll(l)).catch(() => {});

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).then(() => guardarManual(c))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  // primero la red (así llega sola la versión nueva); sin red, lo guardado
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })
    .then((r) => r || (/\/manual[.-]/.test(u.pathname) ? Response.error() : caches.match('index.html')))));
});
