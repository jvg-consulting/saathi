// JVG Saathi – the app opens from the phone (no waiting for the internet). A new version gets a new number below: it is fetched quietly and used at the next opening.
var CACHE = 'saathi-v8', V = '?v=8', FILES = ['./', 'app.css' + V, 'app.js' + V, 'config.js', 'icon-192.png', 'manifest.webmanifest'], LATER = ['lib/qrcode.js' + V, 'js/letters.js' + V];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })).then(function () { c.addAll(LATER).catch(function () { }); }); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return /^saathi-/.test(x) && x !== CACHE; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url), home = new URL('./', self.registration.scope).pathname, p = u.pathname.slice(home.length);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.indexOf(home) !== 0 || /^form13(\/|$)/.test(p)) return;      // the Form XIII pages always come fresh
  if (e.request.mode === 'navigate' && p !== '' && p !== 'index.html') return;
  var key = e.request.mode === 'navigate' ? './' : e.request, fresh = function () { return fetch(e.request).then(function (r) { if (r.ok && e.request.mode !== 'navigate') { var c = r.clone(); caches.open(CACHE).then(function (x) { x.put(e.request, c); }); } return r; }); };
  e.respondWith(caches.open(CACHE).then(function (c) { return c.match(key); }).then(function (r) {
    if (!r) return fresh();
    if (p === 'config.js') e.waitUntil(fresh().catch(function () { }));                 // settings: shown from the phone, renewed for the next opening
    return r;
  }));
});
