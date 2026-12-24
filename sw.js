// JVG Saathi – makes the app installable and opens fast; always tries the network first so updates show at once
var CACHE = 'saathi-v4', FILES = ['./', 'index.html', 'app.css', 'config.js', 'icon-192.png', 'jvg-logo.png', 'lib/supabase.js', 'lib/qrcode.js', 'js/lang.js', 'js/core.js', 'js/letters.js', 'js/me.js', 'js/control.js', 'js/ops.js', 'js/dash.js'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return /^saathi-/.test(x) && x !== CACHE; }).map(function (x) { return caches.delete(x); })); })); self.clients.claim(); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) { if (r.ok) { var c = r.clone(); caches.open(CACHE).then(function (x) { x.put(e.request, c); }); } return r; }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
