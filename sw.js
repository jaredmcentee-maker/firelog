// Fire Log service worker: keeps the app working with no signal.
// Bump VERSION whenever the app files change so phones pick up the update.
const VERSION = 'firelog-v3';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'firelog-fonts').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fonts: cache forever once seen
  if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open('firelog-fonts').then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }

  // App files: answer from cache instantly (works offline), refresh in the background
  if (url.origin === location.origin) {
    e.respondWith(caches.open(VERSION).then(async c => {
      const isPage = req.mode === 'navigate';
      const key = isPage ? './index.html' : req;
      const hit = await c.match(key, { ignoreSearch: true });
      const fresh = fetch(isPage ? './index.html' : req).then(res => {
        if (res.ok) c.put(key, res.clone());
        return res;
      }).catch(() => hit);
      return hit || fresh;
    }));
  }
  // Everything else (Google sign-in, Drive uploads) goes straight to the network
});
