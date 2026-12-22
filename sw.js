// Il Mazzo's service worker (Nov 2026): once opened, the app works offline. The page and its own files
// (app.css, data.js, app.js — Dec 2026) come from the network when there is one — so a new version
// arrives at once — and from the cache when there isn't; fonts (the site's own since Dec 2026) and icons come from the cache first.
// Progress syncing (the workers.dev server) and Google sign-in always go to the network and are never cached.
const CACHE = 'il-mazzo-v6';   // v2: version.json is left to the network; v3: the page's stylesheet and scripts are files of their own; v4: Le scene's pictures (scenes.js); v5: the fonts are the site's own; v6: the icon, La mappa's squares
const SHELL = ['./', './index.html', './app.css', './data.js', './scenes.js', './app.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
  './fonts/cormorant-garamond-normal-latin.woff2', './fonts/cormorant-garamond-italic-latin.woff2', './fonts/dm-sans-normal-latin.woff2', './fonts/jetbrains-mono-normal-latin.woff2'];   // the Latin fonts kept from the start; the rest (latin-ext, the № sign) when first used
const OWN = /\/(app\.css|data\.js|scenes\.js|app\.js)$/;   // asked for as app.js?v=<build>; kept once each, under ./app.js

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && !k.startsWith('mazzo-speech-')).map(k => caches.delete(k))))   // A spasso's recordings (the page's own cache) stay
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('workers.dev') || url.hostname === 'accounts.google.com') return;   // never cached
  if (url.origin === self.location.origin && url.pathname.endsWith('/version.json')) return;   // the release stamp: always the network's
  if (url.origin === self.location.origin && /\/audio\//.test(url.pathname)) return;   // the stories' recordings: asked for in pieces (Range), which a cache can't keep or answer
  const page = req.mode === 'navigate' || (url.origin === self.location.origin && /\/(index\.html)?$/.test(url.pathname));
  const own = url.origin === self.location.origin && OWN.exec(url.pathname);
  if (page || own) {   // the network first, so updates arrive; the cache when offline
    const key = page ? './index.html' : `./${own[1]}`;
    event.respondWith(
      fetch(req)
        .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(cache => cache.put(key, copy)); } return res; })
        .catch(() => caches.match(key).then(hit => hit || (page ? caches.match('./') : undefined)))
    );
    return;
  }
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(cache => cache.put(req, copy)); }
        return res;
      }))
    );
  }
});
